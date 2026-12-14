// Runs only inside the disposable Xvfb container. Its filesystem contains a
// fresh example-vault with exactly one community plugin.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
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

process.argv.push("--out", "/tmp/shots");
await import("./check-slides-chrome.mjs");
