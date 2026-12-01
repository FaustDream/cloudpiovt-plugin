# 更新记录

> 按版本记录改动。开发期间的改动先写入「待发布」段，发布时整段并入对应版本。

## v2.2.10 修复

- [已移除] **目录归属校验整体移除**：选中的目录就是当前页面的目标目录，不再比对表单编码、不再弹「属于其他表单」确认、不再因归属拦截选定或写入。
- [已优化] **复制按钮改为「复制链接」**：原复制目录路径的按钮改为复制当前页面链接，卡片里原有的「复制链接」按钮已移除。
- [已修复] **点「更新当前路径」不再静默无反应**：目录选择器改为在点击当下立即打开，起始位置由选择器记忆决定，不再因先读取目录句柄而错过这次点击。
- [已修复] **绑定目录后不再误报「没有读取权限」**：失效的历史目录句柄不再让归属校验整体失败，归属暂时无法核对时如实说明且不阻断使用。
- [已优化] **拖放绑定回到弹窗内**：点文件夹按钮在弹窗里展开/收起拖放区，把文件夹拖入即绑定，不再打开独立窗口。

## v2.2.8 修复

- [已优化] **「更新当前路径」不再自动弹出目录窗口**：该按钮只走系统目录对话框，对话框未返回目录时保留当前目录并提示可用入口；需要拖放绑定时由用户点文件夹按钮主动打开窗口。

## v2.2.7 修复

- [已优化] **「更新当前路径」失败后自动转入目录窗口**：系统对话框没有返回目录时直接打开拖放窗口，把文件夹拖入即完成绑定，不需要重复点击；主动取消时关闭窗口即可。

## v2.2.6 修复

- [已修复] **Chrome（Windows）选完文件夹仍无法绑定目录**：新增「在窗口中绑定目录」，在独立窗口把文件夹拖入即可完成绑定，绕开系统对话框返回 AbortError 的问题；选择未返回句柄时日志如实说明并指向该入口，不再显示「已取消」。

- [已修复] **绑定目录后仍提示「尚无表单归属关联」**：绑定成功时改为提示归属已登记到扩展本地，该警告只保留给自检发现的无归属目录。

## v2.2.11 开发版

- [已修复] **氚云关联数据源控件不再输出占位选项值**：下拉框选项来源为关联表单数据（DataSource 非空且非 Custom，如 Association）时，设计器预设项只是占位残留（如「选项1、选项2、选项3」），真实选项运行时从关联表单取数无法静态获取；FromCode 不再输出这些假选项值，改为输出「选项来源: 关联表单数据」（关联表单编码照旧输出）；allControls 旧版回退路径同步读取 DataSource。（`h3yun-designer-metadata.ts`、`h3yun-code.ts`、`tests/h3yun-code.test.ts`）

- [已移除] **氚云 FromCode 不再输出「悬浮提示」行**：设计器数据中的 tip 类键名只有唯一校验占位文案（`NoRepeatTipMessage`「不允许重复录入信息。」），真实悬浮提示一直无法获取且会污染每条文本控件；按确认整体移除该行，副标题、占位提示、默认值、格式等其余定义内容不受影响。（`h3yun-designer-metadata.ts`、`h3yun-code.ts`）

- [已修复] **氚云列表设计路由 /nx/designer/view/ 识别**：实测点击「列表设计」标签后 URL 为 `/designer/view/{应用编码}/{表单编码}`，此前仅识别 `/designer/list/`——页面类型误归 h3yunDefault、设计模式判 unknown、前端文件名退化为 `h3yun-frontend.js`（不同表单互相覆盖）、FromCode 拿不到表单编码；页面类型与设计器 ID 提取正则补 view 并归入列表设计（h3yunList），列表前端文件名随设计模式恢复为 `{表单编码}_ListViewController.js`。（`config.ts`、`h3yun-code.ts`、`h3yun-designer-metadata.ts`、`tests/config-page-type.test.ts`）

- [已优化] **氚云 FromCode 输出选项来源**：下拉 / 单选 / 复选且设计器给出 DataSource 时输出「选项来源: 自定义选项 / 关联表单数据」，与关联数据源选项值隐藏联动。

- [已优化] **氚云 FromCode 补齐控件定义字段**（主子表一致，仅在非空时输出）：日期格式 DateTimeMode（并入「格式」行）、数字小数位（DecimalPlaces，-1 视为不限制）/ 最大值 / 最小值、流水号规则（SeqNoStructure 渲染，如「字段值(型号) + YYYY + 8位递增」）、占位提示（PlaceHolder）、计算规则（ComputationRule）、子表显示列 / 显示模式 / 行高（common 默认行高不输出）、人员 / 部门控件选人范围（UnitSelectionRange）与数据联动配置（DataLinkSchemaCode 及条件）。

- [已优化] **氚云 FromCode 显式标注关联属性与关联表单映射**：携带 IsMappingProperty 的控件（关联属性）在控件类型后标注「关联属性: 是（来源: 字段编码）」；关联表单（FormQuery/FormMultiQuery）输出关联表单名称（BOSchemaName）、数据过滤规则（AssociationFilter.Rule）、回填映射（MappingControls 渲染为「本地控件←关联字段」清单）与映射字段（MappingField）。

- [已更新] **设置页「使用说明」氚云规则文案同步**：选项来源与关联数据源规则、关联属性与映射信息规则、列表设计前端文件名（{表单ID}_ListViewController.js）。

- [已移除] **「问题排查」标签页**：全面检查、复制摘要、导出 JSON 等入口与实际能力不符且会覆盖有效诊断，整体移除；扩展版本、文件访问、浏览器三项环境信息并入「使用说明」底部。

- [已修复] **「更新当前路径」对话框定位到本页目录**：点击时用本页实际写入的目录（页面绑定或平台默认目录）作为起始位置，不再停在其他页面刚选过的文件夹。

- [已优化] **目录选择器记忆按表单分桶**：没有可用目录时按业务实例分别记忆上次选择的目录，不同表单互不影响。

- [已修复] **目录被移走或删除时提前提示**：绑定或自检时直接判为不可用并引导重新选择，不再等写入失败才暴露。

- [已修复] **选到其他页面正在使用的目录时红字留痕**：绑定成功后日志输出该目录已被另外几个页面使用，不拦截、不弹窗。

