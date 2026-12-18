# 开发

[English](development.md) | **简体中文**

面向开发者的文档——构建插件、开发循环、在示例库中测试、仅开发版的调试工具，以及
`.agents/skills/` 里的 AI agent skills。用户向的 README 刻意保持为干净的发布页；插件作者
或贡献者需要的都在这里。

## 构建

使用 Node 24（`nvm use`），首次检出或锁文件变更后执行 `npm ci`。
编辑时用 `npm run test:watch` 持续运行相关测试。提交前先停止 `npm run dev`，
再用 `npm run verify` 在本地执行两组 CI 检查，全程无需启动 Obsidian。
构建会重写 `main.js`，若存在未暂存的产物差异，检查会失败。
若差异来自预期的源码修改，核对后将产物与源码一起暂存，再次运行检查。

插件用 TypeScript 编写。你不需要会 TS——用自然语言描述想改的功能即可，代码会更新并重新编译。
手动构建：

在仓库根目录执行：

```sh
npm ci             # 仅首次需要（下载 esbuild 等）
npm run build:dev  # 编译 main.ts → main.js（开发版：含 debug 命令）
npm run build      # 发布版：压缩并移除 debug 命令（= npm run build:release）
npm run check      # 可选：TypeScript 类型检查（tsc --noEmit）
npm run test       # 可选：vitest 单元测试
npm run lint       # 可选：ESLint
npm run format:check  # 可选：Prettier
npm run check:scanner  # 可选：社区扫描器自己的两遍检查（见下）
```

## 社区扫描器（CI）

插件提交到社区目录时，Obsidian 的扫描器会对源码与样式表跑它自己的检查，插件页面上就是由此得到的
评分卡。其中两遍检查在这里可以复现，`npm run check:scanner` 会同时跑这两遍：

```sh
npm run check:scanner      # 两遍都跑
npm run check:scanner:ts   # 用 eslint-plugin-obsidianmd 的 configs.recommended 检查 main.ts + src/
npm run check:scanner:css  # 用 stylelint-config-obsidianmd 检查 styles.css
```

- **`eslint.obsidianmd.mjs`** 原样包裹扫描器自己的预设。额外加的东西只有让它能跑起来所必需的
  （`projectService`，给它的类型感知规则用，以及 `DEV_MODE` 构建标记），外加一处有记录的例外：
  `obsidianmd/commands/no-default-hotkeys` 关掉了，因为本插件就是有意内置五个默认快捷键的。
  除该例外外这遍检查必须干净，所以 CI 用 `--max-warnings 0` 跑它。
- **`stylelint.config.mjs`** 继承 `stylelint-config-obsidianmd`（扫描器的 CSS 配置），只改两处：
  关掉九条继承来的规则，因为它们**都不是评分卡上的类别**（它们在这里共报出 134 条错误，而评分卡
  并不显示这些类别；九条里只有两条是 Prettier 负责的格式化规则）；并把
  `plugin/no-unsupported-browser-features` 固定为 `electron >= 30` —— 扫描器的目标是 Obsidian
  1.6.5（它自己的基线，也就是评分卡上写的版本），对应 Electron 30。
- **CSS 警告上限**为 `--max-warnings 2`。两处 `!important` 分别用于隐藏指针和覆盖编辑器的内联留白。放映时 CodeMirror 行装饰只设置相邻行间距，悬挂缩进交给实时预览计算。界面测试会比较嵌套列表首行和每个续行的文字起点。退出后撤销装饰。运行 `npm run test:ui` 检查主题、列表换行、标题和返回放映。
- **`.github/workflows/ci.yml`** 把这两遍检查作为独立的 `scanner` job 运行，让回归在 pull request
  上就被抓到，而不是等到插件商店页面。它刻意**不**并入 `npm run lint` —— 两套规则各自调优，
  而且扫描器那套不是我们能改的。

## 在示例库中测试

首次使用先运行 `nvm install`、`nvm use` 和 `npm ci`。日常修改用 `npm run test:watch`。普通提交用 `npm run verify`，无需启动 Docker。涉及界面或测试环境时，按下面的步骤验证。仅使用本仓库的 `example-vault/`，禁止操作日常笔记库。

### 后台界面测试

