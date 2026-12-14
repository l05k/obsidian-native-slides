import { resolve } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { connect } from "../scripts/vault-cdp.mjs";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const blank = { type: "page", url: "about:blank" };
const page = { type: "page", webSocketDebuggerUrl: "ws://localhost/mock" };

it.each(
  [[], [page, blank], [page, page], [page, { type: "page" }], [{ type: "page" }]].map((pages) => ({
    pages,
  })),
)("rejects unsafe targets before opening a socket ($pages)", async ({ pages }) => {
  vi.stubEnv("OBSIDIAN_CDP_PORT", undefined);
  vi.stubEnv("NS_XVFB", undefined);
  const fetch = vi.fn(async () => ({ ok: true, json: async () => pages }));
  const socket = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("WebSocket", socket);
  await expect(connect()).rejects.toThrow("one debuggable page");
  expect(fetch).toHaveBeenCalledWith("http://127.0.0.1:9333/json/list");
  expect(socket).not.toHaveBeenCalled();
});

const vault = resolve("example-vault");
it.each([
  ["wrong vault", "/mock/other", false, "outside"],
  ["focused vault", vault, true, "focused"],
  ["background vault", vault, false, null],
])("handles a single %s", async (_, path, focused, refusal) => {
  vi.stubEnv("NS_ALLOW_FOCUSED_WINDOW", undefined);
  vi.stubEnv("NS_XVFB", "1");
  vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => [blank, page] }));
  const close = vi.fn();
  vi.stubGlobal(
    "WebSocket",
    class {
      close = close;
      addEventListener(type, listener) {
        if (type === "open") listener();
        if (type === "message") this.receive = listener;
      }
      send(payload) {
        const { id, params } = JSON.parse(payload);
        const value = params.expression === "document.hasFocus()" ? focused : path;
        this.receive({ data: JSON.stringify({ id, result: { result: { value } } }) });
      }
    },
  );
  if (refusal) {
    await expect(connect()).rejects.toThrow(refusal);
    expect(close).toHaveBeenCalledOnce();
  } else {
    const client = await connect();
    expect(await client.assertVault()).toBe(vault);
    expect(close).not.toHaveBeenCalled();
  }
});