- [已优化] **使用说明目录规则文案更新**：改为按表单记忆、同一表单多标签页共用绑定，不再描述已退役的快照与默认值同步。

- [已修复] **氚云一键回写不再把失败报成完成**：前端与后端均回写失败时如实输出失败条数，不再显示「一键回写完成」。

- [已修复] **写入部分失败不再静默**：有文件未写入目标目录时，在结果行后追加未写入文件清单。

- [已修复] **目标目录被移动或删除时提示重新选择**：读写不再退化成「未找到文件，请先抓取」，改为提示目录已失效并引导重新选择。

- [已优化] **目录探测按原因区分**：未选择、未授权、已失效分别记录，不再统一写成「尚未选择目标目录」。

- [已优化] **预检提前拦截不可用目录**：未绑定、明确拒绝授权、目录已关联其他表单在操作开始前即提示，不再等抓取完成后才失败。

- [已优化] **已有 FromCode.md 读取失败不再中断抓取**：按空内容继续生成，本次抓到的代码照常写入。

- [已修复] **取消目录选择后报「User activation is required to request permissions」**：句柄授权只能在点击当下发起，取消选择器后不再补授权，改为提示从「历史目录」点击该目录完成授权。

- [已新增] **弹窗启动日志输出浏览器名称与主版本**：目录选择器等原生能力的差异可直接从日志区分。

- [已修复] **「更新当前路径」反复选目录都失败（氚云 / 云枢）**：目录选择器改为紧跟点击弹出、授权提示移到选择器之后，浏览器不再以「缺少用户手势」为由取消选择器；选择器打不开或选完未获写入授权时，日志输出真实原因，不再统一显示「目录选择已取消」。

- [已修复] **氚云副标题等定义内容读取不到**：属性键名改为「候选键名 + 关键字包含匹配 + 子对象递归」三级兜底，开关类布尔值不再被当作文案；仍读不到时弹窗日志输出控件属性键名样本，便于按实际键名对接。

- [已新增] **氚云 FromCode 输出控件定义内容**：控件名称 / 编码 / 类型之后增加副标题、悬浮提示、格式与「不允许重复: 是」校验信息，默认值同段输出，仅在设计器给出值时出现，主表与子表控件一致。

- [已修复] **一键抓取写入不再留下无后缀临时文件**：目录归属编码改存扩展本地存储，通过页面 scope 句柄身份比对，不再创建 `fromcode` 标记文件；旧版遗留标记在实际写入前迁移并删除。目标文件写入失败时撤销 writable 流，并清理由本次新建的未完成目标文件，覆盖云枢与氚云共用写入链路。（`directory-fromcode.ts`、`file-handle-db.ts`、`target-directory-access.ts`、`target-directory-write.ts`、`tests/target-directory-write.test.ts`）

- [已修复] **目标目录存在性探测不再直接 warn NotAllowedError**：`probeDirectoryExists` 仅将 `NotFoundError` 转换为目录不存在，其它异常（包括浏览器 / 平台上下文禁止访问的 `NotAllowedError`）继续抛出；popup 初始化和按钮执行统一捕获并只写入一次执行日志，避免探测层吞错、重复上报或产生未处理 Promise 异常。（`target-directory-check.ts`、`popup.ts`、`tests/target-directory-check.test.ts`）

- [已修复] **页面自检按页面缓存匹配执行**：仅在识别到云枢 / 氚云页面时自动自检；自检前必须命中当前页面自己的缓存路径与句柄。新页面没有对应缓存、缓存路径与当前句柄名称不一致时，立即提示重新选择路径并停止临时文件测试。抓取、回写等读写操作也增加同一页面绑定校验，不能再回退使用其它页面或平台默认目录。（`target-directory-session.ts`、`target-directory-state.ts`、`target-directory-check.ts`、`target-directory-access.ts`、`popup.ts`、`tests/directory-scope.test.ts`）

- [已修复] **路径验证机制**：弹窗打开时立即对当前有效目录执行一次真实验证——创建临时测试文件、写入、读取、校验内容并立即删除。验证成功输出绿色明确结论；目录不存在、没有写入/删除权限、临时文件创建/写入/读取/校验/删除失败分别输出可定位的错误阶段与处理建议。删除失败不再被视为成功，避免留下测试文件却误报路径可用。（`target-directory-check.ts`、`popup.ts`、`tests/target-directory-check.test.ts`）

- [已修复] **路径自检将有效目录误报为没有读写授权**：自检不再仅依据可能滞后的 `queryPermission` 或路径缓存判断；先探测目录存在性，再创建、读取并删除临时文件验证真实读写能力。实际读写成功时，即使缓存状态为 `prompt` / `denied` 也判定为通过；只有真实权限拒绝、目录消失或其他实际读写异常才分别提示重新授权、重新选择或保留底层异常信息。（`target-directory-check.ts`、`popup.ts`、`tests/target-directory-check.test.ts`）

## v2.1.5 修复（基于 v2.0.6，2026-09-22 发布：tag `cloudpiovt-plugin-v2.1.5`）

- [已修复] **范围下拉向左越出触发按钮、左侧勾选框被裁**：面板原为 `right: 0` + 固定 236px，而按钮组只占两列网格中的一列（约 190px），因此面板左边缘比按钮左边缘还靠左约 20px；弹窗更窄时会被窗口左边界裁掉左侧内容（勾选框只露出一段弧）。现改为**与触发按钮左对齐**（`left: 0`，触发按钮是按钮组首个子元素），并给宽度加视口上限 `min(236px, calc(100vw - var(--spacing-lg) * 2))`，面板始终完整落在弹窗内；同时显式 `overflow-x: hidden`，杜绝横向溢出导致的裁切。实测（无头 Chrome + `getBoundingClientRect`）：面板 left = 按钮 left = 16px，勾选框 left = 34px / 宽 16px 完整可见，7 项时无需滚动。（`popup.css`）

