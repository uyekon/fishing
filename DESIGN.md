# 设计规范 · DeepSought

> 所有新增组件与页面先查此文档，使用 `src/styles.css` 的语义 Token；禁止在组件内写裸色值、任意圆角或行内样式（进度条宽度属于数据驱动例外）。视觉借鉴只限于 Claude 的暖色侧栏/阅读密度与 GPT 的深色会话布局，不复制商标、标识或官方文案。

## 产品与界面

- 对象：希望在聊天工作区阅读自己导入书籍的人。主链路：新建空对话 → 导入原文 → 读当前章 → Enter 进入下一章。顶部按钮依次轮换「经典阅读视图」（原暖色 Claude 界面）/「GPT 界面」/「Claude 视图」（原对话界面）；顶部另设护眼开关，与左下角「显示设置」中的护眼开关同步，低蓝光暖色配色独立于三种视图保存。
- 标题、章节、进度属于界面元数据；**消息正文只使用导入文件解析出的原文**。不编造提问、回答、角色台词，不接入模型，也不向服务器上传书籍。
- 主视图：左侧会话栏 + 中央原文气泡流 + 底部固定操作栏。章节标题作为分隔，每段原文各占一个消息气泡；不虚构发言方或提问。空会话提示导入原文；状态包含加载、解析失败、存储失败、末章。
- 三套外观只改变 Token、布局细节和字形；功能、状态与组件共用。主题切换不丢进度。护眼模式作为叠加色彩方案，只覆盖语义 Token，不改变视图布局、正文顺序与阅读进度，切换视图时保持开启状态。Claude 视图参考用户截图的深色侧栏、薄顶栏、居中消息列和贴底输入条；不复制品牌标识。
- **Claude 视图专属内容边界**：章节标题显示在对话列的“思考过程”模块和用户主动展开的“消息记录”目录；正文仅显示在对话列的左右消息气泡，不在顶栏、侧栏会话名、底栏或弹层重复。侧栏会话名用中性“对话 01”等编号，章节目录展开后显示真实标题并支持跳转；连续原文段落在右侧我方和左侧回复分配，绝不编造双方台词。导入弹窗只讲文件格式，不展示书名或正文。内置原创试读同样遵守正文边界。
- **会话掩护**：三种视图统一显示 DeepSought 品牌、侧栏「新建对话／我的对话」及中性会话名。新建先保存空会话，导入文件后填充当前空会话；已有内容、章节和阅读位置不因重命名而变。会话名可以手动重命名（1–60 字，保存在 IndexedDB），从不自动使用文件名或书名。旧书缺少会话名时分配不重名的中性编号；“消息记录”章节目录保留真实标题、层级和精确跳转，用户展开时才显示。
- **分配规则**：三种视图的左下角「设置」共用左侧 M : 右侧 N，均为 0–99 的整数，默认 1:1；`0:N` 只出现在右侧，`M:0` 只出现在左侧，`0:0` 禁止保存。每轮先放右侧 N 条、再放左侧 M 条；段落按全书原有顺序计数，跨章节不重置。仅改变原文气泡位置，不修改正文、章节标题和阅读顺序。设置保存到当前浏览器 localStorage，重载后恢复。
- **进度展示**：三种视图的底部栏只保留继续操作及末章状态，不显示阅读进度数字或条形进度；章节位置仍用于内部恢复和侧栏跳转。
- **EPUB 目录**：EPUB 3 优先 `nav.xhtml` 的 TOC、EPUB 2 优先 `toc.ncx` 的多级 `navPoint`；按 OPF spine 的线性顺序处理 XHTML，每个文件先形成物理边界，再在文件内按可解析的 `#id` 切出子章节。标题层级来自导航结构，不依据正文 `h1–h6` 生成目录。导航缺失/损坏时显示 spine 入口；跳过 `linear="no"`。目录树在三种视图均保留原始标题和层级。

## 色彩 Token（唯一色值来源）

| Token | Claude 暖色 | GPT 深色 | 用途 |
| --- | --- | --- | --- |
| `--canvas` | `#f8f7f4` | `#212121` | 内容画布 |
| `--sidebar` | `#f1efea` | `#171717` | 侧栏 |
| `--surface` | `#ffffff` | `#2f2f2f` | 输入栏、浮层 |
| `--surface-hover` | `#e9e6df` | `#393939` | 可交互悬停 |
| `--ink` | `#292622` | `#f2f2f0` | 正文 |
| `--muted` | `#77736e` | `#aaa9a6` | 次级信息 |
| `--line` | `#e2ded7` | `#424242` | 分隔线 |
| `--accent` | `#be6d50` | `#90c6b2` | 焦点、进度 |
| `--accent-ink` | `#ffffff` | `#17251f` | 强调按钮文字 |
| `--error` | `#a54738` | `#f0a99a` | 错误状态 |
| `--scrim` | `#29262299` | `#000000a3` | 移动端遮罩 |

