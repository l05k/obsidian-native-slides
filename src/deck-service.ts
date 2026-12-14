import { App, Notice, TFile } from "obsidian";
import {
  planCreateNew as planNew,
  planCreateNext as plan,
  planMakeFirstSlide as planFirst,
  type CreateNextResult,
} from "./createNext";
import { computeDeck, extractLinks, extractRawLinks, type DeckInfo } from "./deck";
import { pickLandingPath, planDeleteSlides } from "./deleteSlides";
import { frontmatterOf } from "./mode";
import type { MovePlan } from "./move";
import { validateChain, applyChanges } from "./rewire";
import { DECK_KEY } from "./types";

/** Result of a Delete slides run */
export interface DeleteSlidesResult {
  /** Paths actually moved to the trash */
  trashed: string[];
  /** Where the editor should land afterwards (null = keep current note) */
  landingPath: string | null;
}

/** Deck chain resolution + "Create Next Slide" glue (wraps the pure core). */
export class DeckService {
  constructor(private app: App) {}

  /**
   * Whether the note belongs to a deck: it holds a `deck` property (even
   * empty — a fresh single slide) or some other slide declares it as its
   * next slide.
   */
  isMember(file: TFile): boolean {
    const fm = frontmatterOf(this.app, file);
    return (fm !== null && DECK_KEY in fm) || this.prevOf(file.path) !== undefined;
  }

  /** Resolve the current note's position inside its deck (null when not a member) */
  compute(file: TFile): DeckInfo | null {
    if (!this.isMember(file)) return null;
    return computeDeck(
      file.path,
      (path) => this.linkPaths(path),
      (path) => this.prevOf(path),
    );
  }

  /** Resolved next-slide paths of the note at `path` ([] when none, or the link is broken) */
  nextLinks(path: string): string[] {
    return this.linkPaths(path);
  }

  /** Resolve the `deck` property of a note into real note paths (max one) */
  private linkPaths(path: string): string[] {
    const f = this.app.vault.getAbstractFileByPath(path);
    if (!(f instanceof TFile)) return [];
    const fm = frontmatterOf(this.app, f);
    const names = fm ? extractLinks(fm[DECK_KEY]) : [];
    return names
      .map((name) => this.app.metadataCache.getFirstLinkpathDest(name, path))
      .filter((x): x is TFile => !!x)
      .map((x) => x.path);
  }

