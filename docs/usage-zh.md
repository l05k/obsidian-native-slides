# 使用指南

[English](usage.md) | **简体中文**

Native Slides 的完整用户指南。[README](../README-zh.md) 只有简短的导览，细节都在本页。

## Deck 与 `deck` 属性

deck 是一串笔记组成的链。只有一个保留的 frontmatter 属性 **`deck`**，至多放一个 markdown 链接：下一张。最后一页放一个空列表。

```yaml
# 一张幻灯片：一个链接 = 下一张
deck: ["[[slide-2]]"]
# 最后一页：没有链接
deck: []
```

- **页号自动计算**：从链头起沿链编号，从 1 开始。链头是第 1 页，无需 `page-number` 属性。
- YAML 里的链接要**加引号**。不加引号的 `[[...]]` 会被解析成嵌套数组，插件能兼容，但加引号才是规范写法。
- 链不能有环。某条链接失效只会终止（或排除）该链。

## Slides 模式

Slides 模式是对一张幻灯片的沉浸式、可编辑的卡片视图（"一屏一卡"），仅作用于 deck 笔记。

- **进入与退出**：用 **Toggle slides mode**（`Mod+Shift+E`）。退出时还原进入前的视图（Source、Live Preview 或 Reading）。
- **隐藏的内容**：丝带、左右侧边栏、tab 栏，以及核心插件 Backlinks 的文档内面板。
- **卡片**居中，宽 80vw，最宽不超过编辑区，因此不会溢出，并随主题自适应。外观可从**六套样式模板**中选择：_Lecture (jyy)_（默认）、_虚线边框_、_纸片卡片_、_极简_、_强调边_、_磨砂玻璃_。每套模板同时重绘卡片与 slides 栏。
- **卡片标题**默认显示 `aliases` 的第一项。点击标题输入，按 Enter 或点击其他位置保存，按 Esc 取消。空白输入保留原值。缺少标题时显示「待定」，首次填写后才写入笔记。编辑别名只替换第一项，保留其他别名。选择 `title` 时只改该属性。两种方式都不改文件名。
- **单屏**：编辑器裁切到单屏、不滚动，并且始终从笔记开头开始。
- **反向链接**：启用核心插件的「在页面底部显示反向链接」后，进入放映会隐藏该面板，退出后自动恢复，设置保持不变。
- **原生模式保持不动**：Source 模式、默认 Live Preview 与阅读视图保持 Obsidian 的行为，不隐藏状态栏、不加 slides 栏、不全屏、不改样式。Slides 模式是插件的唯一界面，因此可与其它也会修改阅读视图的插件和平共处。

## Slides 栏

Slides 模式底部的栏显示已配置的属性、◀ ▶ 按钮与页号。

- **Bar properties**（设置 → Bar properties）：逗号分隔的列表，如 `series, level, date`。每个值占一个等宽列，列之间的分隔条可拖拽调整宽度（宽度会保存）。留空表示没有属性列，缺失的属性会被静默跳过。属性列的排版与页号一致（都随 slides 栏高度缩放）；属性列为灰色弱化显示，页号保持醒目。
- **翻页**：用 ◀ ▶，或用 **Previous page** / **Next page**（`Mod+Shift+←/→`，可在 设置 → 快捷键 中重新绑定）。快捷键仅在放映时生效。两个箭头始终显示，无法移动的那一个为浅灰色禁用态。页号默认隐藏，需在设置中选择 **Page number style**。
- **Return to presentation**：跟随链接离开放映后，可继续浏览其他笔记，再从命令面板返回。仅在当前会话保留最近一次跳出的位置，成功返回后清除。按 Esc 或主动切换退出不会新增记录。重排后按原笔记路径定位，原页已移出或删除时选距离最近的保留页，等距时优先后一页。可自行绑定快捷键。
- **断链**：`deck` 链接指向不存在的笔记时，slides 栏显示 ⚠ 警告标签。

## 创建幻灯片

- **Create next slide**（仅 deck 笔记，`Mod+Shift+N`）在当前页后插入一页，自动连接前后页并打开新笔记。
- **Create new slide** 从普通笔记或空白标签页新建一套 deck，第一页包含 `deck: []`，原笔记保持不变。两种新建命令都用本地时间 `YYYYMMDDHHmmss` 命名。若同秒重名或该名称已被 deck 链接占用，创建会停止，请稍后重试。
- **Initialize slides with this note**（不属于任何 deck 的笔记）：把当前笔记提升为一套新 deck 的第一页。内容、标题与位置原样保留，仅在 frontmatter 写入 `deck: []`，随后自动进入 Slides 模式。适合先写长文、再想演示的场景。

