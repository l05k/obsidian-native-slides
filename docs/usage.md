# Usage

**English** | [简体中文](usage-zh.md)

The full user guide for Native Slides. The [README](../README.md) has the short tour; this page has the details.

## Decks and the `deck` property

A deck is a chain of notes. One reserved frontmatter property, **`deck`**, holds at most one markdown link: the next slide. The last slide holds an empty list.

```yaml
# A slide: one link = the next slide
deck: ["[[slide-2]]"]
# The last slide: no link
deck: []
```

- **Page numbers are computed** by walking the chain from the head slide, 1-based. The head slide is page 1. No `page-number` property is needed.
- Quote the link in YAML. An unquoted `[[...]]` parses as a nested array. The plugin tolerates it, but the quoted form is the correct one.
- The chain must not contain cycles. A broken link simply ends the chain (or excludes the link).

## Slides mode

Slides mode is an immersive, editable card view of one slide ("one screen = one card"). It applies to deck notes only.

- **Enter and leave** with **Toggle slides mode** (`Mod+Shift+E`). Leaving restores the view you came from (Source, Live Preview or Reading).
- **What it hides**: the ribbon, both sidebars, the tab bar and the core Backlinks plugin's in-document panel.
- **The card** is centered, 80vw wide, capped to the editor pane so it never overflows, and adapts to the theme. Its look is one of **six style templates**: _Lecture (jyy)_ (default), _Dashed outline_, _Paper card_, _Minimal_, _Accent edge_ and _Frosted glass_. Each restyles the card and the slides bar.
- **Card title** shows the first alias by default. Click to edit. Enter or clicking away saves, Escape cancels, and blank input keeps the previous value. A missing title shows “待定” until you enter a value. Editing changes only the first alias, preserving later aliases. With `title` selected, only that property changes. Both leave the filename intact.
- **One screen**: the editor clips to a single screen with no scrolling, and always opens at the top of the note.
- **Backlinks** disappear from the bottom of the note during Slides mode and return on exit. Your **Backlinks in document** setting stays unchanged.
- **Native modes stay untouched.** Source mode, the default Live Preview and Reading view keep Obsidian's behaviour: no status-bar hiding, no slides bar, no fullscreen, no styling. Slides mode is the plugin's only surface, so it coexists with other plugins that modify the reading view.

## The slides bar

The bar at the bottom of Slides mode carries the configured properties, the ◀ ▶ buttons and the page number.

- **Bar properties** (Settings → Bar properties): a comma-separated list such as `series, level, date`. Each value fills an equal-width column; drag the dividers between columns to resize them (widths persist). Empty means no property columns, and missing properties are skipped silently. Column typography matches the page number (both scale with the bar height); columns render muted while the page number stays prominent.
- **Navigation**: flip with ◀ ▶, or with **Previous page** / **Next page** (`Mod+Shift+←/→`, rebindable under Settings → Hotkeys). These commands work only in Slides mode. Both arrows always show; the one that cannot move is disabled and light gray. The page number stays hidden until **Page number style** is set in the settings.
- **Return to presentation** remembers the last slide when a link takes you out of Slides mode. Browse further, then use the command palette to return. The single bookmark lasts until used or the plugin unloads. Escape and manual exits never create one. Reordering preserves the target by note path. If the slide was removed, the closest surviving neighbour wins, preferring the next slide on ties. Bind a shortcut if desired.
- **Broken links**: if a `deck` link points to a note that does not exist, the bar shows a ⚠ warning chip.

## Creating slides

- **Create next slide** (deck notes only, `Mod+Shift+N`) inserts and opens a page after the current one and reconnects the neighbouring slides.
- **Create new slide** starts a separate deck with `deck: []` from a regular note or blank tab. The original note stays unchanged. Both creation commands use local time (`YYYYMMDDHHmmss`) for filenames. If the name already exists or a deck link reserves it, creation stops. Try again a second later.
- **Initialize slides with this note** (notes not in any deck): promotes the active note to the head of a new deck. Content, title and location stay put, and `deck: []` is written to its frontmatter. Slides mode then opens automatically. Use it when you drafted long-form first and now want to present it.

