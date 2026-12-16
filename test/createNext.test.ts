import { describe, expect, it } from "vitest";
import { planSlide, planMakeFirstSlide } from "../src/createNext";

describe("planSlide", () => {
  const now = new Date(2026, 0, 2, 3, 4, 5);
  it("refuses a reserved timestamp without adding a suffix", () => {
    expect(() => planSlide(now, new Set(["20260102030405"]))).toThrow(/reserved/);
  });
  it("uses local time down to seconds for a new deck", () => {
    expect(planSlide(now, new Set())).toEqual({ newName: "20260102030405", newDeckLinks: [] });
  });
  it("preserves the exact successor link", () => {
    const links = ["[[other/slide|Next]]"];
    expect(planSlide(now, new Set(), links)).toEqual({
      newName: "20260102030405",
      newDeckLinks: links,
    });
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
