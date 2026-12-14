import { extractLinks } from "./deck";

/** Check only the chain being edited, including incoming links from outside. */
export function validateChain(
  chain: string[],
  values: Map<string, unknown>,
  resolve: (name: string, source: string) => string | undefined,
) {
  const members = new Set(chain);
  if (!chain.length || members.size !== chain.length)
    throw Error("Invalid chain: " + chain.join(", "));
  const names = new Map<string, number>();
  for (const path of values.keys()) {
    const name = basename(path);
    names.set(name, (names.get(name) ?? 0) + 1);
  }
  for (const [path, value] of values) {
    if (members.has(path)) continue;
    for (const name of extractLinks(value, Infinity)) {
      const target = resolve(name, path);
      if (target && members.has(target))
        throw Error("Unexpected predecessor: " + path + " → " + target);
    }
  }
  for (const [i, path] of chain.entries()) {
    if (!values.has(path)) throw Error("Missing file: " + path);
    const value = values.get(path);
    const items = Array.isArray(value) ? value : value == null || value === "" ? [] : [value];
    const [name] = extractLinks(value);
    if (items.length > 1 || (items.length && (!name || typeof items[0] !== "string")))
      throw Error("Invalid deck: " + path);
    const next = name ? resolve(name, path) : undefined;
    if ((name && !next) || next !== chain[i + 1])
      throw Error("Broken, cyclic or changed deck: " + path + " → " + (name ?? "[]"));
    if (name && !name.includes("/") && (names.get(basename(name)) ?? 0) > 1)
      throw Error("Ambiguous link: " + path + " → " + name);
  }
  return (path: string | null, source: string) => {
    if (!path) return [];
    const short = path.slice(0, -3).split("/").pop()!;
    const target = names.get(basename(path)) === 1 ? short : path.slice(0, -3);
    if (names.get(basename(path)) !== 1 && !target.includes("/"))
      throw Error("Ambiguous root link: " + path);
    if (/[#[\]|]/.test(target) || resolve(target, source) !== path)
      throw Error("Cannot link " + source + " → " + path);
    return ["[[" + target + "]]"];
  };
}
function basename(path: string) {
  return path.split("/").pop()!.replace(/\.md$/i, "").toLowerCase();
}

/** Reverse only writes that still contain our value. Never restore a whole note. */
export async function applyChanges(
  changes: Map<string, unknown>,
  before: Map<string, unknown>,
  write: (path: string, expected: unknown, value: unknown) => Promise<void>,
) {
  const done: string[] = [];
  try {
    for (const [path, value] of changes) {
      await write(path, before.get(path), value);
      done.push(path);
    }
  } catch (error) {
    const failed: string[] = [];
    for (const path of done.reverse()) {
      try {
        await write(path, changes.get(path), before.get(path));
      } catch {
        failed.push(path);
      }
    }
    if (failed.length)
      throw Error(String(error) + "; check deck manually: " + failed.join(", "), { cause: error });
    throw error;
  }
}