## Presenting

- **No blinking caret**: click the slides bar to move focus out of the editor. Click any slide content to resume editing.
- **Toggle mouse pointer** (`Mod+Shift+M`) hides the pointer window-wide and parks focus. Run it again to restore; leaving Slides mode always restores it.
- **Copy AI agent prompt** (used inside Slides mode; run it elsewhere and it tells you to enter Slides mode first) copies a prompt for an AI assistant: how a deck works (one screen = one card, the `deck` chain, Create new/next slide), then the measured layout of the live view. That covers the real text area, how many lines and latin/CJK characters fit one screen, the line box of each element type (H1/H2/H3, body, bullet, code, first image) — measured on the current note, and derived from the pinned Slides typography where the note has no such element — and capacity examples such as "20 body lines" or "H1 + 19 bullets". It follows the Obsidian UI language. Paste it after your request, for example "For <material>, make slides notes".

## Settings

Settings → Native Slides:

- **Style template** (default _Lecture (jyy)_): the look of the slide card and the slides bar.
- **Center images** (default on): standalone images are centered on the slide and occupy only their own height. Inside a list, images are centered within the indented text area. The bullet and text stay aligned with other items at the same level. Off restores Obsidian's inline behaviour, where a small image and its caption share a row.
- **Show slides bar** (default on): the master toggle for the slides bar.
- **Show previous/next buttons** (default on): the ◀ ▶ buttons on deck notes.
- **Page number style** (default **None**): `N / Total`, `N` or `None` — a new install shows no page number.
- **Show progress bar** (default on): clickable segments at the top of the slides bar, one per slide; click one to jump to that slide.
- **Auto-enter slides mode** (default off): open deck notes straight into Slides mode.
- **Escape exits slides mode** (default on): Escape leaves Slides mode and returns to the view you came from.
- **Slides title** defaults to `aliases`. Upgrading changes a previously empty setting to `aliases` once and preserves explicit sources. Clear the setting after upgrading to hide the title. Editing `filename` renames the note. Only single-line text in the first alias or `title` supports property editing. Other properties are read-only.
- **Bar properties** (default empty): the comma-separated property list for the slides bar, described above.
- **Navigation hotkeys** (informational): the default Previous page / Next page hotkeys, rebindable under Settings → Hotkeys.

On Obsidian 1.13.0 and later every setting is searchable in Settings.

## Commands

| Command                          | Default hotkey                | Available                           |
| -------------------------------- | ----------------------------- | ----------------------------------- |
| Toggle slides mode               | `Mod+Shift+E`                 | deck notes                          |
| Return to presentation           | none                          | after leaving a deck via a link     |
| Previous page / Next page        | `Mod+Shift+←` / `Mod+Shift+→` | Slides mode                         |
| Create next slide                | `Mod+Shift+N`                 | deck notes                          |
| Create new slide                 | none                          | notes not in a deck                 |
| Initialize slides with this note | none                          | notes not in a deck                 |
| Toggle slides bar                | none                          | inside Slides mode                  |
| Toggle mouse pointer             | `Mod+Shift+M`                 | inside Slides mode                  |
| Show slides panel                | none                          | always                              |
| Copy AI agent prompt             | none                          | always (notice outside Slides mode) |

Every hotkey is rebindable under Settings → Hotkeys. Most commands appear in the palette only where they apply, so the Previous page / Next page hotkeys do not shadow the editor's "select to line start/end" shortcuts on plain notes; **Show slides panel** and **Copy AI agent prompt** are always available.

## Slides panel

The panel is a sidebar view that lists every slide of the active note's deck in chain order, numbered. Run **Show slides panel** or click the presentation ribbon icon. Clicking an entry opens that slide. The panel follows **Slides title** and updates when you edit a title or change its source. With `aliases`, only the first alias appears. Missing or hidden titles fall back to the filename in the panel. Hover over matching titles to check their file paths.

