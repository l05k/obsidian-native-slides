// Runs only inside the disposable Xvfb container. Its filesystem contains a
// fresh example-vault with exactly one community plugin.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { connect, freezeAnimations, sleep } from "./vault-cdp.mjs";

if (
  process.platform !== "linux" ||
  process.env.DISPLAY !== ":99" ||
  process.cwd() !== "/home/node/project"
)
  throw new Error("Run npm run test:ui from the checkout");

const vault = resolve("example-vault");
const profile = "/tmp/slides-profile";
mkdirSync(profile);
writeFileSync(
  profile + "/obsidian.json",
  JSON.stringify({ vaults: { "0123456789abcdef": { path: vault, ts: Date.now(), open: true } } }),
);
writeFileSync(vault + "/.obsidian/community-plugins.json", '["native-slides"]');

const app = spawn(
  "/opt/obsidian/obsidian",
  [
    "--no-sandbox",
    "--log-level=3",
    "--disable-gpu",
    "--lang=en-US",
    "--user-data-dir=" + profile,
    "--remote-debugging-port=9333",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
  { stdio: "ignore" },
);
app.unref();

async function ready() {
  let last;
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    if (app.exitCode !== null || app.signalCode)
      throw new Error("Obsidian exited during startup: " + (app.signalCode ?? app.exitCode));
    let cdp;
    try {
      cdp = await connect();
      const state = await cdp.eval(`(() => {
        const modal = document.querySelector(".modal");
        const title = modal?.querySelector(".modal-title")?.textContent;
        if (title === "Do you trust the author of this vault?") {
          Array.from(modal.querySelectorAll("button"))
            .find(b => b.textContent === "Trust author and enable plugins")?.click();
        }
        return {
          title, ready: app.workspace.layoutReady,
          plugin: app.plugins.plugins["native-slides"]?.manifest.version,
          core: !!app.internalPlugins.plugins.backlink?.enabled
        };
      })()`);
      if (state.ready && state.core && state.plugin && !state.title) {
        await freezeAnimations(cdp);
        console.log("Ready", state);
        return;
      }
      last = JSON.stringify(state);
    } catch (error) {
      last = String(error);
    } finally {
      cdp?.ws.close();
    }
  }
  throw new Error("Obsidian did not become ready: " + last);
}

await ready();

