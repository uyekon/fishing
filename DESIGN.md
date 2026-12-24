# 设计规范 · 隐读

> 所有新增组件与页面先查此文档，使用 `src/styles.css` 的语义 Token；禁止在组件内写裸色值、任意圆角或行内样式（进度条宽度属于数据驱动例外）。视觉借鉴只限于 Claude 的暖色侧栏/阅读密度与 GPT 的深色会话布局，不复制商标、标识或官方文案。

## 产品与界面

- 对象：希望在聊天工作区阅读自己导入书籍的人。唯一主链路：导入 → 读当前章 → Enter 进入下一章。顶部按钮依次轮换「经典阅读视图」（原暖色 Claude 界面）/「GPT 界面」/「Claude 视图」（原对话界面）。
- 标题、章节、进度属于界面元数据；**消息正文只使用导入文件解析出的原文**。不编造提问、回答、角色台词，不接入模型，也不向服务器上传书籍。
- 主视图：左侧会话栏 + 中央原文气泡流 + 底部固定操作栏。章节标题作为分隔，每段原文各占一个消息气泡；不虚构发言方或提问。空态以导入为唯一主操作；状态包含加载、解析失败、存储失败、末章。
- 三套外观只改变 Token、布局细节和字形；功能、状态与组件共用。主题切换不丢进度。Claude 视图参考用户截图的深色侧栏、薄顶栏、居中消息列和贴底输入条；不复制品牌标识。
- **Claude 视图专属内容边界**：章节标题仅显示在对话列的“思考过程”模块；正文仅显示在对话列的左右消息气泡，不在顶栏、侧栏、底栏、弹层、aria/title 属性或其他位置重复。侧栏用中性“对话 01 / 片段 1”等编号；连续原文段落在右侧我方和左侧回复分配，绝不编造双方台词。导入弹窗只讲文件格式，不展示书名或正文。内置原创试读同样遵守该边界。
- **分配规则**：左下角「设置」配置左侧 M : 右侧 N，均为 1–99 的整数，默认 1:1。每轮先放右侧 N 条、再放左侧 M 条；段落按全书原有顺序计数，跨章节不重置。仅改变位置，既不修改正文也不移动思考标题。无效输入不得写入，保存到当前浏览器 localStorage，重载后恢复。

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

对话界面使用同名语义 Token：`--canvas #181818`、`--sidebar #202020`、`--surface #252525`、`--surface-hover #353535`、`--ink #efefed`、`--muted #a6a6a4`、`--line #333333`、`--accent #dba7bb`、`--accent-ink #262025`、`--error #ed9f9b`、`--scrim #000000b0`。新界面的色值只在 `[data-theme='conversation']` 中声明。

以上语义色、滚动条色与品牌色 `--brand-blue` / `--brand-ink` 在 CSS 的三个主题块中分别声明一次；其他规则只引用变量。不使用渐变、发光、毛玻璃，不使用 emoji 当图标。

所有视图的正文、侧栏、目录及弹窗使用圆角滑块与圆角轨道（12px WebKit、`thin` 标准回退）。滑块色 `--scroll-thumb` 与轨道色 `--scroll-track` 在三个主题块中分别声明、彼此适配：Claude 暖色 `#bcb0a2` / `#e9e6df`，GPT 深色 `#606060` / `#2f2f2f`，对话视图 `#5e5459` / `#252525`。左下角「显示设置」的颜色选择器只覆盖当前视图的 `--scroll-thumb`（按视图分别保存于 localStorage，可恢复默认），切换视图时自动使用该视图的默认或自定义色。WebKit 支持时优先保留伪元素样式，旧浏览器走 `scrollbar-color`/`scrollbar-width` 标准回退。局部容器保留 `overflow-y: auto` 和 `overscroll-behavior: contain`；可滚动区域保留键盘焦点。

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
- 图标统一 `lucide-react`，按钮有文字/`aria-label`；显式 `:focus-visible`、`prefers-reduced-motion`；状态文本以 `role=status` 或 `role=alert` 提示。

## 组件边界与检查

- `ActionButton` 和 `IconButton` 管理按钮变体；`Sidebar` 管理会话与移动抽屉；`ChapterMessage` 用于原两套界面；`ConversationChapter` 专管思考标题和按比例分配的气泡；`ConversationSettings` 管理左下角比例设置；`ReaderControls` 管理底部进度与推进；`ImportDialog` 管理导入。相似布局复用，不跨文件复制样式。
- Tailwind 负责基础原子化布局；语义 Token 与外观选择器集中在 `src/styles.css`。正文用 React 文本节点，不用 `dangerouslySetInnerHTML`。
- 样式走查：只允许主题声明区和此文档含十六进制色值；检查语义标签、图标、焦点、窄屏溢出、解析失败和 Enter 行为。构建、单测与浏览器交互都需要通过。