macOS 首次使用时安装 Colima 和 Docker（缺少时执行 `brew install colima docker`）。直接运行下列命令，无需手动启动虚拟机。

```sh
npm run test:ui    # 修改后快速复测
npm run verify:ui  # 提交前完整验证
```

`scripts/with-colima.mjs` 在界面测试开始前启动专用的 `native-slides` 虚拟机（2 核、3 GiB、无宿主目录挂载）。正常结束、测试失败或收到 Ctrl+C 后关闭，保留磁盘缓存。首次运行还需下载虚拟机和容器镜像。默认实例不受影响。不要并行运行两次。非 macOS 环境或显式设置了 `DOCKER_CONTEXT` 或 `DOCKER_HOST` 时，使用自行管理的本地引擎，脚本不会启停它。

强制杀进程后检查 `colima list`。确认没有测试或其他任务在用后，才运行 `colima stop native-slides`，并清理残留的空锁目录 `~/.colima/native-slides.lock`（自定义目录以 `COLIMA_HOME` 为准）。

停止自己的构建监听后运行。两条测试命令都构建发布版。完整验证先运行 `verify`，再复用同一个构建运行界面测试。若预期中的 `main.js` 变化触发差异检查，先审阅并和源码一起暂存，再重试。

在仓库根目录运行。需要 Node 24、curl 和本地 Docker（Linux 容器，ARM64 或 x64）。脚本先检查 Docker，再下载并校验 Obsidian 1.14.5，安装包缓存在 `.npm-cache/ui/`。

首次运行还会下载并校验固定版本的 Minimal、Blue Topaz 样式和中文测试用的 Noto Sans SC 字体子集。隔离测试会在默认样式和两套主题下分别检查宽窄分栏，验证翻页命令、输入法组合事件、移出与重排。

`scripts/run-ui.mjs` 构建本地测试镜像，启动断网容器。容器不挂载宿主目录，也不对外开放调试端口。
`scripts/test-ui.mjs` 在 Xvfb 虚拟屏幕上打开示例库副本，只对这个一次性配置自动确认信任。
镜像内仅安装当前项目的第三方插件。运行结束删除容器，终端会打印临时截图目录。

检查会在普通模式确认反向链接可见，在放映时检查面板高度为零且卡片与工具栏正常布局，
退出后逐像素比较反向链接区域，再比较开启和关闭反向链接时的整张放映画面。
桌面端手动调试仍会弹窗，需要无干扰运行时请使用上述命令。

排查失败时查看第一条错误和 `Screenshots:` 目录中已生成的 PNG、行坐标 JSON。引擎不可用时检查本地上下文和 `colima list`。校验和错误时只处理报错的缓存文件，保留校验。不要改用宿主窗口。扩展 `scripts/test-ui.mjs` 时，优先测量实际位置，例如带图列表和同级纯文本列表的圆点、文字起点。新夹具要同时更新 Dockerfile 和它的忽略清单。

### 可选的手动预览

仅在明确需要交互检查时使用独立示例库实例。库内插件文件通过软链接指向仓库根目录。

先重建，再手动重载：

```sh
npm run dev        # 监听 main.ts，变更时自动重建 main.js
```

编辑 `main.ts` 后，在 Obsidian 里重载插件：按 `Cmd/Ctrl+P` 打开命令面板，搜索 **Reload app without saving** 并执行（该命令默认没有绑定快捷键）。或者，在 _设置 → 第三方插件_ 里关闭再开启 **Native Slides** —— 这会重新读取 `main.js` 与 `styles.css`，因此足以应付改代码或改样式表，但**不包括** `manifest.json`：Obsidian 只在启动时读一次 manifest，所以"改了版本号却看不到效果"（或 manifest 里的任何改动）必须用 **Reload app without saving**。

- **临时笔记**：验证需要时在 `example-vault/` 里新建，用完删掉 —— 不要把测试文件留在库里。
  `Probe*.md` / `test.md` / `untitled-slides.md` 是维护者的草稿幻灯片，不要去动。