- [已修复] **范围下拉：滚动条压住内容 / 选中态不可辨**：① 滚动条改为自定义并预留空间——`scrollbar-gutter: stable` + 面板内边距 + `::-webkit-scrollbar` 窄轨道、滑块用 3px 透明边框内缩、圆角，滑块不再压住行高亮，也不会伸出面板圆角；`max-height` 由 `min(300px, 46vh)` 放宽到 `min(360px, 64vh)`，默认 7 项清单基本不再出现滚动条。② 选中态不再靠「额外装饰的方框」表达：**直接样式化原生 checkbox**（`appearance: none` + 未选白底深灰描边、选中主色实心 + 白色对勾 data URI），方框即真实控件本身，任何环境下都能看到勾选标记；选中行同时加主色左条 + 主色底 + 主色加粗文字，与 hover（中灰底）一眼区分；未选项文字用主色文本最深一级、描边用 tertiary 灰，对比足够。（`popup.css`、`popup.ts`）

- [已改进] **范围下拉的选项名去掉末尾括号说明（显示不全的问题）**：列表只显示主体名称（`FromCode.md（字段/控件编码）` → `FromCode.md`、`design/design-js.md（前端设计）` → `design/design-js.md`），完整名称保留在鼠标悬浮提示（`title`）中；剥离规则由纯函数 `toScopeDisplayLabel` 统一处理——只剥离**末尾**括号、中英文括号都支持、括号内容剥空时保留原名；按钮 title 里的已选摘要也同步改用短名，避免长标题。（`artifact-scope.ts`、`popup.ts`、`tests/artifact-scope.test.ts`）

- [已修复] **范围下拉「选中态看不出、重开弹窗勾选丢失」**：① 勾选原先依赖原生 checkbox 外观，部分环境下几乎看不出选中——改为自绘方框（未选 = 空心描边；选中 = 主色实心 + 白色对勾，内联 SVG），并把选中行整行铺主色底、文字改主色加粗，选中 / 未选中一眼可辨；原生 checkbox 只保留语义与键盘可达性（`:focus-within` 显示聚焦环，点击整行仍可切换）。② 勾选改为**持久化**：新增存储键 `artifactScopeOverrides`（`chrome.storage.local`，按平台分组保存每个产物 id 的显式布尔值），弹窗打开时按上次选择还原（含「取消勾选」，不再被设置页默认值覆盖），抓取后不再清空，可一直沿用到下次修改；「恢复为设置页配置」删除该记录。顺带修掉**跨平台同名产物互相影响**：此前覆盖表是扁平的 `产物 id → 布尔`，氚云「前端 JavaScript」与云枢「JavaScript」同为 `js`，改一边会连带另一边，现按平台分组隔离。新增 `artifact-scope-store.ts` 与 `normalizeScopeOverrides`（存储输入校验），8 项新单测覆盖保存 / 还原 / 校验与跨平台隔离。（`artifact-scope.ts`、`artifact-scope-store.ts`（新增）、`constants.ts`、`popup.ts`、`popup.css`、`tests/artifact-scope.test.ts`）

- [已改进] **范围下拉简化为逐文件独立勾选 + 选项动态读取设置页清单**：下拉不再有「全部 / 仅控件信息 / 仅前端 / 仅后端」聚合项与任何说明文字（顶部提示、分组标题「抓取文件 / 生成文件」、行内明细、「已存在」标记、底部「已选：…」摘要全部移除），只按设置页产物清单逐行展示每个文件（勾选 = 本次抓取并写入该文件，取消 = 本次跳过），长名称用 `title` 悬浮补全；选项由新增的 `buildScopeOptions(artifacts, entryArtifactIds)` 从设置页产物配置**动态读取**，设置页新增 / 改名 / 删除的文件（含用户新建产物）自动同步到下拉，无需改范围逻辑；同时去掉打开下拉时的目录探测（原先逐项探测文件是否存在以打「已存在」标记），打开更快、未绑定目录时不再刷提示。范围仍为当次覆盖（不写存储），「恢复为设置页配置」只在存在当次覆盖时出现；按钮徽标改为「全部 / 未选择 / n项」，按钮 title 列出本次启用的文件（最多 3 个，超出以「等」收尾）。（`artifact-scope.ts`、`popup.ts`、`popup.css`、`tests/artifact-scope.test.ts`）

- [已修复] **范围下拉已更新但主按钮文字被挤压换行**：多片段徽标从长文本改为紧凑计数（如「3项」），完整范围保留在 title 与面板摘要；「一键抓取写入」补不换行策略，避免截图中出现「一键」/「抓取」/「写入」垂直分裂。

- [已修正] **更新范围持久化语义**：设置页开关保持唯一持久配置入口；popup 下拉选择仅当次生效，不写 `chrome.storage`，抓取后自动回到设置页配置，可提前点击「恢复为设置页配置」。

- [已改进] **生成与抓取合并为同一组范围选项**：范围下拉不再区分「抓取类」与「生成类」，按 `artifact.kind` 分两组同列一处——「抓取文件（内容来自页面）」+「生成文件（模板 / 协作文档）」，逐项勾选即同时控制该文件的抓取与生成（勾选 = 抓取并写入，取消 = 本次跳过）；「自定义（逐项）」展开入口取消，逐项列表常驻并默认展示，`全部 / 仅控件信息 / 仅前端 / 仅后端` 仍作为联动快捷方式。至此弹窗侧只有一套开关来源（产物 `enabled`），`buildMissingArtifactFiles`（生成类）与 `isArtifactOn`（抓取类）读同一份配置；「选择不生成文件」的旧弹层（齿轮 + 全屏 overlay + 一次性覆盖 + 记住此选择）已彻底移除，指向旧齿轮的提示文案同步改为「更新范围下拉 / 设置页」。默认行为与存储结构不变（抓取类默认开、生成类默认关，因此默认徽标为「控件+前端+后端」，点「全部」可一键含协作文档）。（`popup.ts`、`popup.css`）

- [已改进] **「一键抓取写入」改为「主按钮 + 范围下拉多选」**：齿轮入口与全屏产物弹层退役，改为紧贴主按钮的**范围按钮（显示当前范围）+ 绝对定位下拉面板**（236px 宽、最高 300px 内部滚动，不参与布局，不压缩弹窗空间）。下拉提供「全部 / 仅控件信息 / 仅前端 / 仅后端（氚云）/ 自定义（逐项）」：**全部与片段是联动**（勾全部 → 片段全勾；取消任一片段 → 全部自动取消；片段全勾但模板类未勾则不算全部），**自定义与预设互斥**（展开逐项勾选，组合恰好等于某预设时自动回显），冲突不做人工取舍、一律由「启用的产物」反解，因此不会出现「全部 + 仅控件」这类矛盾组合。范围采用**当次覆盖**（下拉只写内存 `pendingArtifactOverrides`，抓取后消费并清空，不落盘），设置页仍是唯一持久化入口；下拉提供「恢复为设置页配置」；云枢「前端抓取」的范围不含业务规则 Java（由独立入口负责）。已选状态三处展示：范围按钮徽标（全部 / 控件 / 前端 / 后端 / 控件+前端 / 自定义 n/N / 未选择）、按钮 title 完整摘要、面板底部「已选：…（n/N 项）」；范围为空时主按钮禁用并提示。（`artifact-scope.ts`（新增）、`popup.html`、`popup.css`、`popup.ts`、`tests/artifact-scope.test.ts`（新增））

