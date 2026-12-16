import { Notice, type MarkdownView, type TFile } from "obsidian";
import { writeTitle } from "./title";

/** One input outside CodeMirror. Keep its draft across metadata refreshes. */
export class SlideTitle {
  private current?: { input: HTMLInputElement; file: TFile; key: string };

  clear() {
    const input = this.current?.input;
    this.current = undefined;
    input?.blur();
    input?.remove();
  }

  show(view: MarkdownView, file: TFile, sizer: HTMLElement, key: string, text: string) {
    const current = this.current;
    if (
      current &&
      current.file === file &&
      current.key === key &&
      current.input.parentElement === sizer
    ) {
      if (!current.input.matches(":focus") && !current.input.readOnly) current.input.value = text;
      return;
    }
    this.clear();
    const input = sizer.createEl("input", {
      cls: "native-slides-title",
      type: "text",
      attr: { "aria-label": "Slide title (" + key + ")", placeholder: "待定" },
    });
    this.current = { input, file, key };
    input.value = text;
    let original = text;
    input.onfocus = () => {
      if (!input.readOnly) original = input.value;
    };
    input.onmousedown = (e) => e.stopPropagation();
    input.onkeydown = (e) => {
      if (e.isComposing || (e.key !== "Escape" && e.key !== "Enter")) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") input.value = original;
      input.blur();
    };
    input.onblur = () => {
      if (input.readOnly) return;
      const next = input.value.trim();
      if (!next || next === original || input.value === original) {
        input.value = original;
        return;
      }
      input.value = next;
      input.readOnly = true;
      const expected = original;
      void (async () => {
        try {
          if (view.file === file) await view.save();
          await view.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) =>
            writeTitle(fm, key, expected, next),
          );
          original = next;
        } catch (error) {
          input.value = expected;
          new Notice("Could not save slide title. " + String(error));
        } finally {
          input.readOnly = false;
        }
      })();
    };
  }
}
