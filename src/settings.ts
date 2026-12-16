import { PluginSettingTab, Setting, type SettingDefinitionItem } from "obsidian";
import type NativeSlidesPlugin from "../main";
import { SLIDES_THEMES, type NativeSlidesSettings } from "./types";

/**
 * Settings tab: toggles the nav buttons, page number, auto-enter and bar
 * visibility. Declarative definitions (Obsidian ≥ 1.13.0, searchable in the
 * settings modal) with an imperative `display()` fallback for older versions.
 */
export class NativeSlidesSettingTab extends PluginSettingTab {
  constructor(private plugin: NativeSlidesPlugin) {
    super(plugin.app, plugin);
  }

  /** Declarative settings (Obsidian ≥ 1.13.0) — searchable by the settings modal. */
  getSettingDefinitions() {
    return [
      {
        name: "Style template",
        desc: "Choose how the slide and bottom bar look in light and dark mode.",
        control: {
          key: "slidesTheme",
          type: "dropdown",
          options: Object.fromEntries(SLIDES_THEMES.map((t) => [t.id, t.label])),
        },
      },
      {
        name: "Center images",
        desc: "Center images on their own line. Turn off to keep small images beside text.",
        control: { key: "imageLayout", type: "toggle" },
      },
      {
        name: "Show slides bar",
        desc: "Show the bottom bar with navigation, page numbers and selected properties.",
        control: { key: "showSlidesBar", type: "toggle" },
      },
      {
        name: "Show previous/next buttons",
        desc: "Add arrows to the bottom bar to move between slides.",
        control: { key: "showNavButtons", type: "toggle" },
      },
      {
        name: "Page number style",
        desc: "Show the current page alone (3), with the total (3 / 10), or hide it.",
        control: {
          key: "pageNumberStyle",
          type: "dropdown",
          options: {
            fraction: "N / Total",
            current: "N",
            none: "None",
          },
        },
      },
      {
        name: "Show progress bar",
        desc: "Show one segment per slide above the bottom bar. Click a segment to jump to that slide.",
        control: { key: "showProgress", type: "toggle" },
      },
      {
        name: "Auto-enter slides mode",
        desc: "Start presenting when you open a deck note. Turn off to open it in the usual editor.",
        control: { key: "autoEnterSlides", type: "toggle" },
      },
      {
        name: "Escape exits slides mode",
        desc: "Press Escape to return to the previous view. While editing a slide title, Escape cancels the edit.",
        control: { key: "escExitsSlides", type: "toggle" },
      },
      {
        name: "Slides title",
        desc: "Enter “aliases” for the first alias (default) or “title” for the title property. Click the slide title to edit either. Enter “filename” to rename the note by editing its title. Other properties are read-only. Leave blank to hide the slide title. The panel uses the filename when no title is available.",
        control: { key: "slidesTitle", type: "text", placeholder: "Property name" },
      },
      {
        name: "Bar properties",
        desc: "Enter property names separated by commas, for example “course, date”. Drag column dividers to resize. Leave blank to hide all properties.",
        control: { key: "barProperties", type: "text", placeholder: "E.g. University, date" },
      },
      {
        name: "Navigation hotkeys",
        desc: "Change the shortcuts for the previous and next slide in hotkey settings.",
        action: () => {
          // Open Obsidian's hotkeys settings page (internal API; ignore failures)
          (
            this.app as unknown as { setting?: { openTabById?: (id: string) => void } }
          ).setting?.openTabById?.("hotkeys");
        },
      },
    ] satisfies SettingDefinitionItem<keyof NativeSlidesSettings>[];
  }

  /** Persist control changes, then refresh the bar so the new setting applies. */
  async setControlValue(key: string, value: unknown): Promise<void> {
    (this.plugin.settings as unknown as Record<string, unknown>)[key] = value;
    await this.plugin.saveSettings();
    this.plugin.refresh();
  }

  /** Imperative fallback for Obsidian < 1.13.0 (not called with definitions present). */
  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    // Keep labels, descriptions and choices identical across Obsidian versions.
    for (const { name, desc, control, action } of this.getSettingDefinitions()) {
      const row = new Setting(containerEl).setName(name).setDesc(desc);
      if (action) {
        row.addButton((button) => button.setButtonText("Open hotkeys settings").onClick(action));
        continue;
      }
      const value = this.plugin.settings[control.key];
      const save = (next: string | boolean) => this.setControlValue(control.key, next);
      switch (control.type) {
        case "toggle":
          row.addToggle((toggle) => toggle.setValue(Boolean(value)).onChange(save));
          break;
        case "dropdown":
          row.addDropdown((dropdown) =>
            dropdown.addOptions(control.options).setValue(String(value)).onChange(save),
          );
          break;
        case "text":
          row.addText((text) =>
            text.setPlaceholder(control.placeholder).setValue(String(value)).onChange(save),
          );
          break;
      }
    }
  }
}