- [已改进] **氚云控件读取规则统一（选项值 + 忽略类型）+ 控件参考补全**：以设计器全量控件清单（`D://WorkCode//h3yunExpert//测试//FromCode.md`，31 种类型）为准重新定义读取规则——① 选项值只对下拉 / 单选 / 复选输出，是否类固定输出 `true`、`false`，单行文本 / 多行文本等其余控件一律不输出（此前设计器给文本类控件挂的占位选项「选项1、选项2、选项3」会被原样写进 FromCode）；② 一行多列（102）、分组标题（101）、描述说明（FormDescription）、标签页（FormTab）不读取，FromCode 中不再出现，子表内同样适用；③ 子表内子控件全部被忽略时不再输出空的子表段。规则集中在 `control-metadata.ts`（读取策略 + 选项值策略），注入端（allControls 与 DOM 兜底两条路径）按镜像清单过滤，生成端按策略输出；设置页「控件参考」补全为全量 31 类并新增「读取」列（读取 / 不读取），内置规则区补充两条读取与选项值规则。
- [已改进] **按钮配色按功能语义统一（popup / options 共用一套语义色）**：原先颜色由「用途类名」各自声明，导致同类功能两页不同色——例如「次要操作」在 options 是灰底 `.ghost-btn-sm`、在 popup 是白底描边 `.secondary-btn`；「破坏性操作」删除产物是灰底红字、清空历史是透明灰字（hover 才红）、恢复默认出厂则是普通灰色看不出破坏性；「前往下载页面」是灰按钮而「设置 / 复制日志」是主色文字链接。
  **修复**：新增共用样式层 `src/pages/buttons.css`，按「**色相 = 功能类型，填充强度 = 动作层级**」定义 8 个语义类——`.btn-primary`（提交/执行·主入口：保存、确认、抓取、全面检查、检查更新、下载）、`.btn-primary-outline`（同级次要：回写、绑定默认目录、新建产物）、`.btn-neutral`（取消/关闭/中性：取消、撤销、展开折叠、更多 ▾）、`.btn-tool`（图标/芯片工具：刷新路径、复制路径、页面来源）、`.btn-menu-item`（下拉菜单项）、`.btn-danger`（删除/清空/重置：删除产物、清空历史、恢复默认、破坏性确认；列表行内小图标用 `.is-quiet` 保持低干扰）、`.btn-success`（完成反馈：保存 ✓、恢复默认 ✓）、`.btn-link`（文字链接动作：导出、复制日志、设置、前往下载页面）。各页 CSS 只保留几何尺寸（高度/内边距/圆角/字号/动画），不再声明按钮颜色；HTML 与渲染模板补齐语义类，确认弹窗按操作性质切换主色/危险色（删除、恢复默认、丢弃改动 = 危险）。`.btn-anchor` 取代原 options 里名不副实的 `.btn-link`（纯几何，供 `<a>` 复用按钮视觉）。（`buttons.css`（新增）、`options.css`、`popup.css`、`options.html`、`popup.html`、`options.ts`、`popup.ts`、`scripts/build.mjs`）

- [已改进] **设置页 / 问题排查页 UI 优化（6 项，方案见 `docs/ui-optimization-plan.md`）**：①**内容列限宽 840px 居中**（顶栏背景仍通栏、内部行与内容列左右对齐），可自定义产物改**两列网格**（展开态跨列，编辑区不被压窄），使用说明表格改 `table-layout: fixed`（24/24/52）—— 解决 1080px+ 下短内容摊满整屏、产物行「开关到编辑」跨近千 px、表格列间大段空白；②**分组层级**改为独立卡片：平台组灰底卡片 + 3px 主色条 + 14px/600/主色，小区标题 12px/500/tertiary，删除 `<hr class="section-divider">`；③**「保存」与内容脱节**：引入脏状态检测（无改动时降为次要观感 `is-clean`、有改动恢复主色并在「文件助手」导航项显示小圆点、切换分区前确认、`beforeunload` 兜底、保存成功复用 `.is-saved` 显示 ✓），并按分区收敛「保存 / 恢复默认 / 撤销」只在该分区显示；默认目录改为**绑定即持久化路径**，「保存」只服务文件助手；④**抓取产物固定 4 列等宽网格**（断点 3/2/1 列）+ 标签省略 + 补 `title` 全文；⑤问题排查「全面检查」升主按钮，复制/导出四项收进「更多 ▾」下拉；⑥使用说明分段控件由「各占半屏」改为内容宽度自适应，并抽出公共 `.segmented` 组件（顶栏导航与使用说明共用，消除重复样式）。另按「目录选择交互定位」契约：历史目录句柄失效时**不再自动弹选择器**，只提示并引导点击「更新当前路径」。（`options.html`、`options.css`、`options.ts`、`popup.ts`）

- [已改进] **「已填路径但未绑定」状态在设置页可见 + 选择器按平台记住目录**：此前设置页默认目录改为只读后，遗留的手填路径在界面上完全不可见，只在弹窗报错里出现（「{平台}默认目录「D:\…」未绑定访问句柄」），用户看不到也无从处置。现该行下方直接以警示条显示该路径与绑定指引（含「可在系统对话框中直接粘贴该路径」），绑定成功后自动隐藏；同时在 `showDirectoryPicker` 上按「用途 + 平台」传 `id`（`page-dir-<平台>` / `default-dir-<平台>`），让浏览器按平台记住上次选定的目录——即使句柄丢失，选择器也会打开在本平台上次选定的目录，而不是系统默认位置或另一个平台的目录。（`options.html`、`options.css`、`options.ts`、`target-directory-access.ts`）

