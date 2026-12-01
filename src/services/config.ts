/**
 * 配置管理模块。
 *
 * 负责加载、清洗、持久化扩展配置（存储于 chrome.storage.local）。
 * resolvePageTypeConfig() 不依赖 DOM，只解析 URL，可被 background 与 popup 同时调用且结果一致。
 *
 * **注意**：本模块引用 chrome.storage，严格来说应在 src/ 下。
 * 当前保留在 lib/ 以匹配原始项目结构，后续重构时移至 src/shared/。
 */
import type { ExtensionConfig } from '../types/config.js';
import type { PlatformKey, PageType, PageTypeConfig, FileMapping } from '../types/platform.js';
import {
  PLATFORM_LABELS,
  PLATFORM_HOST_MAP,
  CLOUDPIVOT_FILE_MAPPINGS,
  STORAGE_KEYS,
} from '../lib/constants.js';
import { normalizePath } from '../lib/utils.js';

// ── 页面类型配置表 ────────────────────────────────────

interface PageTypeEntry {
  readonly platformKey: PlatformKey;
  readonly pageType: PageType;
  readonly pageLabel: string;
  readonly componentName: string;
  readonly fileMappings: readonly FileMapping[];
}

const PAGE_TYPE_CONFIG_TABLE: Record<string, PageTypeEntry> = {
  form: {
    platformKey: 'cloudpivot',
    pageType: 'form',
    pageLabel: '表单在线开发',
    componentName: 'editor',
    fileMappings: CLOUDPIVOT_FILE_MAPPINGS.map((m) => ({ ...m })),
  },
  list: {
    platformKey: 'cloudpivot',
    pageType: 'list',
    pageLabel: '列表在线开发',
    componentName: 'ListEditor',
    fileMappings: [
      { key: 'html', fileName: 'list-index.html' },
      { key: 'css', fileName: 'list-style.css' },
      { key: 'javascript', fileName: 'list-script.js' },
    ],
  },
  default: {
    platformKey: 'cloudpivot',
    pageType: 'default',
    pageLabel: '默认页面',
    componentName: 'editor',
    fileMappings: [
      { key: 'html', fileName: 'index.html' },
      { key: 'css', fileName: 'style.css' },
      { key: 'javascript', fileName: 'script.js' },
    ],
  },
  h3yunForm: {
    platformKey: 'h3yun',
    pageType: 'h3yunForm',
    pageLabel: '氚云表单设计',
    componentName: '',
    fileMappings: [],
  },
  h3yunList: {
    platformKey: 'h3yun',
    pageType: 'h3yunList',
    pageLabel: '氚云列表设计',
    componentName: '',
    fileMappings: [],
  },
  h3yunDefault: {
    platformKey: 'h3yun',
    pageType: 'h3yunDefault',
    pageLabel: '氚云页面',
    componentName: '',
    fileMappings: [],
  },
};

// ── 平台只读设置 ──────────────────────────────────────

export const CLOUDPIVOT_READONLY_SETTINGS: readonly string[] = [
  '前端抓取写入：按页面类型写入固定文件名（form-index.html / form-style.css / form-script.js 等）',
  '前端回写：将本地 HTML / CSS / JS 通过 data.codes 同步回在线编辑器',
  '业务规则抓取写入：通过 Monaco API 读取 Java 源码，按 model URI 或类名写入 .java 文件',
  '业务规则回写：同页多开业务规则时按同名 model 回写，单页仅支持一个业务规则编辑器',
  '平台互通：云枢 JS 只能通过业务规则传参协作，不按 Ajax 直连后端生成方案',
  '产物目录：design/ 与 sql/ 只创建文件夹，内容由 AI 或用户自行维护（DESIGN.md 已由 design/ 取代）',
  '目录规则：目标目录按表单记忆，改一个表单的目录只影响该表单；同一表单的多个标签页共用同一份绑定',
];

export const H3YUN_READONLY_SETTINGS: readonly string[] = [
  '一键抓取写入：读取控件信息、.js-code-editor 前端代码（表单设计为 JS，列表设计为 {表单ID}_ListViewController.js，Vue 列表为单文件组件）、.cs-code-editor 后端 C#，并按产物配置补齐协作文档',
  '控件来源：优先读取设计器接口 /v1/formdesign/load 的 designContent 控件树（选项值、默认值、关联表单、隐藏规则齐全），接口不可用时回退 DOM 扫描（仅名称 / 编码 / 类型）',
  '控件读取规则：只读取业务控件，一行多列 / 分组标题 / 描述说明 / 标签页不读取（子表内同样适用）',
  '选项值规则：只有下拉 / 单选 / 复选输出预设选项值，是否类固定输出 true、false，单行文本 / 多行文本等一律不输出；选项来源为关联表单数据（DataSource 非 Custom）时不输出选项值（真实选项无法静态获取），改为输出「选项来源: 关联表单数据」',
  '关联信息规则：关联表单输出编码与名称、数据过滤与回填映射；携带 IsMappingProperty 的控件标注「关联属性」及其来源字段',
  '平台互通：氚云前端代码与后端 C# 通过 Ajax 传参互通，前后端逻辑需要成对设计',
  '前端代码回写：将本地 {表单ID}.js（表单设计）或 {表单ID}_ListViewController.js（列表设计）通过 Monaco model API 回写到 .js-code-editor',
  '后端代码回写：将本地 C# 类名 .cs 通过 Monaco model API 回写到 .cs-code-editor',
  '产物目录：design/ 下生成 design-js.md（前端）与 design-cs.md（后端），可分别开关',
  '模型匹配：先按编辑器容器定位，容器失配时用 Monaco 语言 ID（javascript / csharp）匹配，最后回退内容正则；多 model 命中时按容器挂载、Monaco 版本号、创建顺序和长度评分',
];

