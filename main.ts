/**
 * native-slides — a "Slides mode" for Obsidian deck notes
 *
 * One reserved frontmatter key, `deck` (a single markdown link to the next
 * slide — next-only semantics, no overview page since v1.0.0), drives
 * prev/next navigation and auto-computed page numbers. A deck note can be
 * entered into **Slides mode** — an immersive, editable (Live Preview) view
 * with a slides bar showing properties, navigation and the page number.
 *
 * Native Obsidian modes (Source / default Live Preview / Reading view) are
 * left completely untouched: no status-bar hiding, no slides bar, no
 * fullscreen, no styling. Slides mode is the plugin's only surface.
 *
 * This file is the entry point and a thin orchestration layer; the logic
 * lives in `src/`:
 *   - src/types.ts        settings shape + defaults + reserved `deck` key
 *   - src/mode.ts         view mode / frontmatter helpers (pure, `App`-based)
 *   - src/deck-service.ts deck chain resolution + "create next slide" glue
 *   - src/bar.ts          bar DOM helpers (create / buttons / tab-bar measure)
 *   - src/panel.ts        slides sidebar panel (deck slide list)
 *   - src/commands.ts     command registration (dev-gated debug command)
 *   - src/settings.ts     settings tab
 *   - src/debug.ts        typography measurement tooling (dev builds only)
 *   - src/deck.ts         pure deck core (with src/createNext.ts)
 *   - src/nav.ts          pure navigation core (queue + session chain)
 *   - src/move.ts         pure "move slides" core (rewires the next links)
 *   - src/panel-drag.ts   the drag-to-move gesture behind the slides panel
 */

import { MarkdownView, Notice, Plugin, TFile } from "obsidian";
import { createBar, navButton, syncTabBarHeight } from "./src/bar";
import { registerCommands } from "./src/commands";
import { DeckService } from "./src/deck-service";
import { formatValue, deckFromHead, type DeckInfo } from "./src/deck";
import { NavSession, PresentationReturn, sessionDeck } from "./src/nav";
import { activeFrontmatter, currentMode, frontmatterOf, isLivePreview } from "./src/mode";
import { SlidesPanelView, SLIDES_PANEL_VIEW } from "./src/panel";
import { NativeSlidesSettingTab } from "./src/settings";
import { titleText } from "./src/title";
import { SlideTitle } from "./src/title-input";
import {
  loadPreferences,
  DECK_KEY,
  DEFAULT_SETTINGS,
  SLIDES_THEMES,
  type NativeSlidesSettings,
} from "./src/types";
import { SlideSpacing, slideSpacing } from "./src/spacing";
import { clearChildren } from "./src/utils";

export default class NativeSlidesPlugin extends Plugin {
  /** The slides bar DOM element */
  bar: HTMLElement | null = null;
  /** Deck chain resolution + "create next slide" glue */
  deckService!: DeckService;
  /** Plugin settings */
  settings: NativeSlidesSettings = { ...DEFAULT_SETTINGS };

  /** Whether Slides mode is currently active (session state, not persisted) */
  private slidesMode = false;
  private titleInput = new SlideTitle();
  private spacing = new SlideSpacing();
  /** View mode to restore when leaving Slides mode ("preview" | "source") */
  private exitMode: "preview" | "source" = "source";
  /** Whether the exit view was Source mode (true) vs Live Preview (false) */
  private exitSource = false;
  /** Last note auto-entered into Slides mode (prevents re-entering after manual exit) */
  private autoEnteredPath = "";
  /** Last refresh key ("path|mode") to avoid pointless re-renders */
  private lastKey = "";
  /** Last measured tab-bar height (px) — cached while the slides bar is hidden */
  private tabBarHeight = 0;
  /** Queue behind prev / next / jump — see src/nav.ts (issue #110) */
  private nav!: NavSession;
  readonly presentation = new PresentationReturn();

  /** Whether the mouse pointer is hidden for presenting (session state) */
  pointerHidden = false;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.registerEditorExtension(slideSpacing);
    this.deckService = new DeckService(this.app);
    this.nav = new NavSession({
      resolve: (path, head) => this.deckWithHead(path, head),
      open: async (target, from) => {
        if (!this.slidesMode) await this.enterSlides();
        await this.app.workspace.openLinkText(target, from);
      },
      activePath: () => this.app.workspace.getActiveFile()?.path ?? null,
    });
    this.addSettingTab(new NativeSlidesSettingTab(this));

