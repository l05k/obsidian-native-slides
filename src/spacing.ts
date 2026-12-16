import { Prec, RangeSet, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";

const replace = StateEffect.define<DecorationSet>();
export const slideSpacing = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(current, tr) {
    for (const effect of tr.effects) if (effect.is(replace)) return effect.value;
    return current.map(tr.changes);
  },
  // CodeMirror combines line styles in precedence order. Append our pair
  // after the editor's pixel indents without rewriting its DOM.
  provide: (field) => Prec.lowest(EditorView.decorations.from(field)),
});

function gap(row: Element) {
  const next = row.nextElementSibling;
  if (!next) return;
  if (next.matches(".HyperMD-header-1,.HyperMD-header-2") && row.querySelector(":scope > br"))
    return "heading";
  if (
    next.matches(".cm-line") &&
    ((row.matches(".HyperMD-list-line-2") && next.matches(".HyperMD-list-line-1")) ||
      (row.matches(".HyperMD-list-line-3") &&
        !next.matches(".HyperMD-list-line-3,.HyperMD-list-line-4")) ||
      (row.matches(".HyperMD-list-line-4") && !next.matches(".HyperMD-list-line-4")))
  )
    return "list";
}

/** Derive spacing from Live Preview's rendered rows, including folded lists.
 * Let CodeMirror own the attributes so editing cannot discard them. */
function sync(view: EditorView, active: boolean) {
  const current = view.state.field(slideSpacing, false);
  if (!current || (active && !view.contentDOM.isConnected)) return;
  const ranges = [];
  let missingIndent = false;
  if (active) {
    for (const row of view.contentDOM.children) {
      if (!row.matches(".cm-line")) continue;
      const space = gap(row);
      const list = row.matches(
        ".HyperMD-list-line-1,.HyperMD-list-line-2,.HyperMD-list-line-3,.HyperMD-list-line-4",
      );
      if (!space && !list) continue;
      const attributes: Record<string, string> = {};
      if (space) attributes["data-ns-gap"] = space;
      if (list) {
        if (!row.getAttribute("style")?.includes("--ns-list-offset")) missingIndent = true;
        attributes.style =
          "padding-inline-start:var(--ns-list-offset);text-indent:calc(-1 * var(--ns-list-offset))";
      }
      ranges.push(Decoration.line({ attributes }).range(view.posAtDOM(row)));
    }
  }
  const next = Decoration.set(ranges);
  // Reloading frontmatter can replace inline indents without changing
  // the decoration ranges. Reapply those styles through CodeMirror.
  if (missingIndent && current.size) view.dispatch({ effects: replace.of(Decoration.none) });
  if (missingIndent || !RangeSet.eq([current], [next]))
    view.dispatch({ effects: replace.of(next) });
}

export class SlideSpacing {
  private view: EditorView | null = null;
  private observer = new MutationObserver(() => {
    const view = this.view;
    if (!view) return;
    sync(view, true);
    this.observer.takeRecords();
  });
  attach(root: HTMLElement | null) {
    const view = root ? EditorView.findFromDOM(root) : null;
    if (view === this.view) return;
    this.observer.disconnect();
    const old = this.view;
    this.view = view;
    if (old)
      queueMicrotask(() => {
        if (this.view !== old) sync(old, false);
      });
    if (view) {
      this.observer.observe(view.contentDOM, {
        subtree: true,
        childList: true,
        attributeFilter: ["class", "style"],
      });
      queueMicrotask(() => {
        if (view === this.view) sync(view, true);
      });
    }
  }
}
