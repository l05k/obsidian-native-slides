import { describe, expect, it } from "vitest";
import { panelTitle, titleText, writeTitle } from "../src/title";
import { loadPreferences } from "../src/types";

describe("slide title preferences", () => {
  it("migrates an old empty source once and keeps deliberate choices", () => {
    expect(loadPreferences(null).slidesTitle).toBe("aliases");
    const migrated = loadPreferences({ slidesTitle: "" });
    expect(migrated.slidesTitle).toBe("aliases");
    expect(loadPreferences({ ...migrated, slidesTitle: "" }).slidesTitle).toBe("");
    for (const key of ["title", "filename", "course"])
      expect(loadPreferences({ slidesTitle: key }).slidesTitle).toBe(key);
  });
});

describe("editable slide properties", () => {
  it("uses only the first alias and preserves every other field", () => {
    const fm = { aliases: ["Intro", "Index"], title: "Notes", deck: ["[[Next]]"] };
    expect(titleText("aliases", fm.aliases)).toBe("Intro");
    writeTitle(fm, "aliases", "Intro", "目录");
    expect(fm).toEqual({ aliases: ["目录", "Index"], title: "Notes", deck: ["[[Next]]"] });
    writeTitle(fm, "title", "Notes", "Lecture");
    expect(fm.aliases).toEqual(["目录", "Index"]);
    expect(fm.title).toBe("Lecture");
  });
  it("does not write a placeholder and accepts an old scalar alias", () => {
    for (const aliases of [undefined, null, [], "First"]) {
      const fm = { aliases };
      const original = titleText("aliases", aliases);
      expect(original).toBe(aliases === "First" ? "First" : "");
      writeTitle(fm, "aliases", original!, "Title");
      expect(fm.aliases).toEqual(["Title"]);
    }
  });
  it("does not clobber an outside edit or unrelated properties", () => {
    const fm = { aliases: ["Changed", "Keep"], deck: ["[[Next]]"] };
    expect(() => writeTitle(fm, "aliases", "Old", "New")).toThrow();
    expect(() => writeTitle(fm, "deck", "", "New")).toThrow();
    expect(() => writeTitle(fm, "aliases", "Changed", " ")).toThrow();
    expect(fm).toEqual({ aliases: ["Changed", "Keep"], deck: ["[[Next]]"] });
  });
  it("keeps non-text and multiline properties read-only", () => {
    for (const value of [true, 42, ["Title"], "a\nb", {}])
      expect(titleText("title", value)).toBeUndefined();
  });
});

describe("slides panel labels", () => {
  it("uses the first alias, title or custom property", () => {
    expect(panelTitle("aliases", ["目录", "Contents"], "stamp")).toBe("目录");
    expect(panelTitle("title", "Overview", "stamp")).toBe("Overview");
    expect(panelTitle("chapter", 3, "stamp")).toBe("3");
  });
  it("identifies hidden or untitled slides by filename", () => {
    expect(panelTitle("", "unused", "stamp")).toBe("stamp");
    expect(panelTitle("filename", "ignored", "stamp")).toBe("stamp");
    expect(panelTitle("aliases", [], "stamp")).toBe("stamp");
    expect(panelTitle("title", undefined, "stamp")).toBe("stamp");
  });
});