    // ── 1. Refresh on "current note / view changed" events ──────────────
    this.registerEvent(
      this.app.workspace.on("file-open", () => {
        this.maybeAutoEnterSlides();
        this.refresh();
      }),
    );
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.refresh()));
    this.registerEvent(this.app.workspace.on("layout-change", () => this.refresh()));
    // Refresh when the note content (including frontmatter) changes / saves
    this.registerEvent(
      this.app.metadataCache.on("changed", (file: TFile) => {
        if (file === this.app.workspace.getActiveFile()) this.refresh();
      }),
    );

    // ── 2. Fallback timer: edit↔reading toggles may fire no standard event ──
    this.registerInterval(
      window.setInterval(() => {
        const file = this.app.workspace.getActiveFile();
        const key = file ? `${file.path}|${currentMode(this.app)}` : "";
        if (key !== this.lastKey) {
          this.lastKey = key;
          this.refresh();
        }
      }, 500),
    );

    // ── 3. Commands ─────────────────────────────────────────────────────
    registerCommands(this);

    // ── 3b. Slides sidebar panel (deck overview, replaces the old overview page) ──
    this.registerView(SLIDES_PANEL_VIEW, (leaf) => new SlidesPanelView(this, leaf));
    this.addRibbonIcon("presentation", "Show slides panel", () => {
      void this.activateSlidesPanel();
    });

    // ── 4. Pin the Slides editor to one screen ───────────────────────────
    // CSS `overflow: hidden` blocks the wheel, but native drag-select
    // autoscroll and CodeMirror's programmatic scrollIntoView still move the
    // scroller. This capture-phase listener resets any scroll inside the
    // active markdown view back to the top while Slides mode is active.
    this.registerDomEvent(
      document,
      "scroll",
      (evt) => {
        if (!document.body.classList.contains("native-slides-mode")) return;
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view) return;
        const el = evt.target;
        if (
          el instanceof HTMLElement &&
          !el.matches(".native-slides-title") &&
          view.contentEl.contains(el)
        ) {
          if (el.scrollTop !== 0) el.scrollTop = 0;
          if (el.scrollLeft !== 0) el.scrollLeft = 0;
        }
      },
      { capture: true },
    );

    // ── 5. Escape key exits Slides mode ─────────────────────────────────
    this.registerDomEvent(document, "keydown", (evt: KeyboardEvent) => {
      if (
        !evt.isComposing &&
        evt.key === "Escape" &&
        this.slidesMode &&
        this.settings.escExitsSlides
      ) {
        this.exitSlides();
      }
    });

    // ── 6. Create the slides bar and do the first render ────────────────
    this.bar = createBar();
    document.body.appendChild(this.bar);
    this.refresh();
  }

  onunload(): void {
    this.titleInput.clear();
    this.spacing.attach(null);
    this.bar?.remove();
    this.bar = null;
    document.body.classList.remove("native-slides-mode");
    document.body.classList.remove("native-slides-pointer-hidden");
    document.body.classList.remove("native-slides-block-images");
    this.removeThemeClasses();
  }

  // ── Settings ──────────────────────────────────────────────────────────

  async loadSettings(): Promise<void> {
    const data = (await this.loadData()) as Partial<NativeSlidesSettings> | null;
    this.settings = loadPreferences(data);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  // ── Slides mode ───────────────────────────────────────────────────────

  /** Whether the active note is a deck note (has a `deck` property) */
  private isDeckNote(file: TFile | null): boolean {
    if (!file) return false;
    const fm = frontmatterOf(this.app, file);
    return fm !== null && DECK_KEY in fm;
  }

  /** Remove every `native-slides-theme-*` class from <body> */
  private removeThemeClasses(): void {
    for (const cls of Array.from(document.body.classList)) {
      if (cls.startsWith("native-slides-theme-")) document.body.classList.remove(cls);
    }
  }

  /**
   * Keep the single `native-slides-theme-<id>` body class in sync with the
   * `slidesTheme` setting — the style templates in styles.css hook off it.
   * Unknown ids (e.g. after a downgrade) fall back to the default theme.
   */
  private applyThemeClass(): void {
    const id = SLIDES_THEMES.some((t) => t.id === this.settings.slidesTheme)
      ? this.settings.slidesTheme
      : DEFAULT_SETTINGS.slidesTheme;
    const cls = `native-slides-theme-${id}`;
    for (const c of Array.from(document.body.classList)) {
      if (c.startsWith("native-slides-theme-") && c !== cls) document.body.classList.remove(c);
    }
    document.body.classList.add(cls);
  }

  /**
   * Toggle hiding the mouse pointer window-wide for presenting. Hiding also
   * parks focus (blurs the editor, so the caret disappears); showing leaves
   * focus parked — click slide content to resume editing.
   */
  togglePointer(): void {
    this.pointerHidden = !this.pointerHidden;
    if (this.pointerHidden) {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active !== document.body) active.blur();
    }
    this.refresh();
  }

  /**
   * Keep the `native-slides-pointer-hidden` body class in sync with the
   * presenting state — styles.css turns every cursor invisible while set.
   * Leaving Slides mode always restores the pointer.
   */
  private syncPointerClass(slides: boolean): void {
    document.body.classList.toggle("native-slides-pointer-hidden", slides && this.pointerHidden);
  }

  /**
   * Keep the `native-slides-block-images` body class in sync with the
   * `imageLayout` setting — styles.css's image-layout rules hook off it.
   * The class is only meaningful in Slides mode.
   */
  private syncImageLayoutClass(slides: boolean): void {
    document.body.classList.toggle(
      "native-slides-block-images",
      slides && this.settings.imageLayout,
    );
  }

  private updateInlineTitle(slides: boolean): void {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const file = this.app.workspace.getActiveFile();
    const content = view?.contentEl.querySelector<HTMLElement>(".cm-content");
    this.spacing.attach(slides ? (content ?? null) : null);
    if (!view || !content || !file) return this.titleInput.clear();

    const src = this.settings.slidesTitle.trim();

    // "filename": restyle the native .inline-title into the card title. It
    // stays contenteditable, so editing it renames the note as in Live
    // Preview. The native inline title lives on the markdown-source-view
    // element (a sibling branch of the card), so the styling hook is a
    // view attribute + a brand-new .cm-content attribute that reserves the
    // title's height the same way the pseudo-element version did.
    const nativeTitle = slides && src === "filename";
    const sourceView = view?.contentEl.querySelector<HTMLElement>(".markdown-source-view");
    if (nativeTitle && sourceView) sourceView.setAttribute("data-ns-inline-title", "filename");
    else sourceView?.removeAttribute("data-ns-inline-title");
    content.toggleAttribute("data-slides-title-native", nativeTitle);

    const key = slides && !nativeTitle ? src : "";
    const value = key ? frontmatterOf(this.app, file)?.[key] : null;
    const editable = titleText(key, value);
    const sizer = content.closest<HTMLElement>(".cm-sizer");
    if (editable !== undefined && sizer) {
      this.titleInput.show(view, file, sizer, key, editable);
      content.setAttribute("data-slides-title", editable);
      content.toggleAttribute("data-slides-editable", true);
      return;
    }
    this.titleInput.clear();
    content.removeAttribute("data-slides-editable");
    const text = value == null ? "" : formatValue(value);
    if (text) content.setAttribute("data-slides-title", text);
    else content.removeAttribute("data-slides-title");
  }

  /** Enter Slides mode: record the exit state and force the Live Preview */
  private async enterSlides(): Promise<void> {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (view) {
      const state = view.getState() as { mode?: string; source?: boolean };
      this.exitMode = state.mode === "preview" ? "preview" : "source";
      this.exitSource = state.source === true;
      // Slides mode is always the editable Live Preview
      const next = view.leaf.getViewState();
      next.state = { ...next.state, mode: "source", source: false };
      await view.leaf.setViewState(next, { focus: false });
    }
    this.slidesMode = true;
    this.refresh();
    // Pin the scroller to the top before any frame renders: the view-state
    // change above may restore it to the saved cursor line without firing a
    // scroll event afterwards, so the capture-phase reset below would never
    // run and a long note would open mid-document.
    for (const el of view?.contentEl.querySelectorAll<HTMLElement>(".cm-scroller") ?? []) {
      if (el.scrollTop !== 0) el.scrollTop = 0;
      if (el.scrollLeft !== 0) el.scrollLeft = 0;
    }
  }

  /** Exit Slides mode: restore the view mode recorded at entry */
  private exitSlides(): void {
    this.slidesMode = false;
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (view) {
      const state = view.leaf.getViewState();
      if (this.exitMode === "preview") {
        state.state = { ...state.state, mode: "preview" };
      } else {
        state.state = { ...state.state, mode: "source", source: this.exitSource };
      }
      void view.leaf.setViewState(state, { focus: false });
    }
    this.refresh();
  }

  /** Toggle Slides mode (deck notes only — enforced by the command) */
  toggleSlides(): void {
    if (this.slidesMode) this.exitSlides();
    else void this.enterSlides();
  }

  /**
   * Auto-enter Slides mode for the active note once it has become a deck
   * note — used after a command promotes a plain note into a deck (e.g.
   * "Make this note the first slide"). No-op while Slides mode is already
   * active or the active note is not (yet) a deck note.
   */
  async enterSlidesForActive(): Promise<void> {
    if (this.slidesMode) return;
    const file = this.app.workspace.getActiveFile();
    if (!file || !this.isDeckNote(file)) return;
    await this.enterSlides();
  }

  async returnToPresentation(): Promise<void> {
    const saved = this.presentation.saved;
    if (!saved) return;
    const { vault, workspace } = this.app;
    // Resolve from a surviving member, since the former head may have moved.
    const anchor = saved.chain
      .map((path) => vault.getFileByPath(path))
      .find((file) => this.isDeckNote(file));
    const live = anchor ? this.deckService.compute(anchor) : null;
    const path =
      live &&
      this.presentation.target(
        live.chain.filter((path) => this.isDeckNote(vault.getFileByPath(path))),
      );
    const file = path ? vault.getFileByPath(path) : null;
    if (!file || !live) {
      this.presentation.saved = null;
      new Notice("Native slides: the previous deck is no longer available");
      return;
    }
    try {
      this.nav.setHead(live.chain[0]);
      // Open the verified file directly. A missing path must never create a note.
      this.autoEnteredPath = file.path;
      await workspace.getLeaf(false).openFile(file);
      if (workspace.getActiveFile() !== file) return;
      await this.enterSlidesForActive();
      if (
        workspace.getActiveFile() === file &&
        this.slidesMode &&
        this.presentation.saved === saved
      )
        this.presentation.saved = null;
    } catch (error) {
      new Notice("Native slides: could not return to " + file.path + " (" + String(error) + ")");
    }
  }

  /** Reveal the slides sidebar panel, creating it in the right sidebar if needed */
  async activateSlidesPanel(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(SLIDES_PANEL_VIEW);
    if (existing.length > 0) {
      await this.app.workspace.revealLeaf(existing[0]);
      return;
    }
    const leaf = this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: SLIDES_PANEL_VIEW, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }

  /** Auto-enter Slides mode once per opened deck note when the setting is on */
  private maybeAutoEnterSlides(): void {
    const file = this.app.workspace.getActiveFile();
    if (!file || file.path === this.autoEnteredPath) return;
    this.autoEnteredPath = file.path;
    if (this.settings.autoEnterSlides && this.isDeckNote(file) && !this.slidesMode) {
      void this.enterSlides();
    }
  }

  // ── PPT navigation ────────────────────────────────────────────────────

  /**
   * Resolve a note's deck, preferring the chain head the current navigation
   * session entered (walked live, so edits to the deck are honoured). The bar and
   * the slides panel read this too, so the page number always describes the chain
   * navigation is actually using.
   */
  resolveDeck(file: TFile): DeckInfo | null {
    return this.deckWithHead(file.path, this.nav.rememberedHead);
  }

  /**
   * Re-base the navigation session on a deck head. The slides panel calls this
   * after a move: the session's remembered head may now sit mid-chain, so
   * the bar, the page number and the panel would otherwise describe a
   * truncated deck.
   */
  rememberDeckHead(head: string | null): void {
    this.nav.setHead(head);
  }

  /**
   * Deck for `path`, walked live from `head` while that head still reaches it and
   * resolved afresh (arbitrary head) otherwise.
   */
  private deckWithHead(path: string, head: string | null): DeckInfo | null {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return null;
    return sessionDeck(
      head,
      path,
      (h, p) => {
        const headFile = this.app.vault.getAbstractFileByPath(h);
        if (!(headFile instanceof TFile)) return null;
        return deckFromHead(h, p, (q) => this.deckService.nextLinks(q));
      },
      () => this.deckService.compute(file),
    );
  }

  /** Move one step back/forward along the deck chain (entering Slides mode as needed) */
  async navigate(direction: "prev" | "next"): Promise<void> {
    await this.nav.push({ dir: direction });
  }

  /** Jump to a specific index in the deck chain (progress bar click) */
  async jumpTo(index: number): Promise<void> {
    await this.nav.push({ index });
  }

  // ── Bar rendering ─────────────────────────────────────────────────────

  /**
   * Get column width percentages for the bar properties. Returns an array of
   * percentages (summing to 100) for each property. Loads from settings or
   * defaults to equal distribution.
   */
  private getBarPropertyWidths(count: number): number[] {
    try {
      const stored = JSON.parse(this.settings.barPropertyWidths || "[]") as unknown;
      if (isNumberList(stored, count)) return stored;
    } catch {
      // ignore
    }
    return new Array<number>(count).fill(100 / count);
  }

  /** Save column width percentages to settings */
  private async saveBarPropertyWidths(widths: number[]): Promise<void> {
    this.settings.barPropertyWidths = JSON.stringify(widths);
    await this.saveSettings();
  }

  private panelSource = "";

  /** Decide what the slides bar shows, then re-render it */
  refresh(): void {
    if (!this.bar) return;
    this.applyThemeClass();
    if (this.panelSource !== this.settings.slidesTitle) {
      this.panelSource = this.settings.slidesTitle;
      for (const { view } of this.app.workspace.getLeavesOfType(SLIDES_PANEL_VIEW))
        if (view instanceof SlidesPanelView) view.refreshTitles();
    }

    const file = this.app.workspace.getActiveFile();
    const mode = currentMode(this.app);
    const isCard = this.isDeckNote(file);
    const livePreviewNow = mode === "source" && isLivePreview(this.app);

    // Leaving a deck note, or leaving the Live Preview (e.g. Cmd/Ctrl+E to
    // reading view), ends Slides mode — only the toggle command re-enters it.
    if (this.slidesMode && (!isCard || !livePreviewNow)) {
      this.slidesMode = false;
    }

    // Measure the tab bar while it is still visible (Slides mode hides it
    // below; the last measured value is reused once hidden).
    this.tabBarHeight = syncTabBarHeight(this.tabBarHeight);

    // Slides mode is active only while actually in the editable Live Preview
    const slides = this.slidesMode && isCard && livePreviewNow;
    document.body.classList.toggle("native-slides-mode", slides);
    if (!slides) this.pointerHidden = false; // leaving Slides restores the pointer
    this.syncPointerClass(slides);
    this.syncImageLayoutClass(slides);
    this.updateInlineTitle(slides);

    const deck = slides && file ? this.resolveDeck(file) : null;
    this.presentation.update(file?.path ?? null, deck);
    const barVisible = slides && this.settings.showSlidesBar && !this.settings.barHidden;
    // When bar is hidden, set bottom padding to 0 so the card fills the full
    // window height. When visible, remove the override so CSS falls back to
    // --native-slides-tabbar-height (clears the bar as before).
    if (barVisible) {
      document.documentElement.style.removeProperty("--native-slides-bar-height");
    } else {
      document.documentElement.setCssProps({ "--native-slides-bar-height": "0px" });
    }
    if (!barVisible) {
      this.bar.setCssStyles({ display: "none" });
      return;
    }
    if (!file) return; // barVisible implies a file, but narrow for TypeScript

    const fm = activeFrontmatter(this.app);
    clearChildren(this.bar);

    // ── Left: previous / next buttons (both always shown inside a deck;
    //        the one that cannot move is disabled / light gray) ──
    if (this.settings.showNavButtons && deck) {
      const hasPrev = deck.index > 0;
      const hasNext = deck.index < deck.chain.length - 1;
      const nav = createDiv({ cls: "native-slides-nav" });
      nav.appendChild(navButton("◀", "Previous page", () => void this.navigate("prev"), !hasPrev));
      nav.appendChild(navButton("▶", "Next page", () => void this.navigate("next"), !hasNext));
      this.bar.appendChild(nav);
    }

    // ── Middle: configured property columns with draggable dividers ──
    const propNames = this.settings.barProperties
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (propNames.length > 0 && fm) {
      const entries: [string, string][] = [];
      for (const name of propNames) {
        if (name in fm) {
          const val = fm[name];
          if (val != null) entries.push([name, formatValue(val)]);
        }
      }

      if (entries.length > 0) {
        const container = createDiv({ cls: "native-slides-bar-properties" });

        const widths = this.getBarPropertyWidths(entries.length);

        for (let i = 0; i < entries.length; i++) {
          const [, value] = entries[i];
          const item = createSpan({ cls: "native-slides-bar-prop-item", text: value });
          item.setCssStyles({
            flexBasis: `calc(${widths[i]}% - ${((entries.length - 1) * 4) / entries.length}px)`,
          });
          container.appendChild(item);

          if (i < entries.length - 1) {
            const divider = createDiv({ cls: "native-slides-bar-divider" });
            divider.addEventListener("mousedown", (e) => {
              e.preventDefault();
              const startX = e.clientX;
              const containerWidth = container.clientWidth;
              const initialWidths = [...widths];
              const onMove = (ev: MouseEvent) => {
                const delta = ((ev.clientX - startX) / containerWidth) * 100;
                const newLeft = Math.max(5, initialWidths[i] + delta);
                const newRight = Math.max(5, initialWidths[i + 1] - delta);
                widths[i] = newLeft;
                widths[i + 1] = newRight;
                const items = container.querySelectorAll<HTMLElement>(
                  ".native-slides-bar-prop-item",
                );
                items[i].setCssStyles({
                  flexBasis: `calc(${newLeft}% - ${((entries.length - 1) * 4) / entries.length}px)`,
                });
                items[i + 1].setCssStyles({
                  flexBasis: `calc(${newRight}% - ${((entries.length - 1) * 4) / entries.length}px)`,
                });
              };
              const onUp = () => {
                document.removeEventListener("mousemove", onMove);
                document.removeEventListener("mouseup", onUp);
                document.body.setCssStyles({ cursor: "", userSelect: "" });
                void this.saveBarPropertyWidths(widths);
              };
              document.addEventListener("mousemove", onMove);
              document.addEventListener("mouseup", onUp);
              document.body.setCssStyles({ cursor: "col-resize", userSelect: "none" });
            });
            container.appendChild(divider);
          }
        }

        this.bar.appendChild(container);
      }
    }

    // Broken deck links → warning chip so deck authors spot typos
    const broken = file ? this.deckService.broken(file) : [];
    if (broken.length > 0) {
      const warn = createSpan({
        cls: "native-slides-warn",
        text: "⚠ " + broken.join(", "),
        attr: { title: "Broken deck link(s) — the target note does not exist" },
      });
      this.bar.appendChild(warn);
    }

    // ── Bottom-right: auto-computed page number ──
    if (this.settings.pageNumberStyle !== "none" && deck) {
      // v1.0.0 next-only semantics: chain[0] is the head slide = page 1;
      // total is the full chain length.
      const total = deck.chain.length;
      const page = createSpan({
        cls: "native-slides-page",
        text:
          this.settings.pageNumberStyle === "fraction"
            ? `${deck.index + 1} / ${total}`
            : `${deck.index + 1}`,
      });
      this.bar.appendChild(page);
    }

    // ── Progress indicator: discrete clickable segments at bar top ──
    if (this.settings.showProgress && deck && deck.chain.length > 1) {
      const progress = createDiv({ cls: "native-slides-progress" });
      for (let i = 0; i < deck.chain.length; i++) {
        const state = i < deck.index ? "past" : i === deck.index ? "current" : "future";
        const seg = createDiv({
          cls: `native-slides-progress-seg native-slides-progress-seg--${state}`,
        });
        seg.addEventListener("click", () => void this.jumpTo(i));
        progress.appendChild(seg);
      }
      this.bar.appendChild(progress);
    }

    // Hide the slides bar entirely when it has nothing to display (no properties,
    // and not part of a deck)
    this.bar.setCssStyles({ display: this.bar.childElementCount === 0 ? "none" : "" });
  }
}

/** Whether `value` is an array of exactly `count` numbers (stored bar widths). */
function isNumberList(value: unknown, count: number): value is number[] {
  return (
    Array.isArray(value) && value.length === count && value.every((n) => typeof n === "number")
  );
}