## 演示

- **没有闪烁光标**：点一下 slides 栏即可让编辑器失焦，点回任意幻灯片内容即可继续编辑。
- **Toggle mouse pointer**（`Mod+Shift+M`）在整个窗口隐藏鼠标指针并顺带失焦。再执行一次恢复，退出 Slides 模式也会自动恢复。
- **Copy AI agent prompt**（在 Slides 模式下使用；在模式外运行会提示先进入 Slides 模式）把一份给 AI 助手用的说明复制到剪贴板：先介绍 deck 的机制（一屏一卡、`deck` 链、Create new/next slide），再给出实时布局的实测。内容包括真实文字区、一屏能放多少行正文以及每行多少拉丁字符或汉字、各元素类型（H1/H2/H3、正文、列表项、代码行、第一张图）的行高——优先实测当前笔记，笔记缺少该类元素时按 Slides 固定排版变量推算——以及"20 行正文"、"H1 + 19 个列表项"这类容量示例。文案跟随 Obsidian 界面语言。把它粘贴在你的需求之后，例如"基于某材料制作 slides 笔记"。

## 设置

设置 → Native Slides：

- **Style template**（默认 _Lecture (jyy)_）：幻灯片卡片与 slides 栏的外观。
- **Center images**（默认开）：独立图片相对幻灯片居中，只占用自身高度。列表内的图片在缩进后的正文区域居中，圆点和文字与同级条目对齐。关闭则恢复 Obsidian 的行内行为，小图及其说明文字排在同一行。
- **Show slides bar**（默认开）：slides 栏的总开关。
- **Show previous/next buttons**（默认开）：deck 笔记上的 ◀ ▶ 按钮。
- **Page number style**（默认 **None**）：`N / Total`、`N` 或 `None`——新安装默认不显示页号。
- **Show progress bar**（默认开）：slides 栏顶部可点击的分段进度条，每页一段，点击即跳转到该页。
- **Auto-enter slides mode**（默认关）：打开 deck 笔记直接进入 Slides。
- **Escape exits slides mode**（默认开）：按 Escape 退出 Slides 模式，回到进入前的视图。
- **Slides title** 默认为 `aliases`。升级时旧版空设置会切换为 `aliases`，已指定的来源保持不变。之后清空可隐藏标题。`filename` 使用原生文件名，编辑会重命名笔记。除 `aliases` 第一项和 `title` 的单行文本外，其他属性只读。
- **Bar properties**（默认空）：slides 栏显示的逗号分隔属性列表，见上文。
- **Navigation hotkeys**（说明项）：上一页/下一页的默认快捷键，可在 设置 → 快捷键 中重新绑定。

Obsidian 1.13.0 及以上，各项设置都可被设置搜索索引。

## 命令

| 命令                             | 默认快捷键                    | 出现位置                           |
| -------------------------------- | ----------------------------- | ---------------------------------- |
| Toggle slides mode               | `Mod+Shift+E`                 | deck 笔记                          |
| Return to presentation           | 无                            | 有可返回的放映记录时               |
| Previous page / Next page        | `Mod+Shift+←` / `Mod+Shift+→` | Slides 模式                        |
| Create next slide                | `Mod+Shift+N`                 | deck 笔记                          |
| Create new slide                 | 无                            | 不属于 deck 的笔记                 |
| Initialize slides with this note | 无                            | 不属于 deck 的笔记                 |
| Toggle slides bar                | 无                            | Slides 模式内                      |
| Toggle mouse pointer             | `Mod+Shift+M`                 | Slides 模式内                      |
| Show slides panel                | 无                            | 始终                               |
| Copy AI agent prompt             | 无                            | 始终（在 Slides 模式外会给出提示） |

所有快捷键都可在 设置 → 快捷键 中重新绑定。多数命令只在适用的地方出现在命令面板里，因此上一页/下一页的默认快捷键不会在普通笔记上占用编辑器的"选择到行首/行尾"按键；**Show slides panel** 与 **Copy AI agent prompt** 则始终可用。

## Slides 面板

面板是一个侧边栏视图，按链序列出当前笔记所属 deck 的全部幻灯片并带编号。运行 **Show slides panel** 命令，或点丝带的演示图标。点击任一条目即打开对应幻灯片。面板跟随 **Slides title** 设置，修改标题或切换来源时自动更新。选择 `aliases` 时只显示第一个别名。缺少标题或隐藏卡片标题时，面板显示文件名。遇到重名，鼠标悬停可查看文件路径。