- [已改进] **设置页导航改为顶部导航栏 + 分区切换**：移除左侧固定侧边栏（hover 展开那套），导航整体移到 sticky 顶栏左侧，与右侧「保存 / 恢复默认 / 撤销 / 展开折叠」同排；主内容区与顶栏行取消 `max-width: 960px` 居中限制，页面容器宽度 100%。原先所有分区堆叠在一页、靠滚动高亮导航，现改为**每个导航项只展示自己对应的分区**（其余 `hidden`），切换时同步激活态、展开目标分区并回到页首，当前分区记录在 `optionsActiveSection` 下次打开恢复。样式沿用既有 Token（激活态为分段控件式主色底），未改动分区卡片、按钮与表单观感。（`options.html`、`options.css`、`options.ts`）

- [已修复] **页面未绑定目录时，选择器打开的是系统默认位置而不是设置里绑定的默认目录**（本次核心）：
  **问题现象**：设置页「默认目录」看着已经配置（填了路径），页面未绑定目录时点「更新当前路径」，选择器却打开在系统默认位置（`文档`），而不是配置的默认目录。
  **根因**：File System Access 只能通过**句柄**访问目录——设置页的「默认目录」输入框此前是可自由输入的文本框，用户直接填写路径文本时只写入了路径字符串（`fallbackDirectoryPaths`），**从未绑定句柄**（IndexedDB `target-directory-default:<platform>` 为空）。于是弹窗解析不到平台默认句柄：修复前会继承浏览器「上一次选择的目录」（所以表现为打开在另一个平台的目录），修复后落到中性位置（表现为打开在系统默认位置）。设置页也因此长期处于「显示有默认目录、实际不可用」的假配置状态。
  **修复**：① 设置页默认目录改为**只能通过「浏览」绑定句柄**——输入框只读、仅回显已绑定目录名，区块说明与提示文案写明「浏览器只对绑定过的目录授权读写」；② 保存时路径字符串**由已绑定句柄派生**（未绑定即写空），不再读取输入框，从根上消除「有路径、无句柄」的假配置；③ 选择器初始位置在使用句柄前先确认可用：权限未授权时在用户手势内补一次授权再作为 `startIn`，避免未授权句柄被浏览器拒绝而静默落到系统默认位置（设置页「浏览」与 popup「更新当前路径」共用该逻辑）；④ 弹窗在该状态下给出可操作提示——「{平台}默认目录「X」未绑定访问句柄，无法定位该目录 → 请在设置页「默认目录」点「浏览」重新绑定」，弹窗打开时也会提示，不再静默打开到系统默认位置。（`options.html`、`options.ts`、`options.css`、`target-directory-access.ts`、`popup.ts`）

- [已修复] **目录选择器默认停在另一个平台的默认目录**（本次「默认选择目录指向错误工作目录」核心）：
  **问题现象**：在氚云页点「更新当前路径」、或在设置页「默认目录」给氚云点「浏览」时，选择器打开在**云枢配置的默认目录**（云枢侧对称同样存在），用户很容易把云枢的工作目录绑成氚云的默认目录，之后氚云抓取全写进云枢目录，氚云自己的工作目录一直是空的（初始化状态）。
  **根因**：两处选择器都没有给出可用的初始位置——`showDirectoryPicker` 在不传 `startIn` 时由浏览器复用「上一次选择过的目录」，也就是刚配置过的另一个平台的默认目录；设置页「浏览」还额外用了 `mode:'read'`（默认目录会被用于写入，只读授权后续回写会失败）。
  **修复**：① `showDirPicker` 改为**始终显式传 `startIn`**：本平台自己的默认目录句柄 / 当前页面绑定句柄，两者都没有时用中性标准目录 `documents`，绝不继承其他平台或其他页面遗留的位置；标准目录不可用时才退化为不带 `startIn` 重试。② 新增 `selectPlatformDefaultDirectory()`，设置页「浏览」改为调用它（`readwrite` 授权 + 本平台 `startIn`）。③ 自检新增「平台默认目录冲突」判定：当本平台默认目录与另一个平台的默认目录是同一个目录（`isSameEntry`）时红字告警，并在设置页指引分别配置。（`target-directory-access.ts`、`target-directory-check.ts`、`options.ts`）

- [已新增] **「更新当前路径」先做一次路径自检（红字 / 绿字反馈）**：
  **问题现象**：页面显示的当前目录可能是按页面 URL 字段匹配出的 scope、或按平台字段回退出的默认目录，用户无法确定它是否还指向真实目录，也不敢确定选择器会打开到哪里。
  **修复**：新增 `target-directory-check.ts`，点击「更新当前路径」时先探测一次并给出可判定结论（**结论只用于信息反馈与失效绑定清理，不阻断操作**）——目录存在且可读写 → **绿字**说明当前目录可用；目录已被移动 / 删除 → **红字**提示并**清理该目录的失效绑定**（页面绑定或平台默认句柄）；权限失效 → 先在手势内补一次授权并刷新显示；无论哪种结论，**点击后一律弹出目录选择器**（见下条）。popup 打开时也做一次只报告不清理的自检，避免把一个已消失的目录当作有效目录展示。状态区改为按级别着色（错误红字、成功绿字、警告橙字），建议文案紧随其后。
- [已修复] **「更新当前路径」不再被自检结论阻断**：此前自检通过（含「已重新授权」）时只输出绿字并提示「再次点击」，用户点了按钮却没有选择框，云枢/氚云两端表现还依赖点击次数。现改为**用户点击即弹出目录选择器**，自检只作为信息反馈（绿字说明当前目录可用 / 红字说明已失效并清理绑定 / 无授权先补授权），并移除 `forcePickerOnRefresh` 双次点击状态；重新授权流程仍先在手势内完成授权、再进入选择器，保证授权与选择都不被跳过。（`popup.ts`）
  **探测方式**：目录句柄在目录被删除 / 移动后不会自动失效，用 `entries()/keys()` 枚举一次，捕获 `NotFoundError` 判定「已不存在」；其他错误（瞬时 IO、外置盘离线）不判定为删除，避免误清用户绑定。（`target-directory-check.ts`、`target-directory-state.ts`、`target-directory-session.ts`、`popup.ts`、`popup.css`）

