/**
 * 氚云代码匹配模块。
 *
 * 负责：C#/JS 源码内容识别、Monaco model 快照选择评分、
 * 类名/设计器 ID 提取、文件名推断、FromCode 内容生成。
 */

import { cleanInlineText } from '../utils.js';
import { H3YUN_CSHARP_PATTERN, H3YUN_FRONTEND_PATTERN, H3YUN_VUE_SFC_PATTERN, MARKDOWN_FENCE } from '../constants.js';
import { H3YUN_BOOLEAN_OPTION_VALUES, isH3yunControlReadable, resolveH3yunOptionsMode } from './control-metadata.js';

// ── 常量 ──────────────────────────────────────────────

export const H3YUN_BACKEND_FALLBACK_FILE_NAME = 'h3yun-backend.cs';
export const H3YUN_FRONTEND_FALLBACK_FILE_NAME = 'h3yun-frontend.js';
const H3YUN_LIST_MODE_SUFFIX = '_ListViewController';

// ── 模型快照类型 ──────────────────────────────────────

export interface ModelSnapshot {
  readonly sourceContent?: string;
  readonly isContainerModel?: boolean;
  readonly isAttached?: boolean;
  readonly versionId?: number;
  readonly alternativeVersionId?: number;
  readonly index?: number;
  readonly length?: number;
}

// ── 内部工具 ──────────────────────────────────────────

function snapshotSource(snapshot: ModelSnapshot): string {
  return String(snapshot.sourceContent ?? '');
}

/** 将 ModelSnapshot 转换为适合比较评分的 Record */
function toScoreRecord(snapshot: ModelSnapshot): Record<string, number> {
  return {
    isContainerModel: snapshot.isContainerModel ? 1 : 0,
    isAttached: snapshot.isAttached ? 1 : 0,
    versionId: safeNumber(snapshot.versionId),
    alternativeVersionId: safeNumber(snapshot.alternativeVersionId),
    index: safeNumber(snapshot.index, -1),
    length: snapshotLength(snapshot),
  };
}

function snapshotLength(snapshot: ModelSnapshot): number {
  const explicit = Number(snapshot.length);
  return Number.isFinite(explicit) ? explicit : snapshotSource(snapshot).length;
}

function safeNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Monaco model 候选评分：
 * 多个 JS model 同时存在时，模板代码可能更长；
 * 优先选择挂载且版本更新的当前编辑 model。
 */
function compareModelSnapshots(left: Record<string, number>, right: Record<string, number>): number {
  const priorityKeys = ['isContainerModel', 'isAttached', 'versionId', 'alternativeVersionId', 'index', 'length'];
  for (const key of priorityKeys) {
    const l = safeNumber(left[key], key === 'index' ? -1 : 0);
    const r = safeNumber(right[key], key === 'index' ? -1 : 0);
    if (l !== r) return l - r;
  }
  return 0;
}