所有视图的正文、侧栏、目录及弹窗使用参考页第一行第二款的圆角滑块与圆角轨道（12px WebKit、`thin` 标准回退）。滑块色 `--scroll-thumb` 与轨道色 `--scroll-track` 在三个主题块中分别声明、彼此适配：Claude 暖色 `#bcb0a2` / `#e9e6df`，GPT 深色 `#606060` / `#2f2f2f`，对话视图 `#5e5459` / `#252525`。左下角「显示设置」的颜色选择器只覆盖当前视图的 `--scroll-thumb`（按视图分别保存于 localStorage，可恢复默认），切换视图时自动使用该视图的默认或自定义色。WebKit 支持时优先保留伪元素样式，旧浏览器走 `scrollbar-color`/`scrollbar-width` 标准回退。局部容器保留 `overflow-y: auto` 和 `overscroll-behavior: contain`；可滚动区域保留键盘焦点。

对话界面使用同名语义 Token：`--canvas #181818`、`--sidebar #202020`、`--surface #252525`、`--surface-hover #353535`、`--ink #efefed`、`--muted #a6a6a4`、`--line #333333`、`--accent #dba7bb`、`--accent-ink #262025`、`--error #ed9f9b`、`--scrim #000000b0`。新界面的色值只在 `[data-theme='conversation']` 中声明。

护眼模式以 `[data-eye-care='on']` 覆盖语义 Token，降低蓝光与对比度：浅色组为暖纸米黄（`--canvas #ece6d5`、`--ink #3b352a`、`--accent #9c6a46`、`--scroll-thumb #b7a98c` / `--scroll-track #e2dac6`），深色组（`[data-eye-care='on'][data-theme='gpt']` 与 `[data-eye-care='on'][data-theme='conversation']`）为暖棕低蓝光（`--canvas #26231d`、`--ink #ded6c5`、`--accent #b8a079`、`--scroll-thumb #6b6354` / `--scroll-track #302c24`），并同步替换 `--brand-blue` 为低饱和绿灰 `#6b7d64`。护眼模式优先使用自身滚动条色，关闭后恢复视图默认或自定义色；开关保存在 localStorage（`hidden-reader-eye-care`）。

以上语义色、滚动条色与品牌色 `--brand-blue` / `--brand-ink` 在 CSS 的三个视图主题块与两组护眼块中分别声明一次；其他规则只引用变量。不使用渐变、发光、毛玻璃，不使用 emoji 当图标。

## 尺寸与字形

- 间距：`--space-1: 4px`、`--space-2: 8px`、`--space-3: 12px`、`--space-4: 16px`、`--space-5: 20px`、`--space-6: 24px`、`--space-8: 32px`；大留白使用这些单位的组合。
- 圆角：`--radius-sm: 8px`、`--radius-md: 14px`、`--radius-lg: 20px`、`--radius-pill: 999px`。统一使用按钮、弹层、输入栏等复用组件的变体。
- 阴影：`--shadow-float: 0 12px 34px -18px rgb(0 0 0 / .28)`，仅浮层使用；内容区原文气泡只有细边框，不堆卡片阴影。
- 字级：`--text-xs: 12px`、`--text-sm: 14px`、`--text-base: 16px`、`--text-lg: 19px`、`--text-xl: 24px`、`--text-hero: clamp(28px, 5vw, 42px)`。正文行高 1.8，界面行高 1.4。
- Claude 标题使用 Georgia / Noto Serif SC（系统回退），正文使用系统 UI sans；GPT 标题与正文均使用系统 UI sans。章节标签使用等宽字型突出进度这一真实序列。无远程字体请求。
- 阅读列最大宽度 `--reading-width: 780px`；侧栏宽度 `--sidebar-width: 260px`。全局 `min-width: 0`，不设桌面最小宽度。

## 响应式与可用性

- `< 768px`：侧栏为可关闭抽屉，遮罩可点、Escape 可关；阅读列单列，底部栏不超出屏幕。
- `768–1199px`：保留侧栏，收紧列内边距。
- `>= 1200px`：侧栏与正文保持舒适留白。验收宽度：360、390、768、1280、1600px，不得横向溢出或裁切操作。
- 图标统一 `lucide-react`（品牌鲨鱼标 `SharkMark` 为与 `public/favicon.svg` 同源的自绘 SVG 例外），按钮有文字/`aria-label`；显式 `:focus-visible`、`prefers-reduced-motion`；状态文本以 `role=status` 或 `role=alert` 提示。

## 组件边界与检查

- `ActionButton` 和 `IconButton` 管理按钮变体；`Sidebar` 管理会话与移动抽屉；`ChapterMessage` 与 `ConversationChapter` 共用同一分配规则；`ConversationSettings` 管理三种视图的比例、滚动条色与护眼开关；`ReaderControls` 仅管理底部继续操作；`ImportDialog` 管理导入。相似布局复用，不跨文件复制样式。
- Tailwind 负责基础原子化布局；语义 Token 与外观选择器集中在 `src/styles.css`。正文用 React 文本节点，不用 `dangerouslySetInnerHTML`。
- 样式走查：只允许主题声明区和此文档含十六进制色值；检查语义标签、图标、焦点、窄屏溢出、解析失败和 Enter 行为。构建、单测与浏览器交互都需要通过。
