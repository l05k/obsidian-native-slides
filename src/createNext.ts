/**
 * createNext.ts — Pure "Create Next Slide" / "Create New Slide" planning
 * core for native-slides.
 *
 * Everything in this module is free of Obsidian runtime dependencies so it
 * can be unit tested directly (see test/createNext.test.ts). main.ts adapts
 * the vault (metadataCache, computeDeck) to this pure interface and applies
 * the resulting plan with vault.create() + fileManager.processFrontMatter().
 *
 * v1.0.0 convention — next-only, no overview page: a slide's `deck`
 * property holds at most ONE link (its next slide). planCreateNext decides,
 * for the current deck note:
 *   - the name of the new slide file (collision-aware),
 *   - the raw `deck` link texts of the new note,
 * planCreateNew plans a brand-new deck's first page (a fresh note that is
 * not part of any deck yet — `deck: []`, no rewrites anywhere).
 * planMakeFirstSlide plans the inverse: promoting an existing plain note
 * into the head of a brand-new deck (`deck: []` written onto the note
 * itself, nothing created or rewritten).
 */

/** Inputs for planning — resolved by the adapter in main.ts */
export interface CreateNextInput {
  /** Basename (without extension) of the current note */
  currentName: string;
  /** Raw `deck` link texts of the current note (extracted, at most one) */
  currentLinks: string[];
  /** Lowercase basenames reserved by existing notes or deck links */
  existingNames: Set<string>;
}

/** The full plan for creating one new slide */
export interface CreateNextResult {
  /** Basename (without extension) of the new slide file */
  newName: string;
  /** Raw `deck` link texts for the new note's frontmatter */
  newDeckLinks: string[];
}

/** The service validates the chain first. Insertion stays in the same
 * folder, so the original next link still resolves from the new note. */
export function planCreateNext(input: CreateNextInput): CreateNextResult {
  const newName = uniqueName(input.currentName + "-next", input.existingNames);
  return {
    newName,
    newDeckLinks: input.currentLinks,
  };
}

/**
 * Plan the creation of a brand-new deck's first page.
 *
 * The new note starts as a single-slide deck (`deck: []`) and nothing else
 * is touched — the note it was launched from stays as-is. Later pages are
 * added with Create Next Slide from inside the deck.
 */
export function planCreateNew(input: { existingNames: Set<string> }): CreateNextResult {
  return {
    newName: uniqueName("untitled-slides", input.existingNames),
    newDeckLinks: [],
  };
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

/** First free name in the family `base`, `base-2`, `base-3`, … */
function uniqueName(base: string, existing: Set<string>): string {
  if (!existing.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base}-${i}`;
    if (!existing.has(candidate.toLowerCase())) return candidate;
  }
}
