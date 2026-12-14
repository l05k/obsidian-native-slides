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
  1.6.5（它自己的基线，也就是评分卡上写的版本），而 1.6.5 用的是 Electron 30 —— 所以它会对列表
  几何报出 `css-text-indent`。
- **`check:scanner:css` 里的 `--max-warnings 24` 基线**不是目标：它是 14 个 `!important`
  （#133）、6 个 `:has`（#135）与 4 个 `text-indent`（#134）之和，也就是三个已登记的后继 issue。
  这 14 个并非同一个原因，所以「它在对抗 Obsidian 写的内联样式」是错误的分类：9 个在对抗内联样式
  （卡片的 `padding`、列表缩进），1 个要压过本文件自身的 `!important`（卡片标题的 `padding-top`），
  1 个用来隐藏指针（`cursor`），另外 3 个只在特定主题下才起作用 —— `.cm-line` 的
  `width`/`margin-right` 一对（在 Minimal 下实测为关键，在 Obsidian 自带主题与 Blue Topaz 下无效），
  以及标题的 `margin-inline`，与它竞争的是 Minimal 的
  `margin-inline: var(--content-margin) !important`。**因此只在单一主题上跑计算样式探针，会把最后一类
  误报成可移除**，相信之前请先用 `npm run check:style-snapshot` 在两个已安装主题上各跑一次。新增警告会把
  计数推过基线并让 CI 失败。**关闭其中任一 issue 的同一个 PR 里，把这个数字降下来。**
- **`.github/workflows/ci.yml`** 把这两遍检查作为独立的 `scanner` job 运行，让回归在 pull request
  上就被抓到，而不是等到插件商店页面。它刻意**不**并入 `npm run lint` —— 两套规则各自调优，
  而且扫描器那套不是我们能改的。

## 开发循环（重建 + 重载）

先重建，再手动重载：

```sh
npm run dev        # 监听 main.ts，变更时自动重建 main.js
```

编辑 `main.ts` 后，在 Obsidian 里重载插件：按 `Cmd/Ctrl+P` 打开命令面板，搜索 **Reload app without saving** 并执行（该命令默认没有绑定快捷键）。或者，在 _设置 → 第三方插件_ 里关闭再开启 **Native Slides** —— 这会重新读取 `main.js` 与 `styles.css`，因此足以应付改代码或改样式表，但**不包括** `manifest.json`：Obsidian 只在启动时读一次 manifest，所以"改了版本号却看不到效果"（或 manifest 里的任何改动）必须用 **Reload app without saving**。

## 在示例库中测试

**所有行为验证都在 `example-vault/` 里做 —— 绝不用其他库。** 它随仓库一起发布，插件目录里都是指向
仓库根目录的**软链接**（`main.js`、`manifest.json`、`styles.css`），因此永远跑的就是你刚构建的版本。
切勿让 agent、脚本或手工测试去碰存放真实笔记的库。

- **循环**：`npm run build:dev`（改代码时 `npm run dev`）→ 在 Obsidian 里重载插件
  （`Cmd/Ctrl+P` → **Reload app without saving**）→ 验证。见上方「开发循环」。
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

`EXPECTED_VAULT` 就是本仓库的 `example-vault/`。`connect()` 会问遍端口上的每个 page target：匹配数为 0
说明库没打开；**匹配数 >1 说明身份有歧义 —— 停下来，不要挑一个。** 两种情况都中止。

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

**截图要在专用实例里跑，不要用你正在工作的那个。** 两个彼此独立的原因，而且都跟「把窗口提到前台」无关
—— 采集路径里没有任何一步会聚焦或提升 OS 窗口，`Page.bringToFront` 在本机甚至不足以把窗口抬起来
（见下文的三次事故）。

- **输入风险的关键是「哪个窗口」，而不是「是否提升」。** CDP 靠库身份选目标 —— `connect()` 问的是每个
  窗口的 `app.vault.adapter.getBasePath()`，从不看 OS 焦点 —— 所以如果 `example-vault/` 恰好开在用户
  *正在输入*的那个窗口里，`connect()` 会成功（库对、实例错），检查的 `openLinkText` 就会把那个窗口的
  当前笔记换掉。用户的下一记击键于是落进检查刚打开的那篇笔记，而在 `example-vault/` 里那是被跟踪的
  fixture。`tests/typography-sample-media.md` 里多出来的那个回车就是这么来的。
- **可复现性风险是另一回事。** 后台或被遮挡的窗口会被 Chromium 节流，光栅化结果不可复现。

两者由同一个补救办法解决：另起一个只装 `example-vault/` 的 Obsidian，以非前台方式启动并关闭节流。

```sh
open -g -na Obsidian --args \
  --user-data-dir=/tmp/ns-obsidian-profile --remote-debugging-port=9333 \
  --disable-background-timer-throttling --disable-backgrounding-occluded-windows \
  --disable-renderer-backgrounding --disable-features=CalculateNativeWinOcclusion
OBSIDIAN_CDP_PORT=9333 npm run check:visual -- --out /tmp/ns-after
```

首次需要往 `/tmp/ns-obsidian-profile/obsidian.json` 里只写入本库 —— 否则新 profile 会弹出库选择器，
`connect()` 会因为匹配数为 0 而中止。`-g` 管的是**启动**而不是采集：它让 `open` 不激活新实例，因此
它永远不会跑到前台。所有检查脚本都认 `OBSIDIAN_CDP_PORT`，护栏依然生效 —— 只装 `example-vault/` 的
专用实例恰好是一个匹配。`connect()` 还会**拒绝一个报告 `document.hasFocus() === true` 的窗口**
—— 这就是把输入风险从约定变成机制 —— 当人有意要看着检查跑时，用 `NS_ALLOW_FOCUSED_WINDOW=1` 覆盖。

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
  工作流）、`herdr-subagent`（Rule 2 所用的 Herdr 窗格/子代理操作手册）、`code-review-herdr`
  （本仓库对 vendored `code-review` 的 fork：两轴方法相同，但每条轴都在自己的 Herdr 窗格里
  运行——Pi 没有原生 subagent 工具，这正是它需要的——报告收齐后两条轴各自的窗格会被关闭，顶层评审窗格则在其 PR 合并后关闭）与
  `vault-cdp-testing`（行为检查在运行中的 App 里遵循的流程，[Rule 3](../AGENTS.md)）。
  这四个是我们的：随意修改，且仍受 Prettier 约束（ESLint 会跳过整个 `.agents/skills/`）。
- **随仓库带入的 25 个**——来自 [mattpocock/skills](https://github.com/mattpocock/skills) 的
  `engineering` + `productivity`，即 [aihero.dev/skills](https://www.aihero.dev/skills) 列出的两套。
  实验性的 `in-progress` / `misc` skill 有意不装。vendored 的 `code-review` 保持上游原文
  （这样 `npx skills update` 仍可刷新它），而 **Rule 2 用的不是它**：真正跑的是
  `code-review-herdr`。上游有改动时请手工把修复搬进 fork。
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