**Create, remove and delete.** Right-click for **Create next slide** to insert after that slide without opening the new note. **Remove from deck** reconnects the chain and clears only the selected notes' `deck` property. Files, text and other properties remain. **Delete note** additionally uses Obsidian's configured deletion behavior and always asks you to confirm the file paths.

**Selecting several.** Hold `Cmd/Ctrl` to toggle an entry in or out of the selection (the only way to cancel one), or `Shift` to range-select. A Shift range always includes the slide you are viewing, and the first Shift+click extends from it when nothing was selected. Right-click a selected entry to get **Remove from deck** / **Delete N notes**.

**Move a slide** by dragging its entry. A 2px accent line marks the gap it would land in (above the first entry and below the last one are both included), the dragged entries dim while a copy follows the pointer, and `Escape` cancels. Dragging a selected entry moves the whole selection as one block, keeping the order of the slides you did not pick; dragging an unselected entry moves just that slide and clears the selection. The context menu offers **Move slide up** / **Move slide down** (**Move N slides up/down** for a selection), disabled at the ends of the chain.

A move rewrites the `deck` links of only the slides whose next link changed; every other note keeps its frontmatter byte for byte. The panel, the page number and ◀ ▶ navigation follow immediately. The panel scrolls when the deck is taller than the sidebar, and a drag near its top or bottom edge scrolls it for you.

Two things to know:

- A move writes frontmatter, which **`Cmd/Ctrl+Z` does not undo**. Move the slide back instead.
- Moving needs the panel visible, and Slides mode hides both sidebars. Sorting is an editing-time action.

## Example vault

[`example-vault/`](../example-vault/) is the Obsidian vault to open when you want to try the plugin. It holds a three-page demo deck:

1. `Welcome.md`, the short design-principles intro (no bar properties)
2. `Make it yours.md`, the settings guide (carries `series` / `level` / `date` as the Bar properties demo)
3. `Grow the Deck.md`, the last page (`deck: []`)

File names match the slide titles on the cards. A `demo-image.png` is used by the test notes. `example-vault/tests/` holds `typography-demo.md` (a Markdown kitchen sink) and five `typography-sample-*.md` fixtures that the dev-only `Debug: Dump Typography Styles` command reads; do not rename or remove them.

The plugin folder in the vault holds symlinks to `main.js`, `manifest.json` and `styles.css` at the repository root, so the vault always runs the current build. Symlinks need filesystem support: macOS and Linux work out of the box, and Windows needs Developer Mode. Without them, copy those three files into `example-vault/.obsidian/plugins/native-slides/`. The plugin's demo settings (the _Lecture (jyy)_ template and the `series, level, date` bar properties) are the tracked `data.json` in that folder.

Obsidian's own configuration for the vault (which plugins are enabled, the theme, the font size) is per-machine and not shipped, so on the first open: turn on community plugins under _Settings → Community plugins_ (this switches Restricted mode off), then enable **Native Slides**. The demo look uses a 23 px base font size and hides the ribbon and the view header; set those under _Settings → Appearance_ if you want the same look.

## Known limitations

- **Desktop only.** Mobile is not supported.
- Slides mode applies only to deck notes; every other note stays fully native.
- Properties come from **frontmatter**. Inline `key:: value` properties are not read.
- `deck` is a reserved key. `position` is also reserved and hidden from the slides bar.
- Ordinary editing stays quiet. Explicit insert, move, remove and delete actions stop on broken, cyclic, shared or ambiguous links. Fix the indicated notes first. Use paths for duplicate names. New targets use short wiki links when unique and paths otherwise, without inheriting an unrelated alias.
- Multi-file edits are not atomic. A failed rewire attempts to restore links that still match our writes. Check any paths reported for manual recovery. Newly created files remain. Interrupted deletion can leave some notes detached or already deleted.
