/**
 * 氚云设计器元数据抓取（主世界注入函数）。
 *
 * 通过 chrome.scripting.executeScript({ world:'MAIN' }) 序列化到目标页面执行，
 * 因此本文件主函数所依赖的全部辅助函数都「嵌套」在主函数体内，
 * 模块顶层只允许出现 import type（编译后擦除，不参与序列化）。
 *
 * 优先读取设计器 Vue 全局 allControls 状态（source:"allControls"），
 * 失败时回退到 DOM 扫描 + Vue 状态遍历 + 编码目录回填（source:"dom"）。
 */

import type { H3yunDesignerMetadataResult } from '../types/injection.js';

export async function h3yunDesignerMetadataMain(): Promise<H3yunDesignerMetadataResult> {
  // ── 局部常量（executeScript 序列化约束：不能引用文件外层常量）──
  // 氚云统一读取规则：布局 / 容器 / 说明类控件不读取（一行多列 102、分组标题 101、
  // 描述说明 FormDescription、标签页 FormTab）。镜像实现——与 src/lib/platform/control-metadata.ts
  // 的忽略清单保持一致，修改需同步（executeScript 序列化约束：不能引用文件外层常量）。
  // 旧版 allControls 的布局类只有数字码（101 / 102），新版 designContent 改用 ControlKey（FormLayout / FormTab），
  // 两者都必须登记，否则一行多列会被当成业务控件输出。
  const IGNORED_CONTROL_KEYS = ["102", "101", "formlayout", "formdescription", "formtab"];
  /** 类型码缺失时按「读取」处理，避免漏抓设计器新增控件 */
  function isReadableControlKey(controlKey: unknown): boolean {
    const key = text(controlKey).toLowerCase();
    return key === "" || IGNORED_CONTROL_KEYS.indexOf(key) < 0;
  }

  // ── 控件定义内容字段（副标题 / 格式 / 是否不允许重复录入）──
  // 「悬浮提示」不读取：设计器数据中的 tip 类键名只有唯一校验占位文案（NoRepeatTipMessage），
  // 真实内容无法获取，FromCode 不输出该行。
  // 氚云只提供中文属性名（如「副标题」是 2025-10 起的新增属性），接口键名未公开且各版本不一致：
  // 先按候选清单忽略大小写全等匹配，再按关键字包含匹配兜底（如 IsShowSubTitle 这类开关键），
  // 取第一个非空值；全部未命中时不输出该行。
  const SUB_TITLE_FIELD_CANDIDATES = ["SubTitle", "Subtitle", "SubTitleText", "SubTitleContent", "SubDisplayName", "SubName", "Caption", "SubCaption", "SecondaryTitle", "Subheading", "SubHeading", "SecondTitle", "FieldSubTitle"];
  const FORMAT_FIELD_CANDIDATES = ["Format", "DataFormat", "DateFormat", "NumberFormat", "DisplayFormat", "FormatString", "ValueFormat", "ShowFormat", "EditFormat", "DateTimeMode"];
  /** 布尔语义为「唯一 / 不允许重复」 */
  const NOT_REPEAT_FIELD_CANDIDATES = ["IsUnique", "Unique", "IsOnly", "OnlyOne", "NoRepeat", "IsNoRepeat", "NotRepeat", "IsNotRepeat", "DisallowRepeat", "IsNotAllowRepeat", "NoDuplicate", "IsNoDuplicate", "IsNotDuplicate"];
  /** 布尔语义为「允许重复」，读取后取反（false 即不允许重复） */
  const REPEAT_ALLOWED_FIELD_CANDIDATES = ["AllowRepeat", "IsRepeat", "Repeat", "Repeatable", "AllowDuplicate", "IsDuplicate", "AllowSame", "IsAllowRepeat"];
  /** 关键字兜底：键名包含任一关键字即视为候选（布尔值在文本读取时被忽略，避免命中 IsShowSubTitle 这类开关） */
  const SUB_TITLE_FIELD_KEYWORDS = ["subtitle", "subheading", "secondtitle", "subname", "caption"];
  const FORMAT_FIELD_KEYWORDS = ["format"];
  /** 关键字兜底排除键名：DataFormatType 是数字控件内部显示模式枚举码（如 "0"），非用户可读格式 */
  const KEYWORD_EXCLUDED_KEYS = ["dataformattype"];
  function isExcludedKeywordKey(name: string): boolean {
    return KEYWORD_EXCLUDED_KEYS.indexOf(String(name || "").toLowerCase()) >= 0;
  }
  /** 设计器控件属性键名样本（诊断用：定义内容读取为空时据此定位实际键名） */
  const optionKeySample: string[] = [];
  function rememberOptionKeys(keys: string[]): void {
    if (optionKeySample.length >= 200) return;
    for (const key of keys) {
      if (!key || optionKeySample.indexOf(key) >= 0) continue;
      optionKeySample.push(key);
    }
  }

  const DOM_SCAN_ELEMENT_LIMIT = 5000;
  const VUE_SOURCE_NODE_LIMIT = 1200;
  const CONTENT_SNIPPET_LENGTH = 2000;
  // ── 局部类型：描述主世界里的 Vue / 设计器结构（避免隐式 any） ──────
  interface Vue2Like {
    $props?: unknown;
    _data?: unknown;
    [key: string]: unknown;
  }
  interface Vue3ComponentLike {
    proxy?: unknown;
    ctx?: unknown;
    props?: unknown;
    parent?: Vue3ComponentLike | null;
    vnode?: { props?: unknown };
    [key: string]: unknown;
  }
  type VueElement = Element & {
    __vue__?: Vue2Like;
    __vueParentComponent?: Vue3ComponentLike;
  };
  interface SheetFieldEntry {
    code: string;
    displayName: string;
    order: number;
  }
  interface SheetFieldGroup {
    sheetCode: string;
    entries: SheetFieldEntry[];
    names: string[];
    order: number;
  }
  interface DomSheetChild {
    code: string;
    controlKey: string;
    displayName: string;
    index: string;
  }
  interface DomControl {
    code: string;
    controlKey: string;
    displayName: string;
    sheetCode?: string;
    children: DomSheetChild[];
  }
  interface AllControlChild {
    code: string;
    displayName: string;
    controlKey: string;
    subTitle: string;
    format: string;
    notRepeat: boolean;
    defaultValue: string;
    boschemaCode: string;
    displayRule: string;
    defaultItems: unknown[];
    dataSource?: string;
    isMappingProperty?: boolean;
    boschemaField?: string;
    boschemaName?: string;
    mappingField?: string;
    mappingText?: string;
    associationFilter?: string;
    placeHolder?: string;
    computationRule?: string;
    seqNoRule?: string;
    unitSelectionRange?: string;
    dataLink?: string;
    displayFields?: string;
    gridViewMode?: string;
    rowHeight?: string;
    decimalPlaces?: string;
    maxValue?: string;
    minValue?: string;
  }
  interface AllControl {
    code: string;
    displayName: string;
    controlKey: string;
    sheetCode: string;
    children: AllControlChild[];
    subTitle: string;
    format: string;
    notRepeat: boolean;
    boschemaCode: string;
    defaultValue: string;
    displayRule: string;
    defaultItems: unknown[];
    dataSource?: string;
    isMappingProperty?: boolean;
    boschemaField?: string;
    boschemaName?: string;
    mappingField?: string;
    mappingText?: string;
    associationFilter?: string;
    placeHolder?: string;
    computationRule?: string;
    seqNoRule?: string;
    unitSelectionRange?: string;
    dataLink?: string;
    displayFields?: string;
    gridViewMode?: string;
    rowHeight?: string;
    decimalPlaces?: string;
    maxValue?: string;
    minValue?: string;
  }
  interface SnapshotAttr {
    name: string;
    value: string;
  }
  interface SnapshotVueKey {
    key: string;
    value: string;
    type: string;
  }
  interface SnapshotSheetControl {
    outerHTML: string;
    attributeKeys: SnapshotAttr[];
    textContent: string;
    vueKeys: SnapshotVueKey[];
  }
  interface SnapshotContainer {
    tagName: string;
    className: string;
    attributeKeys: SnapshotAttr[];
    sheetControls: SnapshotSheetControl[];
  }
  interface SnapshotCatalogGroup {
    sheetCode: string;
    names: string[];
    entryCount: number;
    entries: { code: string; displayName: string }[];
  }
  interface MissingCodeSnapshot {
    sheetFieldCatalog: SnapshotCatalogGroup[];
    sheetContainers: SnapshotContainer[];
  }

  function text(value: unknown): string {
    return String(value || "").replace(/\s+/g, " ").trim();
  }
  // 安全转为文本：对象类型（如 DisplayRule）转为 JSON 字符串，避免出现 [object Object]
  function safeText(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (typeof value === "object") {
      try { return JSON.stringify(value); } catch (_) { return ""; }
    }
    return String(value || "").replace(/\s+/g, " ").trim();
  }
  // 字段值转文本：对象形态（如本地化文案 { zh: "…" }）优先取可读文案，不输出 [object Object]；
  // 布尔值返回空串——同名键在开关键（IsShowSubTitle）与文案键之间重名时只会命中开关，不能当文案
  function fieldText(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (typeof value === "boolean") return "";
    if (typeof value === "object") {
      const record = value as Record<string, unknown>;
      const localized = record.zh ?? record.name ?? record.value ?? record.text ?? record.Rule;
      if (localized !== undefined && localized !== null && typeof localized !== "object") return text(localized);
      return "";
    }
    return text(value);
  }
  // 布尔型开关字段：true / 1 / "是" 视为开，false / 0 / "否" 视为关，其余返回 null（无法判定）
  function fieldFlag(value: unknown): boolean | null {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value === 1 ? true : (value === 0 ? false : null);
    const normalized = text(value).toLowerCase();
    if (normalized === "true" || normalized === "1" || normalized === "是" || normalized === "yes") return true;
    if (normalized === "false" || normalized === "0" || normalized === "否" || normalized === "no") return false;
    return null;
  }
  // 键名忽略大小写的全等读取（allControls 的 options 键名大小写不固定）
  function readKeyInsensitive(source: Record<string, unknown> | undefined | null, name: string): unknown {
    if (!source || typeof source !== "object") return undefined;
    const target = name.toLowerCase();
    for (const key of Object.keys(source)) {
      if (key.toLowerCase() === target) return source[key];
    }
    return undefined;
  }
  // 关键字兜底：属性可能被包在子对象里（如 { Title, SubTitle }），按关键字逐层找可读文案
  function findKeywordText(source: unknown, keywords: string[], depth: number): string {
    if (!source || typeof source !== "object" || depth < 0) return "";
    const record = source as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      const lower = key.toLowerCase();
      if (!keywords.some((keyword) => lower.indexOf(keyword) >= 0)) continue;
      if (isExcludedKeywordKey(key)) continue;
      const value = record[key];
      const direct = fieldText(value);
      if (direct) return direct;
      const nested = findKeywordText(value, keywords, depth - 1);
      if (nested) return nested;
    }
    return "";
  }
  function pageParams(): Record<string, string> {
    const url = new URL(window.location.href);
    const hashQuery = url.hash.includes("?") ? url.hash.slice(url.hash.indexOf("?") + 1) : "";
    const params: Record<string, string> = Object.assign(
      Object.fromEntries(url.searchParams.entries()),
      Object.fromEntries(new URLSearchParams(hashQuery).entries())
    );
    // 新版设计器改用路径传参：/nx/designer/{form|list|view}/{应用编码}/{表单编码}，view 为列表设计
    if (!params.appcode || !params.id) {
      const matched = url.pathname.match(/\/designer\/(?:form|list|view)\/([^/]+)\/([^/]+)\/?$/);
      if (matched) {
        if (!params.appcode) params.appcode = matched[1] || "";
        if (!params.id) params.id = matched[2] || "";
      }
    }
    return params;
  }
  function readAttribute(element: Element, names: string[]): string {
    for (const name of names) {
      const value = text(element.getAttribute(name) || element.getAttribute(`data-${name}`));
      if (value) return value;
    }
    return "";
  }
  function readObjectValue(source: unknown, keyHints: string[], excludeValue = ""): string {
    if (!source || typeof source !== "object") return "";
    for (const [key, rawValue] of Object.entries(source as Record<string, unknown>)) {
      const normalizedKey = String(key || "").toLowerCase();
      if (!keyHints.some((hint) => normalizedKey === hint || normalizedKey.includes(hint))) continue;
      const obj = typeof rawValue === "object" && rawValue !== null ? (rawValue as unknown as Record<string, unknown>) : null;
      const value = text(obj ? (obj.zh || obj.name || obj.value) : rawValue);
      if (value && value !== excludeValue) return value;
    }
    return "";
  }
  function readObjectValues(source: unknown, keyHints: string[] = []): { key: string; value: string }[] {
    if (!source || typeof source !== "object") return [];
    const values: { key: string; value: string }[] = [];
    for (const [key, rawValue] of Object.entries(source as Record<string, unknown>)) {
      const normalizedKey = String(key || "").toLowerCase();
      if (keyHints.length && !keyHints.some((hint) => normalizedKey === hint || normalizedKey.includes(hint))) continue;
      if (["string", "number", "boolean"].includes(typeof rawValue)) {
        values.push({ key: normalizedKey, value: text(rawValue) });
      }
    }
    return values.filter((item) => item.value);
  }
  function vueSources(element: Element): unknown[] {
    const sources: unknown[] = [];
    for (let node: VueElement | null = element as VueElement; node && sources.length < 24; node = node.parentElement as VueElement | null) {
      if (node.__vue__) sources.push(node.__vue__, node.__vue__.$props, node.__vue__._data);
      const component = node.__vueParentComponent;
      if (component) sources.push(component.proxy, component.ctx, component.props, component.vnode?.props);
    }
    return sources.filter(Boolean);
  }
  function collectObjects(root: unknown): Record<string, unknown>[] {
    const objects: Record<string, unknown>[] = [];
    const queue: { value: unknown; depth: number }[] = [{ value: root, depth: 0 }];
    const seen = new WeakSet<object>();
    while (queue.length && objects.length < 800) {
      const item = queue.shift();
      if (!item) continue;
      const { value, depth } = item;
      if (!value || typeof value !== "object" || seen.has(value)) continue;
      seen.add(value);
      if (value instanceof Element || value instanceof Window) continue;
      objects.push(value as unknown as Record<string, unknown>);
      if (depth >= 5) continue;
      for (const key of Object.keys(value).slice(0, 80)) {
        try {
          const child = (value as Record<string, unknown>)[key];
          if (child && typeof child === "object") queue.push({ value: child, depth: depth + 1 });
        } catch (_error) {}
      }
    }
    return objects;
  }
  function vueControlMetadata(element: Element, displayName: unknown, index: unknown): { code?: string; controlKey?: string; displayName?: string } {
    const labelHints = ["displayname", "label", "title", "fieldname", "controlname", "name"];
    const codeHints = ["controlcode", "fieldcode", "propertycode", "schemacode", "datacode", "code"];
    const typeHints = ["controlkey", "controltype", "widgettype", "componentname", "component", "type"];
    const normalizedName = text(displayName);
    const normalizedIndex = text(index);
    for (const source of vueSources(element)) {
      for (const object of collectObjects(source)) {
        const objectName = readObjectValue(object, labelHints);
        const objectIndex = readObjectValue(object, ["index", "sort", "order"]);
        const nameMatched = objectName && (objectName === normalizedName || objectName.includes(normalizedName) || normalizedName.includes(objectName));
        const indexMatched = normalizedIndex && objectIndex === normalizedIndex;
        if (!nameMatched && !indexMatched) continue;
        const code = readObjectValue(object, codeHints, normalizedName);
        const controlKey = readObjectValue(object, typeHints, normalizedName);
        if (code || controlKey) return { code, controlKey, displayName: objectName };
      }
    }
    return {};
  }
  function inferSheetControlType(item: Element): string {
    if (item.querySelector("textarea")) return "FormTextArea";
    if (item.querySelector(".dropdown")) return "FormDropDown";
    if (item.querySelector("input")) return "FormTextBox";
    return "SheetControl";
  }
  function normalizeSheetFieldCode(value: unknown): string {
    const match = text(value).match(/\b(D[A-Za-z0-9]+)\.(F[A-Za-z0-9]+)\b/);
    return match && match[1] && match[2] ? `${match[1]}.${match[2]}` : "";
  }
  function extractSheetFieldCodes(value: unknown): string[] {
    const source = text(value);
    const codes: string[] = [];
    const pattern = /\b(D[A-Za-z0-9]+)\.(F[A-Za-z0-9]+)\b/g;
    let match = pattern.exec(source);
    while (match) {
      codes.push(`${match[1] ?? ""}.${match[2] ?? ""}`);
      match = pattern.exec(source);
    }
    return codes;
  }
  function sheetCodeFromFieldCode(value: unknown): string {
    return normalizeSheetFieldCode(value).split(".")[0] || "";
  }
  function isFieldCode(value: unknown): boolean {
    return /^F[A-Za-z0-9]+$/.test(text(value));
  }
  function isSheetCode(value: unknown): boolean {
    return /^D[A-Za-z0-9]+$/.test(text(value));
  }
  function namesMatch(left: unknown, right: unknown): boolean {
    const leftName = text(left);
    const rightName = text(right);
    return Boolean(leftName && rightName && (leftName === rightName || leftName.includes(rightName) || rightName.includes(leftName)));
  }
  // 子表字段完整编码通常只出现在设计器全局状态中，格式为"子表编码.F字段编码"，不在具体 .sheet-control 节点上。
  function buildSheetFieldCodeCatalog(root: Element): SheetFieldGroup[] {
    const groups = new Map<string, SheetFieldGroup>();
    const groupOrder: string[] = [];
    let sourceOrder = 0;

    function ensureGroup(sheetCode: unknown, sourceName = ""): SheetFieldGroup | null {
      const normalizedSheetCode = text(sheetCode);
      if (!normalizedSheetCode) return null;
      if (!groups.has(normalizedSheetCode)) {
        groups.set(normalizedSheetCode, { sheetCode: normalizedSheetCode, entries: [], names: [], order: groupOrder.length });
        groupOrder.push(normalizedSheetCode);
      }
      const group = groups.get(normalizedSheetCode);
      if (!group) return null;
      if (sourceName && !group.names.some((name) => namesMatch(name, sourceName))) {
        group.names.push(sourceName);
      }
      return group;
    }

    function register(fullCode: unknown, sourceName = ""): void {
      const normalizedFullCode = normalizeSheetFieldCode(fullCode);
      if (!normalizedFullCode) return;
      const group = ensureGroup(sheetCodeFromFieldCode(normalizedFullCode), sourceName);
      if (!group) return;
      const existing = group.entries.find((entry) => entry.code === normalizedFullCode);
      if (existing) {
        if (sourceName && !existing.displayName) existing.displayName = sourceName;
        return;
      }
      group.entries.push({ code: normalizedFullCode, displayName: sourceName, order: sourceOrder++ });
    }

    function uniqueVueSources(nodes: Element[]): unknown[] {
      const sources: unknown[] = [];
      const seen = new WeakSet<object>();
      for (const node of nodes) {
        for (const source of vueSources(node)) {
          if (!source || typeof source !== "object" || seen.has(source)) continue;
          seen.add(source);
          sources.push(source);
        }
      }
      return sources;
    }

    const domElements = Array.from(root.querySelectorAll("*")).slice(0, DOM_SCAN_ELEMENT_LIMIT);
    for (const element of [root, ...domElements]) {
      const sourceName = text(element.getAttribute?.("title") || (element as HTMLElement).dataset?.displayname || "");
      for (const attribute of Array.from(element.attributes || [])) {
        for (const fullCode of extractSheetFieldCodes(attribute.value)) {
          register(fullCode, sourceName);
        }
      }
    }
    for (const fullCode of extractSheetFieldCodes(root.innerHTML)) {
      register(fullCode);
    }

    // 编码原始数据可能挂在任意子表/字段组件的 Vue 状态上，采集关键节点祖先链比只读根节点更稳。
    const vueSourceNodes = [
      root,
      ...domElements.filter((element) => (
        (element as VueElement).__vue__ ||
        (element as VueElement).__vueParentComponent ||
        element.matches?.("[data-code], .sheet-control, [data-sheet='true'], .grid-view-title")
      ))
    ].slice(0, VUE_SOURCE_NODE_LIMIT);

    for (const source of uniqueVueSources(vueSourceNodes)) {
      for (const object of collectObjects(source)) {
        const sourceName = readObjectValue(object, ["displayname", "label", "title", "fieldname", "controlname", "name"]);
        const primitiveValues = readObjectValues(object);
        for (const item of primitiveValues) {
          for (const fullCode of extractSheetFieldCodes(item.value)) {
            register(fullCode, sourceName);
          }
        }

        const sheetCodes = primitiveValues
          .filter((item) => isSheetCode(item.value) && /(sheet|table|grid|parent|schema|data|code)/.test(item.key))
          .map((item) => item.value);
        const fieldCodes = primitiveValues
          .filter((item) => isFieldCode(item.value) && /(field|control|property|schema|data|code)/.test(item.key))
          .map((item) => item.value);
        for (const sheetCode of sheetCodes) {
          ensureGroup(sheetCode, sourceName);
        }
        if (sheetCodes.length === 1 && fieldCodes.length) {
          for (const fieldCode of fieldCodes) {
            register(`${sheetCodes[0] ?? ""}.${fieldCode}`, sourceName);
          }
        }
      }
    }

    return groupOrder.map((sheetCode) => {
      const group = groups.get(sheetCode);
      if (group) group.entries.sort((left, right) => left.order - right.order);
      return group;
    }).filter((group): group is SheetFieldGroup => Boolean(group));
  }
  function resolveSheetFieldGroup(
    catalog: SheetFieldGroup[],
    control: { code?: string; displayName?: string; children?: readonly { code: string }[] },
  ): SheetFieldGroup | null {
    const children = Array.isArray(control.children) ? control.children : [];
    const controlCode = text(control.code);
    if (controlCode) {
      const byControlCode = catalog.find((group) => group.sheetCode === controlCode);
      if (byControlCode) return byControlCode;
    }

    const directSheetCode = children.map((child) => sheetCodeFromFieldCode(child.code)).find(Boolean);
    if (directSheetCode) {
      return catalog.find((group) => group.sheetCode === directSheetCode) || null;
    }

    const byName = catalog.find((group) => group.names.some((name) => namesMatch(name, control.displayName)));
    if (byName) return byName;

    const childCount = children.length;
    const bySize = catalog.filter((group) => group.entries.length >= childCount);
    return bySize.length === 1 ? (bySize[0] ?? null) : null;
  }
  // 氚云子表内控件在当前 DOM 中常缺少 data-code；最终按"子表编码.F字段编码"的全局顺序回填。
  function childrenOf(container: Element, sheetFieldGroup: SheetFieldGroup | null = null): DomSheetChild[] {
    return Array.from(container.querySelectorAll("[data-sheet='true'] .sheet-control")).map((item, position) => {
      const displayName = text(readAttribute(item, ["title"]) || item.querySelector(".title")?.textContent);
      const index = text(item.getAttribute("index"));
      const vueMetadata = vueControlMetadata(item, displayName, index);
      const rawCode = text(readAttribute(item, ["code", "control-code", "field-code"]) || vueMetadata.code);
      const fieldIndex = Number(index);
      const orderedIndex = Number.isInteger(fieldIndex) && fieldIndex >= 0 ? fieldIndex : position;
      const orderedCode = sheetFieldGroup?.entries?.[orderedIndex]?.code || "";
      return {
        code: text(normalizeSheetFieldCode(rawCode) || orderedCode || rawCode),
        controlKey: text(readAttribute(item, ["controlkey", "control-key", "control-type"]) || vueMetadata.controlKey || inferSheetControlType(item)),
        displayName: text(displayName || vueMetadata.displayName),
        index
      };
    });
  }
  // 子表控件编码缺失时，捕获当前页面 DOM 和 Vue 状态快照，便于诊断编码匹配失败的根因。
  function buildMissingCodeDomSnapshot(root: Element, sheetFieldCatalog: SheetFieldGroup[]): MissingCodeSnapshot {
    const snap: MissingCodeSnapshot = {
      sheetFieldCatalog: [],
      sheetContainers: []
    };

    // 输出全局字段编码目录摘要
    for (let gi = 0; gi < sheetFieldCatalog.length; gi++) {
      const group = sheetFieldCatalog[gi];
      if (!group) continue;
      snap.sheetFieldCatalog.push({
        sheetCode: group.sheetCode,
        names: group.names,
        entryCount: group.entries.length,
        entries: group.entries.map(function (entry) {
          return { code: entry.code, displayName: entry.displayName || "" };
        })
      });
    }

    // 输出每个子表容器的 DOM 结构及 Vue 状态线索
    const sheetContainers = Array.from(root.querySelectorAll("[data-sheet='true']"));
    for (let ci = 0; ci < sheetContainers.length && ci < 20; ci++) {
      const container = sheetContainers[ci];
      if (!container) continue;
      const containerInfo: SnapshotContainer = {
        tagName: String(container.tagName || ""),
        className: String(container.className || ""),
        attributeKeys: Array.from(container.attributes || []).slice(0, 30).map(function (attr) {
          return { name: attr.name, value: String(attr.value || "").substring(0, 300) };
        }),
        sheetControls: []
      };

      const sheetControls = Array.from(container.querySelectorAll(".sheet-control"));
      for (let si = 0; si < sheetControls.length && si < 50; si++) {
        const sc = sheetControls[si];
        if (!sc) continue;
        const controlInfo: SnapshotSheetControl = {
          outerHTML: String(sc.outerHTML || "").substring(0, CONTENT_SNIPPET_LENGTH),
          attributeKeys: Array.from(sc.attributes || []).slice(0, 20).map(function (attr) {
            return { name: attr.name, value: String(attr.value || "").substring(0, 300) };
          }),
          textContent: String(sc.textContent || "").replace(/\s+/g, " ").trim().substring(0, 200),
          vueKeys: []
        };

        // 收集 .sheet-control 节点 Vue 状态中与编码匹配相关的 key
        const sources = vueSources(sc);
        const seenVueKeys: Record<string, boolean> = {};
        for (let vi = 0; vi < sources.length && Object.keys(seenVueKeys).length < 40; vi++) {
          const source = sources[vi];
          if (!source || typeof source !== "object") continue;
          const keys = Object.keys(source).filter(function (k) {
            return /(code|field|control|property|schema|data|type|name|label|title|index|display|sheet|sort|order|key)/i.test(k);
          });
          for (let ki = 0; ki < keys.length && Object.keys(seenVueKeys).length < 40; ki++) {
            const key = keys[ki];
            if (!key || seenVueKeys[key]) continue;
            seenVueKeys[key] = true;
            const rawValue = (source as Record<string, unknown>)[key];
            const type = typeof rawValue;
            let displayValue = "";
            if (type === "string") displayValue = (rawValue as string).substring(0, 150);
            else if (type === "number" || type === "boolean") displayValue = String(rawValue);
            else if (rawValue && type === "object") displayValue = "[object]";
            controlInfo.vueKeys.push({ key: key, value: displayValue, type: type });
          }
        }

        containerInfo.sheetControls.push(controlInfo);
      }

      snap.sheetContainers.push(containerInfo);
    }

    return snap;
  }
  // 检查 controls 中是否有子表控件编码缺失
  function hasMissingChildCodes(controls: DomControl[]): boolean {
    for (let ci = 0; ci < controls.length; ci++) {
      const control = controls[ci];
      const children = control && Array.isArray(control.children) ? control.children : [];
      for (let si = 0; si < children.length; si++) {
        const child = children[si];
        if (child && !String(child.code || "").trim()) return true;
      }
    }
    return false;
  }
  // 从氚云设计器全局 allControls（Vue 实例属性）中提取所有控件的完整信息，
  // 包括自定义编码、关联表单、默认值、选项、显示隐藏规则等。
  // 该方式直接读取设计器状态，不依赖 DOM 属性或 Vue 深度遍历，优先使用。
  function findDesignerAllControls(): Record<string, unknown> | null {
    // 辅助：在 Vue 实例及其 $children/$data/$options 中递归查找 allControls
    function searchVueForAllControls(vueInstance: unknown): Record<string, unknown> | null {
      if (!vueInstance || typeof vueInstance !== "object") return null;
      const vm = vueInstance as Record<string, unknown>;
      // 1. 直接属性
      const direct = vm.allControls;
      if (direct && typeof direct === "object" && Object.keys(direct).length > 0) {
        return direct as Record<string, unknown>;
      }
      // 2. $data
      const data = vm.$data as Record<string, unknown> | undefined;
      if (data?.allControls && typeof data.allControls === "object" && Object.keys(data.allControls).length > 0) {
        return data.allControls as Record<string, unknown>;
      }
      // 3. $options
      const options = vm.$options as Record<string, unknown> | undefined;
      if (options?.allControls && typeof options.allControls === "object" && Object.keys(options.allControls).length > 0) {
        return options.allControls as Record<string, unknown>;
      }
      // 4. 递归 $children
      const children = vm.$children;
      if (Array.isArray(children)) {
        for (let i = 0; i < children.length; i++) {
          const found = searchVueForAllControls(children[i]);
          if (found) return found;
        }
      }
      return null;
    }

    // 5. 页面所有带 __vue__ 的 DOM 元素遍历查找
    function searchAllDomForAllControls(): Record<string, unknown> | null {
      const allElements = document.querySelectorAll("*");
      for (let i = 0; i < allElements.length; i++) {
        const el = allElements[i] as VueElement | undefined;
        if (el?.__vue__) {
          const found = searchVueForAllControls(el.__vue__);
          if (found) return found;
        }
      }
      return null;
    }

    // 优先通过设计器根节点读取。新版氚云改用 micro-app 微前端，根节点类名随版本变化，
    // 因此按候选列表逐个尝试，同时兼容 Vue2 的 __vue__ 与 Vue3 的 __vueParentComponent。
    const designerRootSelectors = [".designer.web", ".form-designer", ".designer-layout", "#microApp"];
    for (const selector of designerRootSelectors) {
      const designerRoot = document.querySelector(selector) as VueElement | null;
      if (!designerRoot) continue;
      if (designerRoot.__vue__) {
        const found = searchVueForAllControls(designerRoot.__vue__);
        if (found) return found;
      }
      // Vue3：沿组件 parent 链上溯，逐层检查 proxy / ctx 上是否挂了 allControls（如 Pinia store）。
      let component: Vue3ComponentLike | null = designerRoot.__vueParentComponent ?? null;
      for (let depth = 0; component && depth < 24; depth++) {
        const found = searchVueForAllControls(component.proxy ?? component.ctx);
        if (found) return found;
        component = component.parent ?? null;
      }
    }

    // 回退：从子表控件沿祖先链查找
    const sheetControl = document.querySelector('[data-sheet="true"] .sheet-control') as VueElement | null;
    if (sheetControl) {
      for (let node: VueElement | null = sheetControl; node; node = node.parentElement as VueElement | null) {
        if (node.__vue__) {
          const foundInAncestor = searchVueForAllControls(node.__vue__);
          if (foundInAncestor) return foundInAncestor;
        }
      }
    }

    // 最终回退：遍历所有 DOM 元素的 __vue__ 查找
    return searchAllDomForAllControls();
  }
  // 从 allControls entry 中读取字段值，优先取 entry.options 内的属性（氚云实际数据存放在 options 子对象中），
  // 若 options 中不存在则回退到 entry 顶层属性，兼容不同的数据格式。
  function readAllControlField(entry: Record<string, unknown>, fieldName: string): unknown {
    const opts = entry?.options;
    if (opts && typeof opts === "object") {
      const optsRecord = opts as Record<string, unknown>;
      if (optsRecord[fieldName] !== undefined && optsRecord[fieldName] !== null) {
        return optsRecord[fieldName];
      }
    }
    return entry[fieldName];
  }
  // entry 全部属性名（options 优先，其次 entry 自身），用于关键字兜底与键名诊断
  function entryFieldNames(entry: Record<string, unknown>): string[] {
    const names: string[] = [];
    const options = entry?.options;
    if (options && typeof options === "object") names.push(...Object.keys(options as Record<string, unknown>));
    for (const key of Object.keys(entry || {})) names.push(key);
    return names;
  }
  // 控件定义内容（副标题 / 悬浮提示 / 格式）：先按候选键名全等匹配，再按关键字包含匹配兜底
  function readAllControlText(entry: Record<string, unknown>, candidates: string[], keywords: string[]): string {
    const opts = entry?.options && typeof entry.options === "object"
      ? entry.options as Record<string, unknown>
      : null;
    function read(name: string): string {
      const fromOptions = readKeyInsensitive(opts, name);
      return fieldText(fromOptions !== undefined && fromOptions !== null ? fromOptions : readKeyInsensitive(entry, name));
    }
    for (const name of candidates) {
      const field = read(name);
      if (field) return field;
    }
    for (const name of entryFieldNames(entry)) {
      const key = name.toLowerCase();
      if (!keywords.some((keyword) => key.indexOf(keyword) >= 0)) continue;
      if (isExcludedKeywordKey(name)) continue;
      const field = read(name);
      if (field) return field;
    }
    const nestedOptions = findKeywordText(opts, keywords, 2);
    if (nestedOptions) return nestedOptions;
    return findKeywordText(entry, keywords, 1);
  }
  // 是否不允许重复录入：唯一类键名即正向语义，允许重复类键名读取后取反
  function readAllControlNotRepeat(entry: Record<string, unknown>): boolean {
    const opts = entry?.options && typeof entry.options === "object"
      ? entry.options as Record<string, unknown>
      : null;
    function flagOf(candidates: string[]): boolean | null {
      for (const name of candidates) {
        const fromOptions = readKeyInsensitive(opts, name);
        const flag = fieldFlag(fromOptions !== undefined && fromOptions !== null ? fromOptions : readKeyInsensitive(entry, name));
        if (flag !== null) return flag;
      }
      return null;
    }
    const notRepeat = flagOf(NOT_REPEAT_FIELD_CANDIDATES);
    if (notRepeat !== null) return notRepeat;
    const allowRepeat = flagOf(REPEAT_ALLOWED_FIELD_CANDIDATES);
    return allowRepeat === null ? false : !allowRepeat;
  }

  // 将 allControls 原始数据转换为与现有 DOM 扫描一致的 controls 数组格式
  function extractControlsFromAllControls(rawAllControls: Record<string, unknown>, params: Record<string, string>): AllControl[] {
    const entries: { key: string; entry: Record<string, unknown> }[] = [];
    for (const key in rawAllControls) {
      if (!Object.prototype.hasOwnProperty.call(rawAllControls, key)) continue;
      const entry = rawAllControls[key];
      if (!entry || typeof entry !== "object") continue;
      const entryRecord = entry as Record<string, unknown>;
      entries.push({ key: key, entry: entryRecord });
      rememberOptionKeys(entryFieldNames(entryRecord));
    }
    // 分类：不含点号的是容器控件（主表字段/子表容器），含点号的是子表内字段（sheetCode.fieldCode）
    const containerEntries = entries.filter(function (e) { return e.key.indexOf(".") < 0; });
    const childEntries = entries.filter(function (e) { return e.key.indexOf(".") >= 0; });

    // 将子表字段按 sheetCode（Dxxxxx 前缀）分组
    const childrenBySheetCode: Record<string, AllControlChild[]> = {};
    for (let ci = 0; ci < childEntries.length; ci++) {
      const childEntry = childEntries[ci];
      if (!childEntry) continue;
      const cKey = childEntry.key;
      const cEntry = childEntry.entry;
      const dotIndex = cKey.indexOf(".");
      const sheetCode = cKey.substring(0, dotIndex);
      const fieldCode = cKey.substring(dotIndex + 1);

      if (!childrenBySheetCode[sheetCode]) {
        childrenBySheetCode[sheetCode] = [];
      }
      const bucket = childrenBySheetCode[sheetCode];
      if (!bucket) continue;
      const cDefaultItems = readAllControlField(cEntry, "DefaultItems");
      // ControlKey（options 内字符串，如 "FormTextBox"）优先于 type（顶层数字，如 301）
      const cControlKey = text(readAllControlField(cEntry, "ControlKey") || readAllControlField(cEntry, "type"));
      // 子表内同样遵守读取规则：布局 / 说明类子控件不读取
      if (!isReadableControlKey(cControlKey)) continue;
      bucket.push({
        code: fieldCode,
        displayName: text(readAllControlField(cEntry, "DisplayName")),
        controlKey: cControlKey,
        subTitle: readAllControlText(cEntry, SUB_TITLE_FIELD_CANDIDATES, SUB_TITLE_FIELD_KEYWORDS),
        format: readAllControlText(cEntry, FORMAT_FIELD_CANDIDATES, FORMAT_FIELD_KEYWORDS),
        notRepeat: readAllControlNotRepeat(cEntry),
        defaultValue: text(readAllControlField(cEntry, "DefaultValue")),
        boschemaCode: text(readAllControlField(cEntry, "BOSchemaCode")),
        // 选项来源与新版路径一致：非 Custom 时 FromCode 不输出设计器占位选项
        dataSource: text(readAllControlField(cEntry, "DataSource")),
        displayRule: safeText(readAllControlField(cEntry, "DisplayRule")),
        defaultItems: Array.isArray(cDefaultItems) ? cDefaultItems : (cDefaultItems ? [cDefaultItems] : [])
      });
    }

    // 构建顶层 controls 数组，容器条目按子表类型（FormGridView）判断是否有子表子字段
    const controls: AllControl[] = [];
    const formId = text(params.id);
    void formId;
    for (let ti = 0; ti < containerEntries.length; ti++) {
      const containerEntry = containerEntries[ti];
      if (!containerEntry) continue;
      const tKey = containerEntry.key;
      const tEntry = containerEntry.entry;
      // ControlKey（options 内字符串，如 "FormTextBox"）优先于 type（顶层数字，如 301）
      const controlKey = text(readAllControlField(tEntry, "ControlKey") || readAllControlField(tEntry, "type"));
      // 布局 / 容器 / 说明类控件不读取（子表 FormGridView 属读取类型，其子控件已单独过滤）
      if (!isReadableControlKey(controlKey)) continue;
      const children = childrenBySheetCode[tKey] || [];
      const tDefaultItems = readAllControlField(tEntry, "DefaultItems");

      controls.push({
        code: tKey,
        displayName: text(readAllControlField(tEntry, "DisplayName") || readAllControlField(tEntry, "name")),
        controlKey: controlKey,
        sheetCode: tKey,
        children: children,
        // 以下字段优先从 entry.options 读取（氚云实际数据位于 options 子对象），回退到 entry 顶层
        subTitle: readAllControlText(tEntry, SUB_TITLE_FIELD_CANDIDATES, SUB_TITLE_FIELD_KEYWORDS),
        format: readAllControlText(tEntry, FORMAT_FIELD_CANDIDATES, FORMAT_FIELD_KEYWORDS),
        notRepeat: readAllControlNotRepeat(tEntry),
        boschemaCode: text(readAllControlField(tEntry, "BOSchemaCode")),
        // 选项来源与新版路径一致：非 Custom 时 FromCode 不输出设计器占位选项
        dataSource: text(readAllControlField(tEntry, "DataSource")),
        defaultValue: text(readAllControlField(tEntry, "DefaultValue")),
        displayRule: safeText(readAllControlField(tEntry, "DisplayRule")),
        defaultItems: Array.isArray(tDefaultItems) ? tDefaultItems : (tDefaultItems ? [tDefaultItems] : [])
      });
    }

    // 处理孤儿子表字段（sheetCode 在 containerEntries 中不存在的情况，比如主表单字段挂在 formId 或 appCode 下面）
    for (const sc in childrenBySheetCode) {
      if (!Object.prototype.hasOwnProperty.call(childrenBySheetCode, sc)) continue;
      const existing = containerEntries.some(function (e) { return e.key === sc; });
      const orphanChildren = childrenBySheetCode[sc];
      if (!existing && orphanChildren && orphanChildren.length > 0) {
        for (let oi = 0; oi < orphanChildren.length; oi++) {
          const orphan = orphanChildren[oi];
          if (!orphan) continue;
          controls.push({
            code: orphan.code,
            displayName: orphan.displayName,
            controlKey: orphan.controlKey,
            sheetCode: "",
            children: [],
            subTitle: orphan.subTitle,
            format: orphan.format,
            notRepeat: orphan.notRepeat,
            boschemaCode: orphan.boschemaCode,
            defaultValue: orphan.defaultValue,
            displayRule: orphan.displayRule,
            defaultItems: orphan.defaultItems || []
          });
        }
      }
    }

    return controls;
  }

  // ── 新版设计器接口（/v1/formdesign/load）────────────────────────
  // 新版氚云把控件树序列化进 returnData.designContent（JSON 字符串数组），
  // 节点形状为 { Key, ParentKey, Options: { ControlKey, DisplayName, DisplayRule, ... }, Type, ChildControls }。
  // DOM 只保留 data-field / data-control-key，拿不到选项值、默认值、关联表单和隐藏规则，因此接口为主路径。
  function readNodeField(node: Record<string, unknown>, fieldName: string): unknown {
    const options = node?.Options;
    if (options && typeof options === "object") {
      const optionsRecord = options as Record<string, unknown>;
      for (const key of Object.keys(optionsRecord)) {
        if (key.toLowerCase() === fieldName.toLowerCase()) {
          const value = optionsRecord[key];
          if (value !== undefined && value !== null) return value;
        }
      }
    }
    for (const key of Object.keys(node || {})) {
      if (key.toLowerCase() === fieldName.toLowerCase()) {
        const value = node[key];
        if (value !== undefined && value !== null) return value;
      }
    }
    return undefined;
  }
  // 显示隐藏规则在新版是 { Rule: "..." }，为空时输出空串，避免 FromCode 出现 {"Rule":""}
  function readNodeRule(value: unknown): string {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return text(value);
    if (typeof value === "object") {
      const record = value as Record<string, unknown>;
      const rule = record.Rule ?? record.rule;
      if (rule !== undefined && rule !== null) return text(rule);
      return safeText(value);
    }
    return text(value);
  }
  function readNodeItems(value: unknown): unknown[] {
    return Array.isArray(value) ? value : (value ? [value] : []);
  }
  // 回填映射 MappingControls：JSON 字符串或对象 {本地控件编码: 关联表单字段}，渲染为「本地←关联」清单
  function readMappingControlsText(value: unknown): string {
    if (value === null || value === undefined) return "";
    let record: Record<string, unknown> | null = null;
    if (typeof value === "object") record = value as Record<string, unknown>;
    else if (typeof value === "string" && value.trim()) {
      try {
        const parsed: unknown = JSON.parse(value);
        if (parsed && typeof parsed === "object") record = parsed as Record<string, unknown>;
      } catch (_error) {
        return "";
      }
    }
    if (!record) return "";
    const parts: string[] = [];
    for (const key of Object.keys(record)) {
      const target = record[key];
      if (target === undefined || target === null) continue;
      const targetText = typeof target === "object" ? safeText(target) : String(target);
      if (!key || !targetText) continue;
      parts.push(`${key}←${targetText}`);
    }
    return parts.join("、");
  }
  // 数据联动配置：DataLinkSchemaCode 非空时输出编码，条件配置非空时附加 JSON
  function readDataLinkText(node: Record<string, unknown>): string {
    const schemaCode = text(readNodeField(node, "DataLinkSchemaCode"));
    if (!schemaCode) return "";
    const condition = readNodeField(node, "DataLinkCondition");
    if (Array.isArray(condition) && condition.length > 0) return `${schemaCode}（条件: ${safeText(condition)}）`;
    return schemaCode;
  }
  // 流水号规则 SeqNoStructure：Type1=日期占位（YYYY/YYYYMMDD）、Type2=递增序号、Type4=表单字段值前缀
  function readSeqNoRuleText(value: unknown): string {
    if (!Array.isArray(value) || value.length === 0) return "";
    const parts: string[] = [];
    for (const item of value) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const type = text(record.Type);
      const label = text(record.Label);
      const val = text(record.Value);
      if (type === "2") {
        parts.push(`${text(record.IncreNum) || "1"}位递增`);
      } else if (type === "4") {
        parts.push(label ? `字段值(${label})` : (val ? `字段值(${val})` : "字段值"));
      } else if (val) {
        parts.push(val);
      }
    }
    return parts.join(" + ");
  }
  // 子表显示列 DisplayFields：项可能是字符串或对象（name / label / DataField 字段）
  function readDisplayFieldsText(value: unknown): string {
    if (!Array.isArray(value) || value.length === 0) return "";
    const parts: string[] = [];
    for (const item of value) {
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const name = text(record.name ?? record.Name ?? record.label ?? record.Label ?? record.displayName ?? record.DisplayName ?? record.DataField ?? record.dataField);
        if (name) parts.push(name);
      } else {
        const name = text(item);
        if (name) parts.push(name);
      }
    }
    return parts.join("、");
  }
  // 数字小数位 DecimalPlaces：-1 / 空 表示不限制，仅输出明确配置的位数
  function readDecimalPlacesText(value: unknown): string {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return "";
    return String(value);
  }
  // 节点全部属性名（Options 优先，其次节点自身），用于关键字兜底与键名诊断
  function nodeFieldNames(node: Record<string, unknown>): string[] {
    const names: string[] = [];
    const options = node?.Options;
    if (options && typeof options === "object") names.push(...Object.keys(options as Record<string, unknown>));
    for (const key of Object.keys(node || {})) names.push(key);
    return names;
  }
  // 控件定义内容（副标题 / 悬浮提示 / 格式）：先按候选键名全等匹配，再按关键字包含匹配兜底
  function readNodeText(node: Record<string, unknown>, candidates: string[], keywords: string[]): string {
    for (const name of candidates) {
      const field = fieldText(readNodeField(node, name));
      if (field) return field;
    }
    for (const name of nodeFieldNames(node)) {
      const key = name.toLowerCase();
      if (!keywords.some((keyword) => key.indexOf(keyword) >= 0)) continue;
      if (isExcludedKeywordKey(name)) continue;
      const field = fieldText(readNodeField(node, name));
      if (field) return field;
    }
    const nestedOptions = findKeywordText(node?.Options, keywords, 2);
    if (nestedOptions) return nestedOptions;
    return findKeywordText(node, keywords, 1);
  }
  // 是否不允许重复录入：唯一类键名即正向语义，允许重复类键名读取后取反
  function readNodeNotRepeat(node: Record<string, unknown>): boolean {
    for (const name of NOT_REPEAT_FIELD_CANDIDATES) {
      const flag = fieldFlag(readNodeField(node, name));
      if (flag !== null) return flag;
    }
    for (const name of REPEAT_ALLOWED_FIELD_CANDIDATES) {
      const flag = fieldFlag(readNodeField(node, name));
      if (flag !== null) return !flag;
    }
    return false;
  }
  // 布局 / 容器节点：ControlKey 为 FormLayout 等，或 Type 为数字码 101 / 102
  function isLayoutNode(node: Record<string, unknown>, controlKey: string): boolean {
    const typeCode = text(node.Type).toLowerCase();
    const key = controlKey.toLowerCase();
    return IGNORED_CONTROL_KEYS.indexOf(key) >= 0 || IGNORED_CONTROL_KEYS.indexOf(typeCode) >= 0;
  }
  function toDesignChild(node: Record<string, unknown>): AllControlChild {
    return {
      code: text(node.Key),
      displayName: text(readNodeField(node, "DisplayName")),
      controlKey: text(readNodeField(node, "ControlKey") ?? readNodeField(node, "Type")),
      subTitle: readNodeText(node, SUB_TITLE_FIELD_CANDIDATES, SUB_TITLE_FIELD_KEYWORDS),
      format: readNodeText(node, FORMAT_FIELD_CANDIDATES, FORMAT_FIELD_KEYWORDS),
      notRepeat: readNodeNotRepeat(node),
      defaultValue: text(readNodeField(node, "DefaultValue")),
      boschemaCode: text(readNodeField(node, "BOSchemaCode")),
      displayRule: readNodeRule(readNodeField(node, "DisplayRule")),
      defaultItems: readNodeItems(readNodeField(node, "DefaultItems") ?? readNodeField(node, "Items")),
      dataSource: text(readNodeField(node, "DataSource")),
      isMappingProperty: fieldFlag(readNodeField(node, "IsMappingProperty")) === true,
      boschemaField: text(readNodeField(node, "BOSchemaField")),
      boschemaName: text(readNodeField(node, "BOSchemaName")),
      mappingField: text(readNodeField(node, "MappingField")),
      mappingText: readMappingControlsText(readNodeField(node, "MappingControls")),
      associationFilter: readNodeRule(readNodeField(node, "AssociationFilter")),
      placeHolder: text(readNodeField(node, "PlaceHolder")),
      computationRule: readNodeRule(readNodeField(node, "ComputationRule")),
      seqNoRule: readSeqNoRuleText(readNodeField(node, "SeqNoStructure")),
      unitSelectionRange: text(readNodeField(node, "UnitSelectionRange")),
      dataLink: readDataLinkText(node),
      displayFields: readDisplayFieldsText(readNodeField(node, "DisplayFields")),
      gridViewMode: text(readNodeField(node, "GridViewMode")),
      rowHeight: text(readNodeField(node, "RowHeight")),
      decimalPlaces: readDecimalPlacesText(readNodeField(node, "DecimalPlaces")),
      maxValue: text(readNodeField(node, "MaxValue")),
      minValue: text(readNodeField(node, "MinValue"))
    };
  }
  function toDesignControl(node: Record<string, unknown>, children: AllControlChild[]): AllControl {
    return {
      code: text(node.Key),
      displayName: text(readNodeField(node, "DisplayName")),
      controlKey: text(readNodeField(node, "ControlKey") ?? readNodeField(node, "Type")),
      sheetCode: children.length > 0 ? text(node.Key) : "",
      children,
      subTitle: readNodeText(node, SUB_TITLE_FIELD_CANDIDATES, SUB_TITLE_FIELD_KEYWORDS),
      format: readNodeText(node, FORMAT_FIELD_CANDIDATES, FORMAT_FIELD_KEYWORDS),
      notRepeat: readNodeNotRepeat(node),
      boschemaCode: text(readNodeField(node, "BOSchemaCode")),
      defaultValue: text(readNodeField(node, "DefaultValue")),
      displayRule: readNodeRule(readNodeField(node, "DisplayRule")),
      defaultItems: readNodeItems(readNodeField(node, "DefaultItems") ?? readNodeField(node, "Items")),
      dataSource: text(readNodeField(node, "DataSource")),
      isMappingProperty: fieldFlag(readNodeField(node, "IsMappingProperty")) === true,
      boschemaField: text(readNodeField(node, "BOSchemaField")),
      boschemaName: text(readNodeField(node, "BOSchemaName")),
      mappingField: text(readNodeField(node, "MappingField")),
      mappingText: readMappingControlsText(readNodeField(node, "MappingControls")),
      associationFilter: readNodeRule(readNodeField(node, "AssociationFilter")),
      placeHolder: text(readNodeField(node, "PlaceHolder")),
      computationRule: readNodeRule(readNodeField(node, "ComputationRule")),
      seqNoRule: readSeqNoRuleText(readNodeField(node, "SeqNoStructure")),
      unitSelectionRange: text(readNodeField(node, "UnitSelectionRange")),
      dataLink: readDataLinkText(node),
      displayFields: readDisplayFieldsText(readNodeField(node, "DisplayFields")),
      gridViewMode: text(readNodeField(node, "GridViewMode")),
      rowHeight: text(readNodeField(node, "RowHeight")),
      decimalPlaces: readDecimalPlacesText(readNodeField(node, "DecimalPlaces")),
      maxValue: text(readNodeField(node, "MaxValue")),
      minValue: text(readNodeField(node, "MinValue"))
    };
  }
  function extractControlsFromDesignContent(nodes: unknown[]): AllControl[] {
    const controls: AllControl[] = [];
    function visit(list: unknown[]): void {
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const node = item as Record<string, unknown>;
        rememberOptionKeys(nodeFieldNames(node));
        const controlKey = text(readNodeField(node, "ControlKey"));
        const childNodes = Array.isArray(node.ChildControls) ? node.ChildControls : [];
        // 布局容器（一行多列 / 分组标题 / 标签页）：展开其子控件到主表层级
        if (isLayoutNode(node, controlKey)) {
          visit(childNodes);
          continue;
        }
        if (!isReadableControlKey(controlKey || text(node.Type))) continue;
        const isSheet = controlKey.toLowerCase() === "formgridview";
        const children = isSheet
          ? childNodes
            .filter((child): child is Record<string, unknown> => Boolean(child) && typeof child === "object")
            .map(toDesignChild)
            .filter((child) => isReadableControlKey(child.controlKey))
          : [];
        controls.push(toDesignControl(node, children));
      }
    }
    visit(nodes);
    return controls;
  }
  // 副标题 / 格式 一个都没读到时，回带控件属性键名样本，便于按实际键名对接（对接后自动静默）
  function definitionFieldDiagnostic(controls: AllControl[]): string {
    function hasTextField(control: AllControlChild | AllControl): boolean {
      return Boolean(control.subTitle || control.format);
    }
    function hit(control: AllControl): boolean {
      if (hasTextField(control)) return true;
      return (control.children || []).some(hasTextField);
    }
    if (controls.some(hit)) return "";
    if (!optionKeySample.length) return "";
    return `副标题/格式 均未读取到，控件属性键名：${optionKeySample.slice(0, 40).join("、")}`;
  }
  async function loadControlsFromFormDesignApi(schemaCode: string): Promise<AllControl[] | null> {
    if (!schemaCode) return null;
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 6000);
    try {
      const response = await fetch(`/v1/formdesign/load?schemaCode=${encodeURIComponent(schemaCode)}`, {
        credentials: "include",
        signal: controller.signal
      });
      if (!response.ok) return null;
      const payload = (await response.json()) as Record<string, unknown>;
      const returnData = payload?.returnData;
      if (!returnData || typeof returnData !== "object") return null;
      const designContent = (returnData as Record<string, unknown>).designContent;
      if (typeof designContent !== "string" || !designContent.trim()) return null;
      const parsed: unknown = JSON.parse(designContent);
      if (!Array.isArray(parsed)) return null;
      return extractControlsFromDesignContent(parsed);
    } catch (_error) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  try {
    const params = pageParams();

    // 策略0：新版设计器接口，designContent 携带完整控件树（选项值 / 默认值 / 关联表单 / 隐藏规则齐全）
    const apiControls = await loadControlsFromFormDesignApi(text(params.id));
    if (apiControls && apiControls.length > 0) {
      return {
        ok: true,
        pageUrl: window.location.href,
        appCode: text(params.appcode),
        formId: text(params.id),
        controls: apiControls,
        source: "formDesignApi",
        readDiagnostic: `formDesignApi controls=${apiControls.length}`,
        fieldDiagnostic: definitionFieldDiagnostic(apiControls)
      } as unknown as H3yunDesignerMetadataResult;
    }

    // 优先使用 Vue allControls 全局状态读取完整控件编码（含自定义编码），
    // 该方式直接读取设计器状态，不受 DOM 懒加载影响，编码最完整。
    const designerAllControls = findDesignerAllControls();
    if (designerAllControls && Object.keys(designerAllControls).length > 0) {
      const controls = extractControlsFromAllControls(designerAllControls, params);
      if (controls.length > 0) {
        // 说明：原生 controls 字段（displayName/controlKey/children 等）与契约 ControlMeta 形状不同，
        // 为保留原生字段名，在返回边界做一次断言。
        return { ok: true, pageUrl: window.location.href, appCode: text(params.appcode), formId: text(params.id), controls, source: "allControls", fieldDiagnostic: definitionFieldDiagnostic(controls) } as unknown as H3yunDesignerMetadataResult;
      }
    }

    // 回退：通过 DOM 扫描 + Vue 状态遍历 + 编码目录回填获取控件编码（兜底逻辑）
    // 氚云设计器主表控件有两种常见结构：
    // 1. 早期版本：.control-container[data-code]
    // 2. 旧版设计器：.layout-control__item[data-code]
    // 根节点类名随版本变化（新版为 micro-app），按候选列表解析；全部未命中时退回 body，
    // 由下方控件类名过滤排除左侧工具栏等非画布元素。
    const designerRootSelectors = [".designer.web", ".form-designer", ".designer-layout", "#microApp"];
    let designerRootForDom: Element = document.body;
    let designerRootSelectorHit = "body";
    for (const selector of designerRootSelectors) {
      const candidate = document.querySelector(selector);
      if (candidate) {
        designerRootForDom = candidate;
        designerRootSelectorHit = selector;
        break;
      }
    }
    const allDataCodeElements = Array.from(designerRootForDom.querySelectorAll("[data-code]"));
    // 只取主表控件元素（排除左侧工具栏、拖拽面板等非画布控件）：
    // - control-container：早期氚云版本
    // - layout-control__item：当前氚云版本
    // 子表控件 .sheet-control 不要在此处获取，由 childrenOf() 按子表容器递归获取，避免重复
    const controlElements = allDataCodeElements.filter((el) => {
      const className = String(el.className || "");
      if (!className.includes("control-container") &&
          !className.includes("layout-control__item")) {
        return false;
      }
      // 布局 / 容器 / 说明类控件不读取（类型码缺失时保留，避免漏抓）
      return isReadableControlKey((el as HTMLElement).dataset.controlkey);
    });
    const sheetFieldCatalog = buildSheetFieldCodeCatalog(designerRootForDom);
    const controls = controlElements.map((item) => {
      const el = item as HTMLElement;
      const control: DomControl = {
        code: text(el.dataset.code),
        controlKey: text(el.dataset.controlkey),
        displayName: text(el.dataset.displayname || item.getAttribute("title")),
        children: []
      };
      const rawChildren = childrenOf(item);
      const sheetFieldGroup = resolveSheetFieldGroup(sheetFieldCatalog, { ...control, children: rawChildren });
      control.sheetCode = sheetFieldGroup?.sheetCode || rawChildren.map((child) => sheetCodeFromFieldCode(child.code)).find(Boolean) || "";
      control.children = childrenOf(item, sheetFieldGroup).filter((child) => isReadableControlKey(child.controlKey));
      return control;
    });
    const diagnosticDomSnapshot = hasMissingChildCodes(controls) ? buildMissingCodeDomSnapshot(designerRootForDom, sheetFieldCatalog) : null;
    // 控件为空最常见的根因是设计器换版导致根节点或控件属性改名，记录路径上的关键计数便于定位。
    const readDiagnostic = `root=${designerRootSelectorHit}, dataCode=${allDataCodeElements.length}, controlElements=${controlElements.length}, dataSheet=${designerRootForDom.querySelectorAll("[data-sheet='true']").length}`;
    return { ok: true, pageUrl: window.location.href, appCode: text(params.appcode), formId: text(params.id), controls, source: "dom", readDiagnostic, _diagnosticDomSnapshot: diagnosticDomSnapshot } as unknown as H3yunDesignerMetadataResult;
  } catch (error) {
    return { ok: false, errorCode: "H3YUN_DESIGNER_METADATA_FAILED", details: error instanceof Error ? error.message : String(error), controls: [] } as unknown as H3yunDesignerMetadataResult;
  }
}