const cdp = await connect();
try {
  await cdp.open("Welcome");
  const canReturn = () =>
    cdp.eval('app.commands.commands["native-slides:ns-return"].checkCallback(true)');
  assert.equal(await canReturn(), false);
  const check = () =>
    cdp.eval('app.commands.commands["native-slides:ns-next"].checkCallback(true)');
  assert.equal(await check(), false);
  const toggle = async () => {
    await cdp.eval('app.plugins.plugins["native-slides"].toggleSlides()');
    await sleep(450);
  };
  await toggle();
  assert.equal(await check(), true);
  await cdp.eval('document.dispatchEvent(new CompositionEvent("compositionstart"))');
  assert.equal(await check(), false);
  await cdp.eval('document.dispatchEvent(new CompositionEvent("compositionend"))');
  assert.equal(await check(), true);
  await toggle();
  await cdp.eval(`(async()=>{
 const file=await app.vault.create("Safety.md",'---\\ndeck: ["[[Safety B]]"]\\ntitle: Compatibility\\naliases: [First, Keep]\\n---\\n# 中文 Markdown\\n- item\\n    - nested\\n        - Production ready by formal verification, model checking, deterministic simulation, fuzzing, and lots of testing.\\n            - deepest long item with enough text to exercise wrapped lines inside narrow panes\\n        - back three ![[demo-image.png|64]]\\n    - back two\\n- back one\\n\\n## Heading\\n$x^2$\\n\\n| A | B |\\n|---|---|\\n| 1 | 2 |\\n\\n![[demo-image.png|80]]\\n');
 await app.vault.create("Safety B.md",'---\\ndeck: ["[[Safety C]]"]\\nkeep: true\\n---\\nBody');
 await app.vault.create("Safety C.md",'---\\ndeck: []\\n---');
 return file.path;
 })()`);
  await cdp.open("Safety");
  await toggle();
  const setTitle = async (key) => {
    await cdp.eval(
      `(()=>{const p=app.plugins.plugins["native-slides"];p.settings.slidesTitle=${JSON.stringify(key)};p.refresh();return true})()`,
    );
  };
  const editTitle = async (before, after, key) => {
    const box = await cdp.eval(`(()=>{
      const input=document.querySelector("input.native-slides-title");
      const r=input.getBoundingClientRect();
      return [input.value,r.x+12,r.y+r.height/2,input.placeholder];
    })()`);
    assert.equal(box[0], before);
    if (!before) assert.equal(box[3], "待定");
    for (const type of ["mousePressed", "mouseReleased"])
      await cdp.send("Input.dispatchMouseEvent", {
        type,
        x: box[1],
        y: box[2],
        button: "left",
        clickCount: 1,
      });
    assert.equal(
      await cdp.eval('document.activeElement.matches("input.native-slides-title")'),
      true,
    );
    await cdp.eval("document.activeElement.select()");
    await cdp.send("Input.insertText", { text: after });
    if (key) {
      for (const type of ["keyDown", "keyUp"])
        await cdp.send("Input.dispatchKeyEvent", {
          type,
          key,
          code: key,
          windowsVirtualKeyCode: key === "Enter" ? 13 : 27,
        });
    } else await cdp.eval("document.activeElement.blur()");
    await sleep(450);
  };
  const properties = () =>
    cdp.eval("app.metadataCache.getFileCache(app.workspace.getActiveFile()).frontmatter");
  await setTitle("aliases");
  await editTitle("First", "取消", "Escape");
  assert.equal(await check(), true);
  assert.deepEqual((await properties()).aliases, ["First", "Keep"]);
  await editTitle("First", "目录", "Enter");
  assert.deepEqual((await properties()).aliases, ["目录", "Keep"]);
  await setTitle("title");
  await editTitle("Compatibility", "改名");
  assert.equal((await properties()).title, "改名");
  await editTitle("改名", "Compatibility", "Enter");
  assert.deepEqual((await properties()).aliases, ["目录", "Keep"]);
  assert.equal(await cdp.eval("app.workspace.getActiveFile().path"), "Safety.md");
  const split = async () =>
    cdp.eval(`(async()=>{
 const original=app.workspace.activeLeaf;
 const split=app.workspace.getLeaf("split","vertical");
 await split.openFile(app.vault.getAbstractFileByPath("Welcome.md"),{active:false});
 app.workspace.setActiveLeaf(original,{focus:true});
 return true;
 })()`);
  for (const theme of ["default", "kepano", "PKM-er"]) {
    const css = theme === "default" ? "" : readFileSync("/tmp/" + theme + "-theme.css", "utf8");
    await cdp.eval(
      `(()=>{document.querySelector("#test-theme")?.remove();const style=document.createElement("style");style.id="test-theme";style.textContent=${JSON.stringify(css)};document.head.append(style);app.workspace.trigger("css-change");return true})()`,
    );
    for (const width of [1600, 1440, 760]) {
      if (width === 1440) await split();
      if (width === 1600)
        await cdp.eval(
          '(()=>{const plugin=app.plugins.plugins["native-slides"];plugin.settings.slidesTitle="filename";plugin.refresh();return true})()',
        );
      await cdp.assertVault();
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await sleep(500);
      const metrics = await cdp.eval(`(()=>{
 const root=document.querySelector(".workspace-leaf.mod-active .cm-scroller");
 const card=root.querySelector(".cm-content").getBoundingClientRect();
 const pane=root.getBoundingClientRect();
 const body=root.querySelector(".cm-content");
 return [card.width,card.height,card.left-pane.left,pane.right-card.right,body.dataset.slidesTitle,body.innerText.includes("nested")];
 })()`);
      console.log(theme, width, metrics);
      const rows =
        await cdp.eval(`Array.from(document.querySelectorAll(".workspace-leaf.mod-active .cm-line")).map(el=>{
       const s=getComputedStyle(el),r=el.getBoundingClientRect();
       return [el.textContent,r.x,r.y,r.width,r.height,s.paddingBottom,s.lineHeight,s.textIndent,s.paddingInlineStart];
      })`);
      writeFileSync("/tmp/shots/" + theme + width + ".json", JSON.stringify(rows));
      assert.deepEqual(
        rows.slice(4, 7).map((row) => row[5]),
        ["4px", "4px", "4px"],
      );
      assert.equal(rows[8][6], "5.6px");
      const [w, h, l, r, title, nested] = metrics;
      assert.ok(
        w > 200 &&
          h > 100 &&
          l >= -1 &&
          r >= -1 &&
          Math.abs(l - r) < 24 &&
          (width === 1600 || title === "Compatibility") &&
          nested,
      );
      // Compare actual text and bullet positions across third-level siblings.
      const [starts, imageStarts, bulletDelta, embedWidth] = await cdp.eval(`(()=>{
        const [plain,withImage]=document.querySelectorAll(".workspace-leaf.mod-active .HyperMD-list-line-3");
        const bullet=row=>row.querySelector(".list-bullet").getBoundingClientRect().left;
        const positions=(row,word)=>{
          const nodes=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
          let text;
          while(text=nodes.nextNode()) if(text.nodeValue.includes(word)) break;
          const range=document.createRange();
          range.selectNodeContents(text);
          return Array.from(range.getClientRects(),r=>r.left);
        };
        return [positions(plain,"Production"),positions(withImage,"back three"),
          bullet(withImage)-bullet(plain),withImage.querySelector(".image-embed img").getBoundingClientRect().width];
      })()`);
      console.log("List positions", theme, width, starts, imageStarts, bulletDelta);
      if (width !== 1600) assert.ok(starts.length > 1);
      assert.ok(starts.length && imageStarts.length);
      assert.ok([...starts, ...imageStarts].every((x) => Math.abs(x - starts[0]) <= 1));
      assert.ok(Math.abs(bulletDelta) <= 1);
      assert.equal(embedWidth, 64);
      const [offset, imageWidth] = await cdp.eval(`(()=>{
        const card=document.querySelector(".workspace-leaf.mod-active .cm-content");
        const image=card.querySelector(".cm-line:not(.HyperMD-list-line) .image-embed img").getBoundingClientRect();
        const bounds=card.getBoundingClientRect();
        return [(image.left+image.right-bounds.left-bounds.right)/2,image.width];
      })()`);
      assert.ok(Math.abs(offset) <= 1, `${theme} ${width}: image offset ${offset}px`);
      assert.equal(imageWidth, 80);
      if (width !== 1600) {
        const drift = await cdp.eval(`(()=>{
          const input=document.querySelector("input.native-slides-title").getBoundingClientRect();
          const row=document.querySelector(".workspace-leaf.mod-active .cm-line").getBoundingClientRect();
          return [input.left-row.left,input.right-row.right,input.bottom-row.top];
        })()`);
        console.log("Title drift", drift);
        assert.ok(drift.every((n) => Math.abs(n) < 2));
      }
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
      writeFileSync("/tmp/shots/" + theme + width + ".png", Buffer.from(data, "base64"));
      if (width === 1600)
        await cdp.eval(
          '(()=>{const plugin=app.plugins.plugins["native-slides"];plugin.settings.slidesTitle="title";plugin.refresh();return true})()',
        );
    }
    const inline = await cdp.eval(`(()=>{
      const plugin=app.plugins.plugins["native-slides"];
      plugin.settings.imageLayout=false;
      plugin.refresh();
      try {
        const embed=document.querySelector(".workspace-leaf.mod-active .image-embed");
        return [document.body.classList.contains("native-slides-block-images"),getComputedStyle(embed).display];
      } finally {
        plugin.settings.imageLayout=true;
        plugin.refresh();
      }
    })()`);
    assert.equal(inline[0], false);
    if (theme === "default") assert.match(inline[1], /^inline/);
    await cdp.eval(
      'app.workspace.getLeavesOfType("markdown").find(l=>l.view.file?.path==="Welcome.md").detach()',
    );
    await sleep(300);
  }
  await cdp.send("Emulation.clearDeviceMetricsOverride");
  await cdp.eval('document.querySelector("#test-theme").remove()');
  await toggle();
  assert.equal(await check(), false);
  assert.equal(await cdp.eval('document.querySelectorAll("[data-ns-gap]").length'), 0);
  const result = await cdp.eval(`(async()=>{
 const service=app.plugins.plugins["native-slides"].deckService;
 const a=app.workspace.getActiveFile();
 const b=app.vault.getAbstractFileByPath("Safety B.md");
 const result=await service.executeDeleteSlides(service.compute(a).chain,new Set([b.path]),a.path,false);
 return [!!result,await app.vault.read(a),await app.vault.read(b)];
 })()`);
  assert.equal(result[0], true);
  assert.match(result[1], /Safety C/);
  assert.doesNotMatch(result[2], /deck:/);
  assert.match(result[2], /keep: true/);
  assert.match(result[2], /Body/);
  await sleep(500);
  const moved = await cdp.eval(`(async()=>{
 const service=app.plugins.plugins["native-slides"].deckService;
 const a=app.workspace.getActiveFile();
 const chain=service.compute(a).chain;
 if(chain.join()!=="Safety.md,Safety C.md")return false;
 return service.executeMove({chain:[chain[1],chain[0]],rewrites:[{path:chain[1],nextPath:chain[0]},{path:chain[0],nextPath:null}]},chain);
 })()`);
  assert.equal(moved, true);
  await sleep(500);
  assert.deepEqual(
    await cdp.eval(
      'app.plugins.plugins["native-slides"].deckService.compute(app.workspace.getActiveFile()).chain',
    ),
    ["Safety C.md", "Safety.md"],
  );
  const inserted = await cdp.eval(`(async()=>{
 const service=app.plugins.plugins["native-slides"].deckService;
 const c=app.vault.getAbstractFileByPath("Safety C.md");
 await service.executeCreateNext(c,false);
 const note=app.vault.getMarkdownFiles().find(f=>/^\\d{14}$/.test(f.basename));
 return [await app.vault.read(c),await app.vault.read(note),note.basename];
 })()`);
  assert.ok(inserted[0].includes(inserted[2]));
  assert.match(inserted[1], /\[\[Safety\]\]/);
  assert.doesNotMatch(inserted[1], /待定|aliases:/);
  assert.equal(await canReturn(), false);
  await cdp.open("Make it yours");
  await toggle();
  await cdp.open("Safety B");
  assert.equal(await check(), false);
  assert.equal(await canReturn(), true);
  await cdp.eval('app.commands.executeCommandById("native-slides:ns-return")');
  await sleep(650);
  assert.deepEqual(
    await cdp.eval(
      '[app.workspace.getActiveFile().path,document.querySelector(".native-slides-page")?.textContent]',
    ),
    ["Make it yours.md", "2"],
  );
  assert.equal(await check(), true);
  assert.equal(await canReturn(), false);
  await toggle();
  await cdp.open("Welcome");
  assert.equal(await canReturn(), false);

  // Leave the middle of the scratch deck, detach it, and resume at its successor.
  await cdp.open(inserted[2]);
  await toggle();
  await cdp.open("Safety B");
  assert.equal(await canReturn(), true);
  assert.equal(
    await cdp.eval(`(async()=>{
    const service=app.plugins.plugins["native-slides"].deckService;
    const file=app.vault.getFileByPath(${JSON.stringify(inserted[2] + ".md")});
    return !!await service.executeDeleteSlides(service.compute(file).chain,new Set([file.path]),null,false);
  })()`),
    true,
  );
  await sleep(500);
  await cdp.eval('app.commands.executeCommandById("native-slides:ns-return")');
  await sleep(650);
  assert.equal(await cdp.eval("app.workspace.getActiveFile().path"), "Safety.md");
  assert.equal(await check(), true);
  await toggle();
  await setTitle("aliases");
  await cdp.eval('app.plugins.plugins["native-slides"].deckService.executeCreateNew()');
  await sleep(500);
  assert.match(await cdp.eval("app.workspace.getActiveFile().basename"), /^\d{14}$/);
  await toggle();
  assert.equal((await properties()).aliases, undefined);
  await editTitle("", "目录", "Enter");
  assert.deepEqual((await properties()).aliases, ["目录"]);
  assert.deepEqual((await properties()).deck, []);
  const first = await cdp.eval("app.workspace.getActiveFile().path");
  await cdp.eval(`(()=>{
    const input=document.querySelector("input.native-slides-title");
    input.focus();
    input.select();
    return true;
  })()`);
  await cdp.send("Input.insertText", { text: "第二套目录" });
  await cdp.open("Safety");
  assert.deepEqual((await properties()).aliases, ["目录", "Keep"]);
  assert.deepEqual(
    await cdp.eval(`app.metadataCache.getCache(${JSON.stringify(first)}).frontmatter.aliases`),
    ["第二套目录"],
  );
  await toggle();
  await cdp.eval('app.plugins.plugins["native-slides"].activateSlidesPanel()');
  await sleep(350);
  assert.deepEqual(await cdp.order(), ["Safety C", "目录"]);
  const changeSource = (key) =>
    cdp.eval(
      `app.setting.pluginTabs.find(tab=>tab.id==="native-slides").setControlValue("slidesTitle",${JSON.stringify(key)})`,
    );
  await changeSource("title");
  assert.deepEqual(await cdp.order(), ["Safety C", "Compatibility"]);
  await changeSource("");
  assert.deepEqual(await cdp.order(), ["Safety C", "Safety"]);
  await changeSource("aliases");
  await cdp.eval(
    'app.fileManager.processFrontMatter(app.vault.getFileByPath("Safety C.md"), fm=>{fm.aliases=["目录"]})',
  );
  await sleep(450);
  assert.deepEqual(await cdp.order(), ["目录", "目录"]);
  assert.deepEqual(
    await cdp.eval(
      'Array.from(document.querySelectorAll(".native-slides-panel-item"),el=>el.title)',
    ),
    ["Safety C.md", "Safety.md"],
  );
  await cdp.open("Safety");
  await toggle();
  await editTitle("目录", "新版目录", "Enter");
  assert.deepEqual(await cdp.order(), ["目录", "新版目录"]);
  await toggle();
  await changeSource("title");
  console.log("Panel sync passed");
  await cdp.eval('app.workspace.getLeavesOfType("native-slides-panel")[0].detach();true');
  await sleep(500);
  assert.deepEqual(await cdp.order(), []);
  console.log("Panel closed");
  await cdp.eval("app.workspace.rightSplit.collapse();true");
  await cdp.open("Welcome");
} finally {
  cdp.ws.close();
}

console.log("Checking backlinks");
process.argv.push("--out", "/tmp/shots");
await import("./check-slides-chrome.mjs");