  /**
   * The note whose `deck` property points at `path` (the previous slide in
   * the chain). With next-only semantics this backward lookup is the only
   * way to reach the chain head from a middle/last slide.
   */
  private prevOf(path: string): string | undefined {
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (f.path === path) continue;
      if (this.linkPaths(f.path)[0] === path) return f.path;
    }
    return undefined;
  }

  /** Names in the `deck` property that resolve to no note (broken links) */
  broken(file: TFile): string[] {
    const fm = frontmatterOf(this.app, file);
    const names = fm ? extractLinks(fm[DECK_KEY]) : [];
    return names.filter((name) => !this.app.metadataCache.getFirstLinkpathDest(name, file.path));
  }

  /** Do not accidentally repair another deck by creating its missing target. */
  private reservedNames() {
    const names = new Set<string>();
    for (const file of this.app.vault.getMarkdownFiles()) {
      names.add(file.basename.toLowerCase());
      for (const name of extractLinks(frontmatterOf(this.app, file)?.[DECK_KEY], Infinity)) {
        names.add(name.split("/").pop()!.replace(/\.md$/i, "").toLowerCase());
      }
    }
    return names;
  }

  /**
   * Plan a "Create New Slide" run: a brand-new deck's first page in the
   * same folder as the active note, which itself stays untouched.
   */
  planCreateNew(): CreateNextResult {
    const existingNames = this.reservedNames();
    return planNew({ existingNames });
  }

  /** Apply a Create Next Slide plan; open=false keeps the current note in the editor */
  async executeCreateNext(file: TFile, open = true): Promise<void> {
    const currentLinks = extractRawLinks(frontmatterOf(this.app, file)?.[DECK_KEY]);
    const insertion = plan({
      currentName: file.basename,
      currentLinks,
      existingNames: this.reservedNames(),
    });
    await this.applyPlan(file, insertion, dirPrefix(file.parent?.path), open);
  }

  /**
   * Apply a Create New Slide plan. Lands in Obsidian's default new-note
   * location (Settings → Files & links → Default location for new notes);
   * with "same folder as current" configured that is the active note's own
   * folder. Works with no note open at all (blank tab).
   */
  async executeCreateNew(plan: CreateNextResult): Promise<void> {
    const sourcePath = this.app.workspace.getActiveFile()?.path ?? "";
    await this.applyPlan(
      null,
      plan,
      dirPrefix(this.app.fileManager.getNewFileParent(sourcePath)?.path),
    );
  }

  /**
   * Promote the active note into the head of a brand-new deck: add `deck: []`
   * to its frontmatter — content, title, location and every other property
   * stay untouched. Notes that already belong to a deck are left alone.
   * Returns true when the note was converted (the caller may then auto-enter
   * Slides mode), false when it was already a deck member.
   */
  async makeFirstSlide(file: TFile): Promise<boolean> {
    if (planFirst({ alreadyDeck: this.isMember(file) }) === null) return false;
    if (!(await this.edit(() => this.write(file.path, undefined, [])))) return false;
    // Obsidian indexes a saved file asynchronously; the command's auto-enter
    // reads the cache, so hand back only once the new `deck` is visible.
    await this.waitForCachedDeck(file);
    return true;
  }

  /**
   * Wait until the metadata cache reflects the note's `deck` property
   * (best effort — resolves on the property appearing, or after `timeoutMs`).
   */
  private async waitForCachedDeck(file: TFile, timeoutMs = 2000): Promise<void> {
    if (this.hasDeckInCache(file)) return;
    await new Promise<void>((resolve) => {
      const ref = this.app.metadataCache.on("changed", (changed: TFile) => {
        if (changed.path === file.path && this.hasDeckInCache(file)) {
          this.app.metadataCache.offref(ref);
          window.clearTimeout(timer);
          resolve();
        }
      });
      const timer = window.setTimeout(() => {
        this.app.metadataCache.offref(ref);
        resolve();
      }, timeoutMs);
    });
  }

  /** Whether the metadata cache already shows a `deck` property on the note */
  private hasDeckInCache(file: TFile): boolean {
    const fm = frontmatterOf(this.app, file);
    return fm !== null && DECK_KEY in fm;
  }

  private busy = false;

  private async edit(action: () => Promise<void>): Promise<boolean> {
    if (this.busy) {
      new Notice("Native slides: another deck edit is running");
      return false;
    }
    this.busy = true;
    try {
      await action();
      return true;
    } catch (error) {
      new Notice("Native slides: " + String(error), 10000);
      return false;
    } finally {
      this.busy = false;
    }
  }

  private snapshot(chain: string[]) {
    const files = this.app.vault.getMarkdownFiles();
    const values = new Map(files.map((f) => [f.path, frontmatterOf(this.app, f)?.[DECK_KEY]]));
    const link = validateChain(
      chain,
      values,
      (name, path) => this.app.metadataCache.getFirstLinkpathDest(name, path)?.path,
    );
    return { values, link };
  }

  private async write(path: string, expected: unknown, value: unknown) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) throw Error("Missing note: " + path);
    try {
      await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
        if (JSON.stringify(fm[DECK_KEY]) !== JSON.stringify(expected)) throw Error("Deck changed");
        if (value === undefined) delete fm[DECK_KEY];
        else fm[DECK_KEY] = value;
      });
    } catch (error) {
      throw Error(path + ": " + String(error), { cause: error });
    }
  }

  private async applyPlan(
    file: TFile | null,
    plan: CreateNextResult,
    dir: string,
    open = true,
  ): Promise<void> {
    await this.edit(async () => {
      const path = dir + plan.newName + ".md";
      const before = file
        ? this.snapshot(this.compute(file)?.chain ?? []).values.get(file.path)
        : undefined;
      if (
        file &&
        (this.app.vault.getAbstractFileByPath(file.path) !== file ||
          this.app.vault
            .getMarkdownFiles()
            .some((f) => f.basename.toLowerCase() === plan.newName.toLowerCase()))
      )
        throw Error("Unsafe insertion: " + path);
      if (file && /[#[\]|]/.test(plan.newName)) throw Error("Unsafe link: " + path);
      const created = await this.app.vault.create(path, "---\ndeck: []\n---\n");
      if (file) {
        try {
          const { link } = this.snapshot([path]);
          const changes = new Map<string, unknown>();
          if (plan.newDeckLinks.length) changes.set(path, plan.newDeckLinks);
          changes.set(file.path, link(path, file.path));
          await applyChanges(
            changes,
            new Map<string, unknown>([
              [path, []],
              [file.path, before],
            ]),
            (...args) => this.write(...args),
          );
        } catch (error) {
          throw Error(String(error) + "; new note retained: " + path, { cause: error });
        }
      }
      if (open)
        await this.app.workspace.getLeaf(false).openFile(created, { state: { mode: "source" } });
    });
  }

  private async rewire(
    chain: string[],
    rewrites: MovePlan["rewrites"],
    detach = new Set<string>(),
  ) {
    const { values, link } = this.snapshot(chain);
    const changes = new Map<string, unknown>();
    for (const { path, nextPath } of rewrites) changes.set(path, link(nextPath, path));
    for (const path of detach) {
      if (!chain.includes(path)) throw Error("Not in this deck: " + path);
      if (values.get(path) !== undefined) changes.set(path, undefined);
    }
    await applyChanges(changes, values, (...args) => this.write(...args));
  }

  executeMove(plan: MovePlan, chain: string[]): Promise<boolean> {
    return this.edit(() => this.rewire(chain, plan.rewrites));
  }

  async executeDeleteSlides(
    chain: string[],
    paths: Set<string>,
    focusPath: string | null,
    trash: boolean,
  ): Promise<DeleteSlidesResult | null> {
    const trashed: string[] = [];
    const ok = await this.edit(async () => {
      const files = [...paths].map((path) => this.app.vault.getAbstractFileByPath(path));
      await this.rewire(chain, planDeleteSlides(chain, paths), paths);
      if (!trash) return;
      for (const file of files) {
        if (
          !(file instanceof TFile) ||
          !paths.has(file.path) ||
          this.app.vault.getAbstractFileByPath(file.path) !== file
        )
          throw Error("Note changed after removal; check " + [...paths].join(", "));
        try {
          await this.app.fileManager.trashFile(file);
          trashed.push(file.path);
        } catch (error) {
          throw Error("Removed from deck but could not trash " + file.path + ": " + String(error), {
            cause: error,
          });
        }
      }
    });
    return ok ? { trashed, landingPath: pickLandingPath(chain, paths, focusPath) } : null;
  }
}

/** Folder path → trailing-slash prefix ("" for vault root) */
function dirPrefix(path: string | undefined): string {
  if (!path || path === "/") return "";
  return `${path.replace(/\/+$/, "")}/`;
}