export const READONLY_SETTINGS: readonly string[] = [
  ...CLOUDPIVOT_READONLY_SETTINGS,
  ...H3YUN_READONLY_SETTINGS,
];

// ── URL 解析（不依赖 chrome.*，纯逻辑） ────────────────

function safeUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch (_error) {
    return null;
  }
}

/** 根据域名识别平台 */
export function resolvePlatformKey(pageUrl: string): PlatformKey {
  const parsed = safeUrl(pageUrl);
  if (!parsed) return 'cloudpivot';
  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'h3yun.com' || hostname.endsWith('.h3yun.com')) return 'h3yun';
  if (hostname === 'ztna-dingtalk.com' || hostname.endsWith('.ztna-dingtalk.com')) return 'cloudpivot';
  return 'cloudpivot';
}

/** 判断 URL 是否属于已知平台 */
export function isRecognizedPlatformUrl(pageUrl: string): boolean {
  const parsed = safeUrl(pageUrl);
  if (!parsed) return false;
  const hostname = parsed.hostname.toLowerCase();
  return hostname === 'h3yun.com' || hostname.endsWith('.h3yun.com')
    || hostname === 'ztna-dingtalk.com' || hostname.endsWith('.ztna-dingtalk.com');
}

/** 根据 URL 解析页面类型配置 */
export function resolvePageTypeConfig(pageUrl: string): PageTypeConfig | null {
  const normalizedUrl = String(pageUrl || '').toLowerCase();
  const platformKey = resolvePlatformKey(pageUrl);

  if (platformKey === 'h3yun') {
    // 新版设计器路由为 /nx/designer/{form|list|view}/...（view 为列表设计），与旧版 *.html 入口并存识别
    if (normalizedUrl.includes('list-designer.html') || normalizedUrl.includes('list-design') || normalizedUrl.includes('/designer/list/') || normalizedUrl.includes('/designer/view/')) {
      return buildPageTypeConfig(PAGE_TYPE_CONFIG_TABLE.h3yunList!);
    }
    if (normalizedUrl.includes('form-designer.html') || normalizedUrl.includes('form-design') || normalizedUrl.includes('/designer/form/')) {
      return buildPageTypeConfig(PAGE_TYPE_CONFIG_TABLE.h3yunForm!);
    }
    return buildPageTypeConfig(PAGE_TYPE_CONFIG_TABLE.h3yunDefault!);
  }

  if (normalizedUrl.includes('list-designer.html') || normalizedUrl.includes('list-design')) {
    return buildPageTypeConfig(PAGE_TYPE_CONFIG_TABLE.list!);
  }
  if (normalizedUrl.includes('form-designer.html') || normalizedUrl.includes('form-design')) {
    return buildPageTypeConfig(PAGE_TYPE_CONFIG_TABLE.form!);
  }
  return buildPageTypeConfig(PAGE_TYPE_CONFIG_TABLE.default!);
}

function buildPageTypeConfig(entry: PageTypeEntry): PageTypeConfig {
  return {
    platformKey: entry.platformKey,
    pageType: entry.pageType,
    pageLabel: entry.pageLabel,
    fileMappings: [...entry.fileMappings],
    isRecognizedPlatformUrl: true,
  };
}

/** 根据页面类型推导所属平台 Key */
export function getPlatformKeyFromPageType(pageType: string): PlatformKey {
  const normalized = String(pageType || '').trim().toLowerCase();
  return normalized.startsWith('h3yun') ? 'h3yun' : 'cloudpivot';
}

/** 氚云设计模式判断 */
export function resolveH3yunDesignMode(pageTypeConfig: PageTypeConfig | null): 'form' | 'list' | 'unknown' {
  if (pageTypeConfig?.pageType === 'h3yunForm') return 'form';
  if (pageTypeConfig?.pageType === 'h3yunList') return 'list';
  return 'unknown';
}

// ── 配置读写（依赖 chrome.storage） ───────────────────

function normalizeFallbackDirectoryPaths(value: unknown): Partial<Record<PlatformKey, string>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { cloudpivot: '', h3yun: '' };
  }
  const obj = value as Record<string, unknown>;
  return {
    cloudpivot: normalizePath(obj.cloudpivot),
    h3yun: normalizePath(obj.h3yun),
  };
}

export async function loadConfig(): Promise<ExtensionConfig> {
  const stored = await chrome.storage.local.get({
    h3yunOneClickWriteback: true,
    fallbackDirectoryPaths: { cloudpivot: '', h3yun: '' },
  });
  return {
    h3yunOneClickWriteback: stored.h3yunOneClickWriteback !== false,
    fallbackDirectoryPaths: normalizeFallbackDirectoryPaths(stored.fallbackDirectoryPaths),
  };
}

export async function saveConfig(partial: Partial<ExtensionConfig>): Promise<ExtensionConfig> {
  const current = await loadConfig();
  const next: Record<string, unknown> = {};
  if ('h3yunOneClickWriteback' in partial) next.h3yunOneClickWriteback = partial.h3yunOneClickWriteback === true;
  if ('fallbackDirectoryPaths' in partial) next.fallbackDirectoryPaths = normalizeFallbackDirectoryPaths(partial.fallbackDirectoryPaths);

  // chrome.storage.set 接受扁平键值对象；merged 形状与 ExtensionConfig 一致
  const merged = { ...current, ...next };
  await chrome.storage.local.set(merged as unknown as Record<string, unknown>);
  return merged as ExtensionConfig;
}

export function getFallbackDirectoryPathByPlatform(
  config: ExtensionConfig,
  platformKey: PlatformKey,
): string {
  return normalizePath(config.fallbackDirectoryPaths[platformKey]);
}