function sanitizeFileName(value: string): string {
  return cleanInlineText(value).replace(/[<>:"/\\|?*]/g, '');
}

function appendH3yunListModeSuffix(fileBaseName: string, designMode?: 'form' | 'list' | 'unknown'): string {
  // 列表设计模式下，前后端文件都统一挂同一个后缀，避免与常规模式的同名文件冲突。
  const normalizedBaseName = sanitizeFileName(fileBaseName);
  if (!normalizedBaseName || designMode !== 'list') return normalizedBaseName;
  if (normalizedBaseName.toLowerCase().endsWith(H3YUN_LIST_MODE_SUFFIX.toLowerCase())) return normalizedBaseName;
  return `${normalizedBaseName}${H3YUN_LIST_MODE_SUFFIX}`;
}

function stripH3yunSheetCodePrefix(value: string): string {
  const normalized = cleanInlineText(value);
  const match = normalized.match(/^[A-Za-z0-9]+\.([A-Za-z0-9_]+)$/);
  return match ? (match[1] ?? normalized) : normalized;
}

// ── 公开 API ──────────────────────────────────────────

/** 判断源码内容属于前端代码（JS / Vue 单文件组件）还是后端 C# */
export function isH3yunCodeKindMatch(sourceContent: string, codeKind: 'frontend' | 'backend'): boolean {
  const snippet = (sourceContent || '').substring(0, 2000);
  const isCSharp = H3YUN_CSHARP_PATTERN.test(snippet);
  if (codeKind === 'frontend') {
    return !isCSharp && H3YUN_FRONTEND_PATTERN.test(snippet);
  }
  return isCSharp;
}

/** 从多个 model 快照中选择最佳匹配 */
export function selectH3yunCodeModelSnapshot(
  snapshots: readonly ModelSnapshot[] = [],
  codeKind: 'frontend' | 'backend' = 'frontend',
): Record<string, number> | null {
  const candidates = snapshots
    .filter((s) => isH3yunCodeKindMatch(snapshotSource(s), codeKind))
    .map(toScoreRecord);

  if (candidates.length === 0) return null;
  return candidates.reduce((best, cur) => (compareModelSnapshots(best, cur) >= 0 ? best : cur));
}

/** 从 C# 源码提取类名 */
export function extractH3yunCSharpClassName(sourceContent: string): string {
  const match = String(sourceContent || '').match(/\b(?:public\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)\b/);
  return match?.[1] ? String(match[1]) : '';
}

/** 从页面 URL 提取设计器 ID */
export function extractH3yunDesignerId(pageUrl: string): string {
  try {
    const url = new URL(pageUrl);
    const searchId = cleanInlineText(url.searchParams.get('id') ?? '');
    if (searchId) return searchId;

    const hashIndex = url.hash.indexOf('?');
    const hashQuery = hashIndex >= 0 ? url.hash.slice(hashIndex + 1) : '';
    const hashId = cleanInlineText(new URLSearchParams(hashQuery).get('id') ?? '');
    if (hashId) return hashId;

    // 新版设计器改用路径传参：/nx/designer/{form|list|view}/{应用编码}/{表单编码}，view 为列表设计
    const matched = url.pathname.match(/\/designer\/(?:form|list|view)\/([^/]+)\/([^/]+)\/?$/);
    return cleanInlineText(matched?.[2] ?? '');
  } catch (_error) {
    return '';
  }
}

/** 推断氚云后端 C# 文件名 */
export function resolveH3yunBackendFileName(input: {
  sourceContent?: string;
  pageUrl?: string;
  designMode?: 'form' | 'list' | 'unknown';
} = {}): string {
  const base = appendH3yunListModeSuffix(
    sanitizeFileName(extractH3yunCSharpClassName(input.sourceContent ?? ''))
    || sanitizeFileName(extractH3yunDesignerId(input.pageUrl ?? ''))
    || H3YUN_BACKEND_FALLBACK_FILE_NAME.replace(/\.cs$/i, ''),
    input.designMode,
  );
  return base.toLowerCase().endsWith('.cs') ? base : `${base}.cs`;
}

/**
 * 推断氚云前端代码文件名。
 *
 * 列表设计已升级为 Vue 单文件组件（<template> / <script> / <style scoped>），
 * 扩展名按内容判定；内容无法识别时列表设计默认 .vue，表单设计默认 .js。
 */
export function resolveH3yunFrontendFileName(input: {
  sourceContent?: string;
  pageUrl?: string;
  designMode?: 'form' | 'list' | 'unknown';
} = {}): string {
  const content = String(input.sourceContent ?? '');
  const looksVue = H3YUN_VUE_SFC_PATTERN.test(content);
  const looksJs = !looksVue && H3YUN_FRONTEND_PATTERN.test(content);
  const extension = looksVue || (!looksJs && input.designMode === 'list') ? '.vue' : '.js';
  const base = appendH3yunListModeSuffix(
    sanitizeFileName(extractH3yunDesignerId(input.pageUrl ?? ''))
    || H3YUN_FRONTEND_FALLBACK_FILE_NAME.replace(/\.js$/i, ''),
    input.designMode,
  );
  return base.toLowerCase().endsWith(extension) ? base : `${base}${extension}`;
}

// ── 子表控件编码检查 ──────────────────────────────────

interface H3yunControlChild {
  readonly code?: string;
}

// ── FromCode 内容生成 ──────────────────────────────────

interface FromCodeChildMeta {
  readonly code?: string;
  readonly displayName?: string;
  readonly controlKey?: string;
  /** 控件副标题 */
  readonly subTitle?: string;
  readonly defaultValue?: string;
  /** 格式（日期 DateTimeMode / 数字 / 文本等显示格式） */
  readonly format?: string;
  /** 是否不允许重复录入 */
  readonly notRepeat?: boolean;
  readonly boschemaCode?: string;
  readonly displayRule?: string;
  readonly defaultItems?: readonly { value?: string; name?: string; label?: string; text?: string }[];
  /** 选项来源（下拉/单选/复选的 DataSource：Custom / Association 等，旧版无此键） */
  readonly dataSource?: string;
  /** 关联属性（IsMappingProperty）：显示关联表单字段的本地映射控件 */
  readonly isMappingProperty?: boolean;
  /** 关联属性的来源字段编码（关联表单内的字段） */
  readonly boschemaField?: string;
  /** 关联表单显示名（FormQuery 的 BOSchemaName） */
  readonly boschemaName?: string;
  /** 关联回填的显示字段（MappingField，关联下拉用） */
  readonly mappingField?: string;
  /** 回填映射（MappingControls 渲染为「本地控件←关联字段」清单） */
  readonly mappingText?: string;
  /** 数据过滤规则（AssociationFilter.Rule） */
  readonly associationFilter?: string;
  /** 占位提示（PlaceHolder） */
  readonly placeHolder?: string;
  /** 计算规则（ComputationRule，非空时输出） */
  readonly computationRule?: string;
  /** 流水号规则（SeqNoStructure 渲染，如「YYYY + 8位递增」） */
  readonly seqNoRule?: string;
  /** 选人范围（UnitSelectionRange，非空时输出） */
  readonly unitSelectionRange?: string;
  /** 数据联动（DataLinkSchemaCode 及条件，非空时输出） */
  readonly dataLink?: string;
  /** 子表显示列（DisplayFields 渲染，非空时输出） */
  readonly displayFields?: string;
  /** 子表显示模式（GridViewMode，非空时输出） */
  readonly gridViewMode?: string;
  /** 子表行高（RowHeight，非 common 时输出） */
  readonly rowHeight?: string;
  /** 数字小数位（DecimalPlaces，-1 表示不限制不输出） */
  readonly decimalPlaces?: string;
  /** 数字最大值（MaxValue，非空时输出） */
  readonly maxValue?: string;
  /** 数字最小值（MinValue，非空时输出） */
  readonly minValue?: string;
}

interface FromCodeControlMeta extends FromCodeChildMeta {
  readonly sheetCode?: string;
  readonly children?: readonly FromCodeChildMeta[];
}

function appendOptionalField(lines: string[], label: string, value: string | undefined): void {
  const v = cleanInlineText(value ?? '');
  if (v) lines.push(`${label}: ${v}`);
}

/** 控件预设项（氚云 allControls 的 DefaultItems 形状） */
type H3yunDefaultItems = readonly { value?: string; name?: string; label?: string; text?: string }[];

/** 从预设项提取选项值文本（去空、保序） */
function extractOptionValues(items: H3yunDefaultItems | undefined): readonly string[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  return items
    .map((item: { value?: string; name?: string; label?: string; text?: string }) => {
      if (item && typeof item === 'object') {
        return String(item.value || item.name || item.label || item.text || '');
      }
      return String(item || '');
    })
    .filter(Boolean);
}

/**
 * 解析某控件需要输出的选项值。
 *
 * 氚云统一规则：只有下拉 / 单选 / 复选输出控件预设选项；是否类固定输出 `true`、`false`；
 * 其余控件（含单行文本、多行文本、关联属性等）一律不输出——设计器会给文本类控件挂上
 * 占位选项（如「选项1、选项2、选项3」），直接输出会污染 FromCode。
 *
 * 选项来源为关联表单数据（DataSource 非空且非 Custom，如 Association）时，预设项是
 * 设计器占位残留、真实选项运行时从关联表单取数无法静态获取，一律隐藏不输出。
 */
function resolveH3yunOptionsValues(
  controlKey: string | undefined,
  items: H3yunDefaultItems | undefined,
  dataSource?: string,
): readonly string[] {
  const mode = resolveH3yunOptionsMode(controlKey);
  if (mode === 'boolean') return H3YUN_BOOLEAN_OPTION_VALUES;
  if (mode !== 'items') return [];
  const source = String(dataSource ?? '').trim();
  if (source && source.toUpperCase() !== 'CUSTOM') return [];
  return extractOptionValues(items);
}

/** 追加「选项来源」行（下拉 / 单选 / 复选且设计器给出 DataSource 时输出） */
function appendOptionSourceField(lines: string[], controlKey: string | undefined, dataSource: string | undefined): void {
  if (resolveH3yunOptionsMode(controlKey) !== 'items') return;
  const source = String(dataSource ?? '').trim();
  if (!source) return;
  lines.push(`选项来源: ${source.toUpperCase() === 'CUSTOM' ? '自定义选项' : '关联表单数据'}`);
}

/** 追加「关联属性」行（IsMappingProperty 控件，标注来源字段便于识别） */
function appendMappingPropertyField(lines: string[], meta: FromCodeChildMeta): void {
  if (meta.isMappingProperty !== true) return;
  const source = cleanInlineText(meta.boschemaField ?? '');
  lines.push(source ? `关联属性: 是（来源: ${source}）` : '关联属性: 是');
}

/** 追加「选项值」行（无值时不输出该行） */
function appendOptionsField(lines: string[], values: readonly string[]): void {
  if (values.length === 0) return;
  lines.push(`选项值: ${values.join('、')}`);
}

/**
 * 输出控件定义内容：副标题、占位提示、默认值、格式、流水号规则、计算规则、
 * 选人范围、数据联动、校验（是否不允许重复录入）。
 *
 * 一律仅在设计器给出非空值 / 唯一校验开启时输出，避免每行都挂空字段；
 * 子表行高 common 为默认值，视为空处理。
 * 「悬浮提示」不输出：设计器数据中的 tip 类键名只有唯一校验占位文案，真实内容无法获取。
 */
function appendControlDefinitionFields(
  lines: string[],
  meta: FromCodeChildMeta,
): void {
  appendOptionalField(lines, '副标题', meta.subTitle);
  appendOptionalField(lines, '占位提示', meta.placeHolder);
  appendOptionalField(lines, '默认值', meta.defaultValue);
  appendOptionalField(lines, '格式', meta.format);
  appendOptionalField(lines, '小数位', meta.decimalPlaces);
  appendOptionalField(lines, '最大值', meta.maxValue);
  appendOptionalField(lines, '最小值', meta.minValue);
  appendOptionalField(lines, '流水号规则', meta.seqNoRule);
  appendOptionalField(lines, '计算规则', meta.computationRule);
  appendOptionalField(lines, '选人范围', meta.unitSelectionRange);
  appendOptionalField(lines, '数据联动', meta.dataLink);
  if (meta.notRepeat === true) lines.push('不允许重复: 是');
}

export function buildH3yunFromCodeContent(metadata: {
  pageUrl?: string;
  appCode?: string;
  formId?: string;
  source?: string;
  controls?: readonly FromCodeControlMeta[];
} = {}): string {
  const controls = Array.isArray(metadata.controls) ? metadata.controls : [];
  const lines: string[] = [
    `页面地址: ${cleanInlineText(metadata.pageUrl ?? '')}`,
    '平台: 氚云',
    `应用编码: ${cleanInlineText(metadata.appCode ?? '')}`,
    `表单ID: ${cleanInlineText(metadata.formId ?? '')}`,
    `数据来源: ${cleanInlineText(metadata.source ?? '') || 'dom'}`,
    '',
    '主表控件',
  ];

  for (const c of controls) {
    // 布局 / 容器 / 说明类控件（一行多列、分组标题、描述说明、标签页）不读取
    if (!isH3yunControlReadable(c.controlKey, c.displayName)) continue;

    lines.push(`控件名称: ${cleanInlineText(c.displayName ?? '')}`);
    lines.push(`控件编码: ${cleanInlineText(c.code ?? '')}`);
    lines.push(`控件类型: ${cleanInlineText(c.controlKey ?? '')}`);
    appendMappingPropertyField(lines, c);

    appendControlDefinitionFields(lines, c);
    appendOptionalField(lines, '关联表单', c.boschemaCode);
    appendOptionalField(lines, '关联表单名称', c.boschemaName);
    appendOptionalField(lines, '数据过滤', c.associationFilter);
    appendOptionalField(lines, '回填映射', c.mappingText);
    appendOptionalField(lines, '映射字段', c.mappingField);
    lines.push(`隐藏规则: ${cleanInlineText(c.displayRule ?? '')}`);
    appendOptionSourceField(lines, c.controlKey, c.dataSource);
    appendOptionsField(lines, resolveH3yunOptionsValues(c.controlKey, c.defaultItems, c.dataSource));

    // 子表内控件同样遵守上述读取与选项值规则；全部子控件都被忽略时不输出子表段
    const readableChildren = (Array.isArray(c.children) ? c.children : [])
      .filter((child: FromCodeChildMeta) => isH3yunControlReadable(child.controlKey, child.displayName));
    if (readableChildren.length > 0) {
      const sheetCode = cleanInlineText(c.sheetCode ?? '') || cleanInlineText(c.code ?? '');
      lines.push('', '子表信息');
      lines.push(`子表名称: ${cleanInlineText(c.displayName ?? '')}`);
      lines.push(`子表编码: ${sheetCode}`);
      appendOptionalField(lines, '关联表单', c.boschemaCode);
      appendOptionalField(lines, '子表显示列', c.displayFields);
      appendOptionalField(lines, '子表显示模式', c.gridViewMode);
      const rowHeight = String(c.rowHeight ?? '').trim();
      appendOptionalField(lines, '子表行高', rowHeight && rowHeight.toLowerCase() !== 'common' ? rowHeight : '');

      for (const child of readableChildren) {
        lines.push(`子表控件名称: ${cleanInlineText(child.displayName ?? '')}`);
        lines.push(`子表控件编码: ${stripH3yunSheetCodePrefix(child.code ?? '')}`);
        lines.push(`子表控件类型: ${cleanInlineText(child.controlKey ?? '')}`);
        appendMappingPropertyField(lines, child);
        appendControlDefinitionFields(lines, child);
        appendOptionalField(lines, '关联表单', child.boschemaCode);
        appendOptionalField(lines, '关联表单名称', child.boschemaName);
        appendOptionalField(lines, '数据过滤', child.associationFilter);
        appendOptionalField(lines, '回填映射', child.mappingText);
        appendOptionalField(lines, '映射字段', child.mappingField);
        lines.push(`隐藏规则: ${cleanInlineText(child.displayRule ?? '')}`);
        appendOptionSourceField(lines, child.controlKey, child.dataSource);
        appendOptionsField(lines, resolveH3yunOptionsValues(child.controlKey, child.defaultItems, child.dataSource));
      }
    }
    lines.push('');
  }

  const body = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  // 整份内容包进代码块，避免 Markdown 预览把单换行折叠成一整段
  return [MARKDOWN_FENCE, body, MARKDOWN_FENCE, ''].join('\n');
}
