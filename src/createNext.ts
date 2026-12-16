/** New decks and inserted slides share a vault-wide local timestamp namespace.
 * A same-folder insertion preserves the original next link verbatim. */
export function planSlide(now: Date, reserved: Set<string>, newDeckLinks: string[] = []) {
  const parts = [
    now.getMonth() + 1,
    now.getDate(),
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
  ];
  const stamp = String(now.getFullYear()) + parts.map((n) => String(n).padStart(2, "0")).join("");
  if (reserved.has(stamp))
    throw Error("Slide name " + stamp + " is reserved. Try again in a second.");
  return { newName: stamp, newDeckLinks };
}

/** A note promoted into the head of a brand-new deck */
export interface MakeFirstSlidePlan {
  /** Raw `deck` link texts for the note's frontmatter (always empty — a single-slide deck) */
  deck: string[];
}

/**
 * Plan a "Make this note the first slide" run — promote the active note
 * into the head of a brand-new deck: its content, title and location stay
 * untouched, and the frontmatter gains `deck: []` (a single-slide deck,
 * the standard "last slide" / solo marker). No rewrites anywhere — later
 * pages are added with Create Next Slide from inside the deck.
 *
 * Notes that already belong to a deck (hold a `deck` property, or are
 * declared as another slide's next) are NOT touched: the plan is null and
 * the command no-ops with a Notice.
 */
export function planMakeFirstSlide(input: { alreadyDeck: boolean }): MakeFirstSlidePlan | null {
  if (input.alreadyDeck) return null;
  return { deck: [] };
}
