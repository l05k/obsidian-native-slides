import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const plugin = "example-vault/.obsidian/plugins/native-slides";

it.each(["main.js", "manifest.json", "styles.css"])(
  "loads %s directly from this checkout",
  (file) => {
    const target = realpathSync(resolve(plugin, file));
    expect(target).toBe(realpathSync(file));
  },
);