- [已改进] **日志精简：只保留错误与关键信息**：移除「正在…」进度行（抓取 / 回写 / 弹选择器，按钮 busy 态已是可见反馈）、「云枢标签已打开」、氚云抓取前的「准备写入 N 项：…」与「未写入项：…」（跳过项合并进结果行 `；跳过：…`）；回写成功的调试日志只在失败时输出；预检 blocker 不再把内部 `checkId`（如 `directory.selected`）甩给用户，改为「尚未选择目标目录」这类可读文案；`Popup initializing` / `Popup ready` / Service Worker 启动 / 旧槽清理等生命周期日志降为 `debug`（不再进入导出日志）。同时统一页面生效 `pageType` 来源（展示、选择器、预检、读写同一解析入口），避免各链路各自回退到不同平台目录。（`popup.ts`、`background.ts`、`target-directory-state.ts`）

- [已修复] **页面显示目录与目录选择器初始位置不一致**：展示、选择器 `startIn`、文件读写和权限检查原先存在各自的回退链；浏览器重启后页面句柄权限处于 `prompt` 时，选择器会放弃当前句柄并复用其他页面最近位置。现统一由「当前页面 scope 句柄 → 当前平台默认句柄」解析有效目录，即使句柄尚未重新授权也继续用于选择器定位；句柄失效时才无 `startIn` 重试。
- [已修复] **云枢与氚云目录混用**：页面目录回退改为按平台读取独立默认句柄，文件读写与页面显示共用该结果；最近目录历史也按平台 + 目录去重，同名目录不会被另一个系统覆盖。
- [已修复] **页面目录状态缓存过期**：popup 刷新显示前强制从当前有效句柄重新解析名称，不再优先使用 popup 内可能过期的路径缓存；预检也只认可实际可解析的句柄，避免“显示有目录但实际写入无句柄”。

