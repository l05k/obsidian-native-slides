import { describe, expect, it } from "vitest";
import { planCreateNew, planCreateNext, planMakeFirstSlide } from "../src/createNext";

const noNames = new Set<string>();

describe("planCreateNext (v1.0.0 next-only semantics)", () => {
  // ── no next link → append a new last slide ─────────────────────────────

  it("appends a new last slide after a last slide (empty deck list)", () => {
    const plan = planCreateNext({
      currentName: "slide-3",
      currentLinks: [],
      existingNames: noNames,
    })!;
    expect(plan.newName).toBe("slide-3-next");
    expect(plan.newDeckLinks).toEqual([]);
  });

  it("treats a plain note as head-less and appends (core fallback; the UI routes plain notes to Create new slide)", () => {
    const plan = planCreateNext({
      currentName: "my-note",
      currentLinks: [],
      existingNames: noNames,
    })!;
    expect(plan.newName).toBe("my-note-next");
    expect(plan.newDeckLinks).toEqual([]);
  });

  // ── valid next → insert between ────────────────────────────────────────

  it("inserts between the current slide and its valid next", () => {
    const plan = planCreateNext({
      currentName: "slide-2",
      currentLinks: ["[[slide-3]]"],
      existingNames: new Set(["slide-3"]),
    })!;
    expect(plan.newName).toBe("slide-2-next");
    expect(plan.newDeckLinks).toEqual(["[[slide-3]]"]);
  });

  it("preserves the original link text (alias forms) in the new note", () => {
    const plan = planCreateNext({
      currentName: "slide-2",
      currentLinks: ["[[slide-3|Next]]"],
      existingNames: new Set(["slide-3"]),
    })!;
    expect(plan.newDeckLinks).toEqual(["[[slide-3|Next]]"]);
  });

  it("keeps a validated path and alias on insertion", () => {
    const link = "[[other/slide|Next]]";
    expect(
      planCreateNext({
        currentName: "slide",
        currentLinks: [link],
        existingNames: new Set(["slide"]),
      }).newDeckLinks,
    ).toEqual([link]);
  });

  // ── naming collisions ──────────────────────────────────────────────────

  it("dedups the new name against existing note basenames", () => {
    const plan = planCreateNext({
      currentName: "welcome",
      currentLinks: [],
      existingNames: new Set(["welcome-next", "welcome-next-2"]),
    })!;
    expect(plan.newName).toBe("welcome-next-3");
  });
});

describe("planCreateNew (brand-new deck's first page)", () => {
  it("plans a single-slide deck with no rewrites anywhere", () => {
    const plan = planCreateNew({ existingNames: noNames });
    expect(plan.newName).toBe("untitled-slides");
    expect(plan.newDeckLinks).toEqual([]);
  });

  it("dedups the name against existing note basenames", () => {
    const plan = planCreateNew({
      existingNames: new Set(["untitled-slides", "untitled-slides-2"]),
    });
    expect(plan.newName).toBe("untitled-slides-3");
  });
});

describe("planMakeFirstSlide (promote a plain note into a deck's head)", () => {
  it("plans deck: [] for a plain note — nothing else changes", () => {
    expect(planMakeFirstSlide({ alreadyDeck: false })).toEqual({ deck: [] });
  });

  it("refuses a note that already belongs to a deck (no-op)", () => {
    expect(planMakeFirstSlide({ alreadyDeck: true })).toBeNull();
  });
});