- **夹具**：`example-vault/tests/typography-*.md` 是仅开发版命令 `Debug: Dump Typography Styles`
  的采样夹具（`src/debug.ts` 硬编码了其中五个名字）—— 请勿改名或删除。演示套件是
  `Welcome.md` → `Make it yours.md` → `Grow the Deck.md`，README 的快速开始与[使用指南](usage-zh.md#示例库)依赖这三个名字与
  `demo-image.png`。
- **库配置**：`example-vault/.obsidian/` 里 Obsidian 自己的配置（`appearance.json`、
  `community-plugins.json`、`core-plugins.json`、工作区文件）属于每台机器，不被追踪，因此新克隆的
  库以 Obsidian 默认设置打开：关闭「受限模式」并启用一次 **Native Slides** 即可。这里唯一被追踪、且检查脚本
  可能改写的文件是插件的演示设置 `plugins/native-slides/data.json`；若 `git status` 显示它被改动，
  只对这一个路径执行 `git restore`。若权限守卫拒绝该还原，请上报而不是绕过。
- **驱动 App**（例如通过 CDP）是允许的，而且往往是验证「手势类行为」的唯一手段 —— 见下方
  「通过 CDP 驱动运行中的 App」，它才是把脚本限制在 `example-vault/` 里的机制。

### 通过 CDP 驱动运行中的 App

单元测试够不到的行为（拖动、点击、菜单动作）要靠 CDP 验证，因为它驱动的是真实 App、跑的就是你刚构建
的版本。它同时带一个尖锐的边界，所以它配的是一个守卫，而不是一句裸的许可。

**调试端口是进程级的，因此可能同时暴露多个库。** `--remote-debugging-port` 是 Obsidian **进程**的
参数，而一个进程可以开多个窗口：在本机上，维护者自己的笔记库与 `example-vault/` 曾同时出现在 `:9222`
上。端点无法区分它们 —— 每个窗口都回答 `app://obsidian.md/index.html` —— 而窗口标题会本地化、会滞后，
所以标题匹配**不是**身份识别。这是**保密边界**，不只是写入边界：连上去就能读另一个窗口里的笔记。

**靠问 App 来识别目标，并且失败即停（fail closed）。**

```js
// App 自己的回答才是身份 —— 绝不用窗口标题
const basePath = await cdp.eval(`app.vault.adapter.getBasePath()`);
if (basePath !== EXPECTED_VAULT) throw new Error(`refusing to drive ${basePath}`);
```

专用实例默认使用 9333 端口，可通过 `OBSIDIAN_CDP_PORT` 指定其他端口。
端点必须恰好提供一个页面。`connect()` 会在读取窗口状态前拒绝多页面端点，再核对库路径和焦点。

**`scripts/vault-cdp.mjs` 做的就是这件事**，也是推荐的入口：除非恰好有一个窗口持有 `example-vault/`，
否则它拒绝连接；并在每次派发输入前重新校验该身份。它是一个小型库 + 一次性命令的 CLI：

```sh
node scripts/vault-cdp.mjs state      # 库路径、插件版本、当前笔记、解析出的套件
node scripts/vault-cdp.mjs reload     # 重载插件，加载新的 main.js
node scripts/vault-cdp.mjs eval 'app.workspace.getActiveFile()?.path'  # 在 App 里求值并打印
node scripts/vault-cdp.mjs order      # slides 面板列出的幻灯片标题
node scripts/vault-cdp.mjs rects      # 同样这些条目及其布局
node scripts/vault-cdp.mjs open "Check A"  # 在编辑器中打开一张笔记
node scripts/vault-cdp.mjs drag 3 40  # 按住第 3 条，拖到 y=40，松开
node scripts/vault-cdp.mjs create-deck "Check A" "Check B"
node scripts/vault-cdp.mjs delete-notes "Check A" "Check B"
```

多步验证写在 `import` 它的脚本里 —— 它该放在 `scripts/` 还是仓库之外的临时文件，规则见
[`.agents/skills/vault-cdp-testing/SKILL.md`](../.agents/skills/vault-cdp-testing/SKILL.md)：

手动检查仅限单独打开的示例库实例。宿主机的窗口可能抢焦点，请勿在日常实例中运行。
自动化检查请用 `npm run test:ui`。

```js
import { connect, sameArray } from "<repo>/scripts/vault-cdp.mjs";
const cdp = await connect();
await cdp.open("Check A");
const before = await cdp.order();
await cdp.drag(3, 40);
// 把第 3 条拖到最前面，它就会成为链首
const expected = [before[3], before[0], before[1], before[2]];
const order = await cdp.order();
if (!sameArray(order, expected)) throw new Error("…");
// 笔记本身也要对得上：第 i 张链向第 i+1 张，最后一张为 []
const chain = await cdp.eval(`(async () => {
  const titles = ${JSON.stringify(order)};
  return titles.map((t) => {
    const file = app.vault.getAbstractFileByPath(t + ".md");
    return app.metadataCache.getFileCache(file)?.frontmatter?.deck ?? null;
  });
})()`);
const linked = order.slice(0, -1).map((_, i) => ["[[" + order[i + 1] + "]]"]);
if (!sameArray(chain, [...linked, []]))
  throw new Error("the frontmatter chain does not follow the panel order");
```

**`scripts/check-slide-geometry.mjs` 是「已提交的检查」的范例**：它驱动 App，在多种字号、主题与窗格宽度下
测量卡片标题的不变量，任何漂移都以非零退出码报出。用 `npm run check:geometry` 运行 —— 仅开发用：它需要
App 正在运行，因此故意不进 CI。改动涉及卡片几何时直接跑它，下一个「只有真实布局引擎才看得到」的不变量
也可以照它的形状写。

**`scripts/check-slides-chrome.mjs` 是同一形状、但锁定的是 DOM 不变量而非几何不变量**：`styles.css` 声称在
Slides 模式里隐藏的界面元素，必须真的渲染为隐藏 —— 这是 CSS 文本断言看不到的（#141）。用
`npm run check:chrome` 运行。

**一次行为检查遵循的流程**——它的步骤、每步的完成标准，以及把检查留在这个库上的规则——在
[`.agents/skills/vault-cdp-testing/SKILL.md`](../.agents/skills/vault-cdp-testing/SKILL.md)；本节是它背后的机制。
其中三条规则之所以存在，是因为下面三件事各自出过一次：

- **一次落进编辑器里的点击**——侧边栏收起时每个面板条目的 rect 都是 `0×0`，于是「点第 1 条」变成了在
  编辑器里点 `(0,0)`，改掉了一张演示笔记并在仓库根留下一个杂散文件；
- **一次读得太早的断言**——`openLinkText`、frontmatter 写入与 metadata 重建索引都是异步的，读得太早
  就会读到只应用了一半的状态，于是一次**正确的拒绝看起来像 bug**；
- **一个被 Chrome 节流的窗口**——被遮挡的窗口仍在运行，但 `requestAnimationFrame` 永不触发，
  Obsidian 的 `Menu` 根本不挂载 DOM，于是菜单不能按渲染出的条目断言，动画也观察不到
  （`Page.bringToFront` 在这里不足以把它抬起来）。

## Agent skills

`.agents/skills/` 是本仓库的 skill 之家，里面同时放着两类内容；因此在本仓库工作的任何 agent
（Pi、Claude Code、Codex、Copilot……）都可以用来拷问方案、测试先行地实现、评审分支、跑调试
循环或交接会话。它们就是普通的 Markdown 文件，归你所有、可以自由修改。

- **仓库自有的 skill**——`dev-workflow`（[Rule 1](../AGENTS.md) / [Rule 2](../AGENTS.md) / [Rule 4](../AGENTS.md) 的强制
  工作流）、`herdr-subagent`（可选的 Herdr 窗格操作手册）、`code-review-herdr`
  （本仓库对 vendored `code-review` 的 fork：两轴方法相同，但每条轴都在自己的 Herdr 窗格里
  运行——Pi 没有原生 subagent 工具，这正是它需要的——报告收齐后两条轴各自的窗格会被关闭，顶层评审窗格则在其 PR 合并后关闭）与
  `vault-cdp-testing`（行为检查在运行中的 App 里遵循的流程，[Rule 3](../AGENTS.md)）。
  这四个是我们的：随意修改，且仍受 Prettier 约束（ESLint 会跳过整个 `.agents/skills/`）。
- **随仓库带入的 25 个**——来自 [mattpocock/skills](https://github.com/mattpocock/skills) 的
  `engineering` + `productivity`，即 [aihero.dev/skills](https://www.aihero.dev/skills) 列出的两套。
  实验性的 `in-progress` / `misc` skill 有意不装。vendored 的 `code-review` 保持上游原文
  （这样 `npx skills update` 仍可刷新它），Pi 可选用仓库维护的分支 `code-review-herdr`。上游有改动时请手工把修复搬进 fork。
- **本仓库点名的 vendored skill**——vendored 集合之外的仓库自有文件（`AGENTS.md`、`docs/`，以及
  四个自研 skill：`dev-workflow`、`herdr-subagent`、`code-review-herdr`、`vault-cdp-testing`）
  指向 `ask-matt`、`code-review`、`domain-modeling`、`grill-with-docs`、`grilling`、`implement`、
  `improve-codebase-architecture`、`prototype`、`research`、`setup-matt-pocock-skills`、`tdd`、
  `triage` 与 `wayfinder`。其余十二个（`codebase-design`、`diagnosing-bugs`、`grill-me`、
  `handoff`、`resolving-merge-conflicts`、`teach`、`to-questionnaire`、`to-spec`、`to-tickets`、
  `wait-what`、`wizard`、`writing-for-agents`）已安装，但这里没有任何文件点名；agent 通过它们的
  描述发现它们。这份清单只是快照——以 `ls .agents/skills` / `npx skills list` 为准。它们被有意
  保留：vendored 文件互相交叉引用（`ask-matt` 路由到其中大多数），删掉一个就会让必须保持原样
  （以便与上游 diff）的文件出现悬空指针。
- **规范位置**：`.agents/skills/<name>/SKILL.md`。共享规范目录的 agent（Pi、Amp、Codex、
  Copilot……）直接发现它；某个 agent 专属的目录（`.claude/skills`、`.cursor/skills`……）
  是指向它的**软链接**，绝不复制。这些目录是本地生成的 CLI 产物、已被 gitignore——
  已提交的 `.agents/skills/` 才是唯一来源。
- **锁文件是审计记录，不是版本锁定**——`skills-lock.json` 记录每个 skill 的来源仓库、
  路径与内容哈希。`npx skills update` / `npx skills experimental_install` 会在重新下载后
  **改写**这些哈希——因此上游变更会以 `skills-lock.json` 的 diff 呈现，而 `.agents/skills/`
  下的本地改动会被静默覆盖。由于没有记录 commit `ref`，重装会解析上游默认分支。
- **第三方内容不参与格式化**：`.prettierignore` 排除了 `.agents/skills/*`（并重新纳入那四个
  仓库自有的 skill）——切勿重新格式化带入的文件，这样以后更新仍然可 diff。Prettier 同时也会读取
  `.gitignore`，因此被它忽略的内容（本检出的本地草稿文件、Obsidian 的每机状态文件）同样会被
  `npm run format:check` 跳过。

在仓库根目录用 skills CLI 管理：

```sh
npx skills@latest list                                                    # 查看已安装
npx skills@latest add mattpocock/skills -a universal -y -s <skill-names>  # 安装 skill
npx skills@latest update                                                  # 按锁文件的来源刷新
```

`-a universal` 才是写入规范目录 `.agents/skills/` 的目标；像 `-a pi` 这样的单 agent 目标
会把 skill 复制到该 agent 自己的（已被 gitignore 的）目录 `.pi/skills/`。安装成功会输出
`→ ./.agents/skills/<name>`。

> **注意**：该目录由 CLI 管理。限定范围的 `npx skills remove`——尤其是 `remove --all`——
> 会连仓库自有的 `dev-workflow`、`herdr-subagent`、`code-review-herdr` 与 `vault-cdp-testing`
> 一起删掉。它们已提交进版本库，`git checkout -- .agents/skills` 可恢复，但切勿盲目执行这些命令。

`/setup-matt-pocock-skills` 会为本仓库记录 issue tracker、triage 标签与文档布局，写入
[`docs/agents/`](agents/)，供需要它们的 skill 使用；本仓库已经运行过，这三个文件与本文件
一起提交。`code-review-herdr` 读取 `docs/agents/issue-tracker.md` 以解析 Spec 轴，
triage 映射则位于 `docs/agents/triage-labels.md` 并由 `AGENTS.md` 指向，运行 `/triage`
时可随时查阅。直接编辑它们即可；只有在切换 tracker 或重新开始时才需再次运行该 skill。

## 排版测量工具（仅开发版）

排版测量工具以**仅开发版**命令的形式提供，发布构建中不包含。

- **开发构建**（`npm run build:dev` / `npm run dev`）会注册 `Debug: Dump Typography Styles` 命令：在**编辑与阅读两种视图**各采样一次当前笔记、计算差异，并写入 vault 根目录的 `.native-slides-debug.json`（无需手动复制控制台输出）。在开启 Slides 模式的 deck 笔记上运行；`example-vault/` 里五个 `typography-sample-*.md` 是它的固定一页采样夹具——请勿改名或删除。
- **发布构建**（`npm run build` / `npm run build:release`）会压缩 `main.js`，并通过 `--define:DEV_MODE=false` + tree-shaking 彻底移除 debug 命令及其支撑代码。发布后执行 `npm run build:dev` 即可恢复开发版产物；提交进仓库的 `main.js` 必须是 `npm run build`（发布版）。

源码已拆分到 `src/` 模块（`types`、`mode`、`deck-service`、`panel`、`panel-drag`、`bar`、`commands`、`settings`、`debug`、`deck`、`createNext`、`deleteSlides`、`move`、`nav`、`capacity`、`capacity-core`、`confirm-delete`、`utils`），`main.ts` 仅作编排入口。

`scripts/` 放的是**不属于插件**、也永远不会随发布产出的开发工具（Release 工作流只发布 `main.js`、`manifest.json` 与 `styles.css`）：

- **`vault-cdp.mjs`** —— 上方「通过 CDP 驱动运行中的 App」里的驱动脚本，也是各检查共用的参数解析 / vault 状态辅助模块。
- **`check-slide-geometry.mjs`**（`npm run check:geometry`）—— 在运行中的 App 里跨字号、主题与窗格宽度测量卡片标题几何，任何漂移都以非零退出码报出（#125 背后的不变量，单测看不到）。
- **`check-slides-chrome.mjs`**（`npm run check:chrome`）—— 在运行中的 App 里断言 Slides 模式声称隐藏的界面元素是**真的**隐藏：核心插件 Backlinks 的文档内面板（`.embedded-backlinks`）在 Slides 模式之外可见，在 Slides 模式内计算值为 `display: none`、盒子高度为 0，退出 Slides 模式后重新出现。若该面板在原生模式下就不在屏幕上，或卡片与 slides 栏未布局，它会失败而不会空过（#141 背后的不变量，CSS 文本断言看不到）。
- **`slide-geometry-snapshot.mjs`**（`npm run check:geometry-snapshot`）—— 导出卡片布局的每一个计算数值（卡片盒子与内边距、标题盒子、每一行、每张图片、Slides 模式隐藏的界面元素、正文光标），或对比两份导出并在超出 `--tolerance` 时报错。
- **`slide-style-snapshot.mjs`**（`npm run check:style-snapshot`）—— **「渲染结果不得移动」的 CSS 改动的主闸门**：导出 Slides 模式渲染出的每个元素的完整计算样式（全部属性，外加 `::before`/`::after` 盒子，覆盖全部七张笔记），或对比两份导出、超出 `--tolerance`（默认 0）即报错。两份导出必须**同一次会话、同一个实例内连续采集** —— 它会固定主题、配色、字号、插件设置与标签栏高度，但紧跟在别人驱动过 App 之后的一次采集仍可能从不同的环境起步。下方的像素检查是后备，不是闸门。
- **`slide-visual-check.mjs`**（`npm run check:visual`）—— 截取确定性的幻灯片截图（固定视口、主题、字号与配色，冻结动画与光标）并逐像素对比两个截图目录，超出 `--maxDiff` 即报错。其 `--diff` 模式需要 `PATH` 上有 **`python3` 与 Pillow** —— 这是仓库里唯一需要它们的地方，其它部分既不会安装也不声明该依赖。**`--tolerance` 只是参考信息，不是闸门**：光栅化在同一棵树上就会抖动（实测：字形边缘 4 个像素、Δ3/255），所以小到安全的容差吸不住它，而大到能吸住它的容差又会把同等大小的真实改动一并藏起来。
