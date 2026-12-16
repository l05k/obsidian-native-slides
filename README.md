# Native Slides — Slides Mode for Deck Notes

**English** | [简体中文](README-zh.md)

> An Obsidian plugin that turns deck notes into **Slides**: an immersive,
> editable (Live Preview) "one screen = one card" view with a slides bar for
> properties and PPT-style navigation — driven by a single frontmatter property.

![Welcome slide in Slides mode](docs/welcome.png)

## Install

Requires Obsidian 1.7.2 or later, on desktop.

- **From the community catalogue**: _Settings → Community plugins → Browse_, search for **Native Slides**, then **Install** and **Enable**.
- **Manually**: download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/l05k/obsidian-native-slides/releases/latest) into `<your vault>/.obsidian/plugins/native-slides/`, then enable **Native Slides** under _Settings → Community plugins_.

## Quick start

1. In a note, add the reserved property `deck: []` to its frontmatter, or run the **Initialize slides with this note** command. The note is now a one-slide deck.
2. Press `Cmd/Ctrl+Shift+E` (**Toggle slides mode**) to enter Slides mode, and again to leave it.
3. Press `Cmd/Ctrl+Shift+N` (**Create next slide**) to add a slide after the current one. The `deck` links are wired for you.
4. Flip with `Cmd/Ctrl+Shift+←/→`, and run **Show slides panel** to see and reorder the whole deck. The panel follows **Slides title**. Hover over a title to see its file path.

To see a finished deck first, open the repository's [`example-vault/`](example-vault/) as a vault, turn on community plugins and enable **Native Slides** there once ([details](docs/usage.md#example-vault)), then read `Welcome.md`.

## Features

- **Slides mode** (deck notes only): an immersive, editable card view, one screen per card, with six style templates and a title you can edit directly. By default the first alias is the title. New slides use timestamp filenames, so different decks can each have a slide called “Contents”.
- **Backlinks** disappear from the bottom of the note during Slides mode and return on exit. Your **Backlinks in document** setting stays unchanged.
- **Native modes untouched**: Source, Live Preview and Reading keep Obsidian's behaviour. Slides mode is the plugin's only surface.
- **One property, `deck`**: each slide links to the next, so the chain is the deck. Page numbers are computed, never stored.
- **Slides bar**: configurable property columns, ◀ ▶ buttons and the page number.
- **Return to presentation** resumes the slide you left when you followed a link out of Slides mode.
- **Slides panel**: a sidebar list of the whole deck. Create, drag to reorder, or remove slides while keeping the notes. Deleting files always requires confirmation. Navigation shortcuts work only in Slides mode.
- **Presenting**: park the caret, hide the mouse pointer, and copy a layout-aware prompt for an AI assistant.
- **Context-aware commands**: each command appears in the palette only where it applies.

The details of every feature, the command table and the settings are in the [usage guide](docs/usage.md).

## Documentation

- **[Usage guide](docs/usage.md)** ([简体中文](docs/usage-zh.md)): every feature, command and setting, the slides panel, the example vault and the known limitations.
- **[Design principles & how it works](docs/design.md)** ([简体中文](docs/design-zh.md)): the four principles behind every change, and the mechanics of Slides mode, the deck chain and the create commands.
- **[Development](docs/development.md)** ([简体中文](docs/development-zh.md)): building, the dev loop, testing in `example-vault/` and the agent skills.
- **[Contributing](CONTRIBUTING.md)** and the **[changelog](CHANGELOG.md)**.

## Known limitations

- **Desktop only.** Mobile is not supported.
- Slides mode applies only to deck notes; every other note stays native.
- Properties come from frontmatter; inline `key:: value` properties are not read.
- A move in the slides panel writes frontmatter, so `Cmd/Ctrl+Z` does not undo it.

The full list is in the [usage guide](docs/usage.md#known-limitations).

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Yuanhui Luo.

## Credits

- **Lecture (jyy) style template**: modeled after the slideshow cards of [jyywiki.cn](https://jyywiki.cn) by [Yanyan Jiang](https://jyywiki.cn/). The card geometry (80vw width, soft shadow, thin bottom rule on headings, disc bullets with constant marker-to-text gap, list item spacing) is adapted from Jiang's lecture notes design.
