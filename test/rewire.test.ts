import { it, expect } from "vitest";
import { validateChain, applyChanges } from "../src/rewire";
const chain = ["a.md", "dir/b.md", "c.md"];
const initial = new Map<string, unknown>([
  ["a.md", ["[[dir/b|Label]]"]],
  ["dir/b.md", "[[c]]"],
  ["c.md", []],
  ["other/b.md", []],
]);
const resolve = (name: string) =>
  name === "b" ? "dir/b.md" : initial.has(name + ".md") ? name + ".md" : undefined;
it("keeps duplicates qualified and drops aliases on a new edge", () => {
  const link = validateChain(chain, initial, resolve);
  expect(link("dir/b.md", "c.md")).toEqual(["[[dir/b]]"]);
  expect(link("c.md", "a.md")).toEqual(["[[c]]"]);
  expect(link(null, "a.md")).toEqual([]);
  expect(() => link("missing.md", "a.md")).toThrow();
});
it.each([
  ["c.md", "[[missing]]"],
  ["c.md", "[[a]]"],
  ["other/b.md", "[[c]]"],
  ["a.md", "[[b]]"],
  ["a.md", ["[[dir/b]]", "[[c]]"]],
  ["a.md", 42],
] as const)("blocks malformed or ambiguous edits at %s (%j)", (path, value) => {
  expect(() => validateChain(chain, new Map(initial).set(path, value), resolve)).toThrow(path);
});
it("ignores unrelated broken decks", () => {
  expect(() =>
    validateChain(chain, new Map(initial).set("other/b.md", "[[missing]]"), resolve),
  ).not.toThrow();
});
it.each([true, false])(
  "rolls back a failed detach, respecting concurrent edits (%s)",
  async (conflict) => {
    const state = new Map(initial);
    const changes = new Map<string, unknown>([
      ["a.md", ["[[c]]"]],
      ["dir/b.md", undefined],
    ]);
    const run = applyChanges(changes, initial, (path, expected, value) => {
      if (path === "dir/b.md") {
        if (conflict) state.set("a.md", "changed");
        throw Error("disk full");
      }
      expect(state.get(path)).toEqual(expected);
      state.set(path, value);
      return Promise.resolve();
    });
    await expect(run).rejects.toThrow(conflict ? "check deck manually: a.md" : "disk full");
    expect(state.get("a.md")).toEqual(conflict ? "changed" : initial.get("a.md"));
  },
);

it("does not generate a bare ambiguous root link", () => {
  const values = new Map(initial).set("b.md", []);
  const link = validateChain(chain, values, (name) => (name === "b" ? "b.md" : resolve(name)));
  expect(() => link("b.md", "a.md")).toThrow("Ambiguous root");
});
