import { App, Modal } from "obsidian";

export class ConfirmDeleteModal extends Modal {
  private confirmed = false;

  constructor(
    app: App,
    private names: string[],
    private onConfirm: () => void,
  ) {
    super(app);
  }

  onOpen(): void {
    this.contentEl.empty();
    this.modalEl.addClass("native-slides-confirm-delete");

    const count = this.names.length;
    this.contentEl.createEl("h3", {
      cls: "native-slides-confirm-delete-title",
      text: count === 1 ? "Delete this note?" : `Delete ${count} notes?`,
    });
    this.contentEl
      .createDiv({ cls: "native-slides-confirm-delete-sub" })
      .setText(
        "Obsidian will use your deletion settings. To keep the files, cancel and remove them from the deck instead.",
      );

    const list = this.contentEl.createDiv({ cls: "native-slides-confirm-delete-list" });
    for (const [i, name] of this.names.entries()) {
      const row = list.createDiv({ cls: "native-slides-confirm-delete-row" });
      row.createSpan({ cls: "native-slides-confirm-delete-num" }).setText(String(i + 1));
      row.createSpan({ cls: "native-slides-confirm-delete-name" }).setText(name);
    }
    this.buildActions();
  }

  /** Right-aligned Cancel / Delete button row */
  private buildActions(): void {
    const actions = this.contentEl.createDiv({ cls: "native-slides-confirm-delete-actions" });
    actions.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());
    actions
      .createEl("button", { text: "Delete", cls: "mod-warning" })
      .addEventListener("click", () => {
        this.confirmed = true;
        this.close();
      });
  }

  onClose(): void {
    if (this.confirmed) this.onConfirm();
  }
}