- [已修复] **FromCode.md 在 Markdown 预览中所有行糊成一整段、没有换行**：生成端用 `lines.join('\n')` 输出单换行，而 CommonMark 规范会把段落内的单个换行渲染为空格，只有空行才分段，因此预览时「页面地址/平台/应用编码/…」和每个控件的若干行都被折叠成一段。**修复**：整份内容用代码块围栏（` ``` `）包裹，预览所见即所得；云枢与氚云两处生成函数都改。**为什么不用「行尾加两个空格」**：云枢的 FromCode.md 会被反向解析（读回上一次文件、回收人工填写的关联表单编码），段名用 `line === '主表控件'` 精确匹配，尾随空格会被任何 trim 工具无声删除并导致静默丢数据；围栏行不被任何解析分支命中，对反向解析零破坏，且无需数据迁移。（`readme-parser.ts`、`h3yun-code.ts`、`constants.ts`）

- [已修复] **写入子目录会静默写错文件**：`writeFilesViaHandle` 只调 `handle.getFileHandle(fileName)`，而 `normalizeFileName` 会把路径里的 `/`、`\` 替换成 `_`——传 `sql/order.sql` 不报错，实际写成根目录下的 `sql_order.sql`，日志也无异常。**修复**：新增相对路径解析（`parseRelativePath` / `normalizeArtifactPath`，禁止 `..` 逃逸与绝对路径），写入层按目录段逐级 `getDirectoryHandle`，读取与存在性检查同步支持子目录；路径只含目录段时表示「只建文件夹」。`WriteFilesResult` 增加 `directories` 计数。（`utils.ts`、`target-directory-access.ts`）

- [已修复] **齿轮弹层勾选会隐式改写持久配置**：`mergeGeneratedFiles` 把弹层勾选直接 `saveConfig` 写回，用户以为只影响本次抓取，实际永久改了设置。**修复**：改为「单一真源 + 两层入口」——设置页是持久默认值，齿轮弹层只写入本次覆盖（`pendingArtifactOverrides`），新增「记住此选择」复选框，勾了才写回设置。（`popup.ts`、`popup.html`）

- [已修复] **齿轮弹层与设置页项数不一致**：弹层只认 README / AGENTS / DESIGN 三项，设置页有 8 项。**修复**：弹层改为按平台渲染全部产物，分「抓取产物 / 可自定义产物」两区，并显示「已存在，将跳过」状态，避免用户以为勾了没生效。（`popup.ts`、`popup.html`、`popup.css`）

- [已修复] **`options-layout.css` 未被打包进 dist**：`options.html` 引用了该文件，但构建脚本只拷贝了 `popup.css` 与 `options.css`，设置页布局样式一直缺失。**修复**：加入构建拷贝清单。（`scripts/build.mjs`）

- [已新增] **产物配置系统**：产物配置从 8 个硬编码布尔字段改为可编辑的产物清单。抓取类产物只保留开关；静态模板类产物可编辑名称、路径、文件名、开关与默认内容，支持任意层级子目录，覆盖策略统一为「补建缺失」。`normalizeGeneratedFiles` 的逐字段枚举改为按默认定义遍历，后续新增产物只需改一处默认定义。（新增 `types/artifacts.ts`、`lib/platform/artifacts.ts`、`services/artifacts.ts`、`services/artifact-files.ts`；删除 `services/workspace-documents.ts`）

- [已变更] **`DESIGN.md` 由 `design/` 目录取代**：根目录不再生成 `DESIGN.md`。云枢的 `design/` 只创建文件夹（`{类名}-design.md` 由 AI 开发时自建）；氚云的 `design/` 生成 `design-js.md`（前端）与 `design-cs.md`（后端）两份文档，可分别开关。新增 `sql/` 目录（云枢，只建文件夹，用于业务集成 SQL）。旧配置自动迁移，详见 `README.md`。

- [已修复] **popup 产物弹层被裁切、每行信息过多**：弹层卡片固定 `width: 320px` 且左右各 32px 内边距（内容区仅 256px），标签被迫折成两行；9 条产物叠加后卡片高度超出 popup 可视高度，底部被裁掉。**修复**：卡片改为贴合 popup 宽度（`width: 100%` / `max-width: 380px`）、内边距收到 16/18px、`max-height: calc(100vh - 24px)`；每行改为单行——只放「勾选框 + 名称」，名称超长省略，路径信息收进 `title` 提示，「已存在」改为右侧小标签，不再另起一行。**同时把「抓取产物」整组从弹层移除**：这类产物内容完全来自页面、路径与开关固定，列在弹层里只占高度，统一到设置页配置。弹层内不再保留任何标题与说明文案（标题「本次生成的可自定义产物」、副标题「仅本次写入生效」、底部说明行全部移除），只留产物列表 + 「记住此选择」+ 确认按钮。（`popup.ts`、`popup.html`、`popup.css`）

- [已改进] **设置页「可自定义产物」改为折叠式编辑**：原先每条产物都把名称、路径、文件名、默认内容全部平铺，产物一多页面被撑得极长，且默认内容文本框只有 5 行、写模板很吃力。**修复**：改为「摘要行 + 折叠编辑区」的手风琴结构——摘要行显示开关、名称与解析后的最终路径，点击展开编辑，同时只展开一个（新增产物时自动展开）；默认内容文本框加高到 `min-height: 220px` 并可拖拽缩放。抓取产物区同时改为自适应多列网格，不再逐个占一整行。（`options.ts`、`options.html`、`options.css`）

- [已修复] **未选目标目录时点齿轮会刷一条吓人的报错**：`probeExistingArtifactPaths`（产物存在性探测，用于弹层显示「已存在」标签）把 `DirectoryError` 一律按 `logger.warn` 记录，于是未选目录时控制台出现 `Probe artifact existence failed {"error":"DirectoryError: 请先选择目标目录。"}`。**根因**：齿轮入口没有任何预检（抓取入口有 `directory.selected` blocker，齿轮没有），所以「还没选目录」这个正常操作顺序会直接走到探测里。**修复**：新增 `isDirectoryUnavailableError()` 识别 `DIRECTORY_NOT_SELECTED` / `DIRECTORY_PERMISSION_DENIED` 两种正常前置状态，改记 `logger.info('尚未选择目标目录，本次跳过产物存在性检查')`，不再输出异常对象；其余真实失败仍按 warn 记录。（`popup.ts`）

## v2.0.6 修复（已发布）

- [已修复] **「最近一次目录」多页面互相覆盖，导致每次都要重新选择目录**（本次路径冲突修复核心）：

  **问题现象**
  - 目录路径互相串用：页面 A 绑定「目录A」后，在页面 B 选了「目录B」，页面 A 的显示/写入随之变乱，用户每次操作都要重新选择本地路径；
  - 新页面打开目录选择器，位置总是停在别的页面最后选的目录，需要手动重新导航；
  - 从历史列表恢复目录，经常提示失败或"恢复了但实际没覆盖成功"，反复选择多次。

  **根因**
  1. `saveHandleSelection` 每次任意页面选择目录，都无条件覆盖共享槽：pageType 全局句柄（IDB `target-directory:<pageType>`）与平台 LAST_DIRECTORY（`targetDirectoryLastSelection`）——「后选覆盖先选」，多页面互相污染；
  2. 展示链 `getStoredDirectoryPath` 会把回退到的目录名（label）自动写进页面 scope 路径快照，产生「假快照」，显示与写入句柄不同源；
  3. 新页面 startIn 解析第二级读取被污染的 pageType 全局句柄，选择器打开到错误目录；
  4. 历史恢复走 `saveHandleSelection` 写全局槽，并依赖被污染的全局句柄兜底，导致恢复经常落空。

  **修复方案（退役共享槽，目录记忆仅保留页面 scope）**
  ① 目录记忆粒度 = 页面业务实例（scope），选择/历史恢复只绑定当前页面，页面间互不影响；
  ② 新页面（无绑定）强制手动选择，展示「未选择目录」+ 引导，未选择即写入时报错「请先选择目录」；
  ③ 展示与读写统一以 scope 句柄为权威（`getStoredDirectoryPath` 直接返回 scope 句柄目录名），杜绝「显示 A、写入 B」；
  ④ `resolveDirectoryPickerStartIn` 仅认「当前页面 scope → 平台默认目录」，不再读取任何全局槽；
  ⑤ 历史恢复只用历史条目自带 scope 句柄精确定位（校验 `handle.name === path`），不再回退 pageType 全局句柄；
  ⑥ 新增 `cleanupLegacyDirectoryData()`，扩展启动时幂等清理旧共享槽数据（pageType 全局句柄 / LAST_DIRECTORY / pageType 全局路径 / 假 scope 路径快照）；保留页面级 scope 句柄与历史列表；
  ⑦ 删除 `last-directory.ts`（平台「上次选择」整体退役），删除无调用死代码（`copyTargetDirectoryHandleToScope`、`getTargetDirectoryLabel`、pageType 全局句柄存取、`getTargetDirectoryPathByScope`、`hasTargetDirectoryScopeSnapshot`）。

  **验证**：`tsc --noEmit` + `npm run build` 通过；新增 `tests/directory-scope.test.ts`（vitest，13 用例）覆盖 scope 业务实例隔离、历史清洗/去重、平台归属推断，全部通过。

  **涉及文件**：`target-directory-state.ts`、`target-directory-access.ts`、`popup.ts`、`config.ts`、`file-handle-db.ts`、`background.ts`、`target-directory-session.ts`、`tests/directory-scope.test.ts`；删除 `last-directory.ts`。

  **残余边界**：目录被移动/删除后句柄失效，该条历史需重新选择（File System Access API 固有限制）；多标签页打开同一业务实例 = 同一 scope，共享同一目录绑定（设计特性）。

- [已修复] **首次选择目录回写失败**：`showDirectoryPicker` 未传 `{mode:'readwrite'}` 导致句柄只读、首次授权失败需第二次才成功。已改为选择时请求读写权限并确认授权后再保存；「更新当前路径」在权限失效时先一键授权恢复（浏览器自带授权窗），成功即恢复路径不再重选。（`target-directory-access.ts`、`popup.ts`）
- [已修复] **历史目录未按平台区分**：历史平台归属仅依赖 pageType，旧数据/未识别页面存为 default 一律归云枢，氚云目录在氚云页看不到。已新增 `resolveRecentEntryPlatform`：pageType 明确则按 pageType，否则用目录名与设置中默认目录路径末级名对比推断平台；历史下拉按推断平台过滤并显示「云枢/氚云」徽标，清空历史同步按推断平台过滤。（`recent-target-directories.ts`、`popup.ts`、`popup.css`）
- [已修复] **重开后当前目录不是最后选择的**：① 历史目录恢复成功后未持久化（lastSelection + 页面 scope 快照），popup 重开回退到旧目录；② `saveHandleSelection` 未同步当前页面 scope 快照，重开第 1 步命中旧快照；③ lastSelection 为单条全局记录，云枢/氚云互相覆盖。已改为恢复/选择目录后统一持久化（`persistRecoveredDirectory`），lastSelection 按平台分条存储（兼容旧单条迁移）。（`last-directory.ts`、`target-directory-state.ts`、`popup.ts`）
- [已修复] **「更新当前路径」目录选择器打开错误路径**：`showDirectoryPicker` 未传 `startIn`，选择器打开位置由 Chrome 复用上一次（可能是其他环境）选择的位置，导致云枢/氚云切换后打开到另一环境的历史目录。已改为先通过 `resolveTargetDirectoryHandle` 解析当前环境已绑定目录句柄，权限有效时作为 `startIn` 传入 `showDirectoryPicker`，使选择器默认打开当前环境的当前路径；句柄因权限失效等原因抛错时回退为不带 `startIn` 重试。（`target-directory-access.ts`）
- [已修复] **路径未按页面隔离，显示与写入路径不一致**：路径显示 `getStoredDirectoryPath` 已按页面 scope 优先，但写入/读取/权限校验共用的 `resolveTargetDirectoryHandle` 仍以页类型全局句柄优先，导致页面 A（已绑定「目录A」）被页面 B 最后选择的「目录B」覆盖句柄，出现「显示 A、写入 B」。已修复：① `saveHandleSelection` 在保存页面级路径的同时保存页面级句柄 `saveTargetDirectoryHandleForScope`；② `resolveTargetDirectoryHandle` 优先级调整为「页面 scope 句柄 → 页类型全局句柄 → 平台上次选择句柄」，与路径显示一致；新页面仍回退到环境最后使用目录，旧页面始终优先使用自身绑定目录。（`target-directory-state.ts`）
- [已修复] **历史路径恢复后写入到旧路径**：`handleSelectHistoryPath` 在 `targetPageType === currentPageType` 时跳过 `saveHandleSelection`，仅更新 scope 路径但未保存 scope 句柄，写入时 `resolveTargetDirectoryHandle` 命中旧 scope 句柄导致写入旧路径；权限检查经 `getTargetDirectoryPermission`（scope 解析）检查的是当前页已绑定句柄而非历史路径句柄，产生假通过。已修复：① 历史记录新增 `scope` 字段，恢复时通过 scope 精确定位 IndexedDB 页面级句柄，并校验 `handle.name === path` 防止 scope 被其他目录覆盖后误恢复；② 导出 `queryHandlePermissionState`/`requestHandlePermissionState` 直接在历史句柄上检查/请求权限；③ 始终通过 `saveHandleSelection` 绑定到当前页面 scope（同时保存 scope 句柄 + scope 路径 + pageType 全局 + 平台 lastSelection）；④ `runOperationWithPreflight` 改用 `resolveTargetDirectoryHandle`（scope 级）代替 `getTargetDirectoryHandle`（pageType 全局），使预检与实际写入路径一致。（`recent-target-directories.ts`、`target-directory-access.ts`、`target-directory-state.ts`、`popup.ts`）
- [已修复] **pageId 用「路由地址」而非「业务实例标识」**：页面级目录 scope 原先 `hashScopePart(整条 URL)`，URL 携带 token/时间戳等动态 query 会导致同一业务实例每次打开 URL 不同、命中不到已保存路径，退化为「读取环境最后使用路径」从而被其他页面最近选择覆盖；且同一表单设计器打开不同表单时 URL 路由相同也无法区分业务实例。已修复：`createTargetDirectoryPageScope` 改用业务实例唯一标识作为 pageId——云枢取 `applicationCode/formCode`（`parseModelCodesFromPageUrl`），氚云取设计器 id（`extractH3yunDesignerId`），取不到时退回 URL pathname 特征（排除动态 query）。由此形成 `pageId → 目录路径` 的一一对应：已有页面永远优先读取自身绑定路径，新页面才回退环境最后使用路径；同一写作页面打开两篇不同文章也会产生不同 pageId，互不串用。（`target-directory-session.ts`）
- [已修复] **目录选择器初始目录未优先用「项目默认目录」**：`selectHandleDirectory` 原先经 `resolveTargetDirectoryHandle` 解析 startIn（其第三级为「平台上次选择句柄」），当无有效路径时会打开到系统全局默认/上次缓存位置甚至其他项目历史目录；设置页「默认目录」仅为路径字符串，无法作为 `startIn`。已修复：① `file-handle-db` 新增按平台维度的默认目录句柄存取（`saveDefaultDirectoryHandle`/`getDefaultDirectoryHandle`/`clearDefaultDirectoryHandle`）；② 新增 `resolveDirectoryPickerStartIn`，startIn 优先级统一为「当前有效路径（页面 scope 句柄 → pageType 全局句柄）→ 当前项目（平台）默认目录句柄 → 无（系统兜底）」，明确排除上一次缓存目录/其他项目历史目录；③ 设置页「默认目录」新增「浏览」按钮，通过原生目录选择器绑定句柄并回填路径字符串，清空默认目录时同步清理句柄。（`target-directory-access.ts`、`file-handle-db.ts`、`options.ts`、`options.html`、`options.css`）

## v2.0.5 修复（已发布）

- [已修复] **齿轮配置保存不生效**：齿轮勾选项仅存内存未持久化，已用 `saveConfig` 落地。
- [已修复] **「更新当前路径」不弹选择器**：移除授权优先分支，按钮直接弹目录选择器。
- [已修复] **点击历史路径无回写**：按历史条目 pageType 校验句柄，有效直接回写，失效才重选。
- [已修复] **避免重复授权**：权限消失时才弹一次授权窗，已授权则零弹窗恢复。
- [已修复] **更新下载/跳转异常**：版本号正则提取兼容 tag 前缀；下载改原生 `<a download>`，跳转链接正确指向 Release 页。
- [新增] **设置页「项目更新」标签**：检查 GitHub Releases、提示新版本、一键下载 zip、跳转下载页。
- [优化] **更新按钮样式**：复用项目统一按钮类（`.save-btn`/`.ghost-btn-sm` + `.btn-link`）。