**创建、移出和删除**。右键选择 **Create next slide** 在该页后插入新笔记，当前页保持打开。**Remove from deck** 会拼接前后页并移除所选笔记的 `deck` 属性，保留文件、正文和其他属性。**Delete note** 会额外按 Obsidian 的删除设置处理文件，每次都会列出文件路径请求确认。

**多选**：按 `Cmd/Ctrl` 逐张加入或移出选中（移出只能再次这样点它），按 `Shift` 做范围选择。Shift 范围始终包含你当前查看的那页，没有已选锚点时第一次 Shift+点击以当前页为起点。右键已选中的条目，菜单显示 **Remove from deck** / **Delete N notes**。

**拖动条目移动幻灯片**：一条 2px 的强调色横线标出它将要落入的间隙（第一条之上、最后一条之下都算），被移动的条目变暗、一份副本跟随指针，按 `Escape` 取消。拖动选中的条目会让整块选中一起移动，未选中的幻灯片保持相对顺序；拖动未选中的条目只移动它自己并清空选中。右键菜单提供 **Move slide up** / **Move slide down**（多选时显示 **Move N slides up/down**），位于链首或链尾时置灰。

一次移动只重写下一条链接确实变了的那些幻灯片的 `deck` 属性，其余笔记的 frontmatter 一个字节都不动。面板、页号与 ◀ ▶ 翻页会立刻跟随新顺序。deck 高于侧边栏时面板可滚动，拖动到面板上下边缘时也会自动滚动。

需要注意两点：

- 移动会写 frontmatter，**`Cmd/Ctrl+Z` 无法撤销**，把幻灯片移回去即可。
- 移动需要面板可见，而 Slides 模式会隐藏两侧侧边栏，所以排序是编辑期操作。

## 示例库

想试用插件时，打开 [`example-vault/`](../example-vault/) 这个 Obsidian 示例库。它包含一套三页演示 deck：

1. `Welcome.md`：核心设计原则的极简介绍（不展示属性列）
2. `Make it yours.md`：设置项指引（frontmatter 携带 `series` / `level` / `date`，作为 Bar properties 演示）
3. `Grow the Deck.md`：最后一页（`deck: []`）

文件名与卡片上展示的标题一致。`demo-image.png` 供测试笔记使用。`example-vault/tests/` 下有 `typography-demo.md`（Markdown 全家桶）和五个 `typography-sample-*.md`，它们是仅开发版的 `Debug: Dump Typography Styles` 命令读取的固定采样笔记，请勿改名或删除。

库里的插件目录中，`main.js`、`manifest.json` 与 `styles.css` 是指向仓库根目录的符号链接，因此示例库始终运行当前构建。符号链接需要文件系统支持：macOS 与 Linux 开箱即用，Windows 需开启开发者模式。无法使用时，把这三个文件复制到 `example-vault/.obsidian/plugins/native-slides/` 即可。插件的演示设置（_Lecture (jyy)_ 模板与 `series, level, date` bar properties）保存在该目录下被追踪的 `data.json` 中。

Obsidian 对这个库的自身配置（启用了哪些插件、主题、字号）属于每台机器、不随仓库提供，所以第一次打开时：在 _设置 → 第三方插件_ 中开启第三方插件（即关闭受限模式），再启用 **Native Slides**。演示用的外观是 23 px 基础字号并隐藏了丝带与视图标题；想要同样的效果，请到 _设置 → 外观_ 中设置。

## 已知限制

- **仅桌面端**，暂不支持移动端。
- Slides 模式仅作用于 deck 笔记，其它笔记保持完全原生。
- 属性来源是 **frontmatter**，正文中的 `key:: value` 内联属性不读取。
- `deck` 是保留属性名；`position` 键同样保留，且不在 slides 栏显示。
- 普通编辑时不提示链路问题。主动插入、重排、移出或删除时，若发现断链、循环、多个前驱或目标不明确，操作会暂停，请先修复提示的笔记。同名文件请写明路径。改指新目标时优先使用短双链，同名时带路径，旧别名不会转给新目标。
- 多文件操作无法保证原子性。改链写入失败时，插件尝试撤回本次未被外部修改的链接。请按提示检查未能恢复的文件。已创建的文件会保留，删除中断时部分笔记可能已移出或删除。
