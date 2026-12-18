---
name: vault-cdp-testing
description: Verify UI behaviour in a disposable example vault using Docker, Xvfb and guarded CDP.
---

# Vault CDP testing

## Default loop

1. From the checkout root use Node 24. Check the local Docker engine. On macOS prefer `colima status` and `DOCKER_CONTEXT=colima docker info`. See [setup and recovery](../../../docs/development.md#background-ui-tests).
2. Run `npm run test:ui` (on macOS prefix with `DOCKER_CONTEXT=colima`). The runner builds the release, creates a fresh offline container and drives only its example vault through `scripts/vault-cdp.mjs`. It handles the trust dialog there. No desktop setup or reload.
3. Check the exit status and the logged plugin version. Inspect the PNGs and row JSON in the printed `Screenshots:` directory. A failed run may have partial output. Never relax the vault guard or expose the container's CDP port.
4. For a new regression, extend `scripts/test-ui.mjs` using the guarded connection. Create scratch notes inside the disposable vault. Reproduce on the old code, then rerun with the fix. Check the actual visible outcome, including split panes and themes when relevant. Use `npm run verify:ui` for the final pass.

## Optional manual diagnostics

Only for an explicitly requested interactive session in a dedicated example-vault instance. Never attach to the user's usual app. The following host commands are independent of the container.

1. **Confirm the vault and the build.** `node scripts/vault-cdp.mjs state`. Done when `vaultPath` resolves to this checkout’s `example-vault/` and `pluginVersion` matches `package.json` — a window still running an older bundle is the usual first surprise. What fixes it depends on the file: `pluginVersion` reads the plugin's **in-memory** manifest, and `reload` (a plugin disable/enable) re-reads `main.js` and `styles.css` but **not** `manifest.json` — so for a version mismatch, and for any manifest edit, only the command palette's **Reload app without saving** works.
2. **Build the starting state.** Create the deck the check needs (`create-deck`), open its head (`open`), leave Slides mode (it hides the panel), then poll until the panel and the deck the plugin resolves agree. Done when the precondition is **asserted**, not assumed.
3. **Drive and assert.** One check per claim. Read through `app.*` wherever the claim allows it; synthesize input only for the gesture the claim is about. Done when every assertion compares against the **live truth** as well as the UI — after a reorder, that the frontmatter chain matches the panel order — rather than merely that something changed.
4. **Clean up.** Delete the scratch notes, re-check `git status`, and if the plugin's tracked `example-vault/.obsidian/plugins/native-slides/data.json` shows as modified, restore it (`git restore -- <that path>`). Done when nothing of yours is left in the vault.
5. **Report.** Name what was checked, and name any check a throttled window forced onto behaviour or handlers instead of pixels. Done when every claim in the PR body has a check behind it — or is not claimed.

## Rules

- **Never drive the instance the user is working in.** For unattended checks use [the Docker/Xvfb runner](../../../docs/development.md#background-ui-tests) via `npm run test:ui`. It tests the current release build against a disposable copy of the example fixtures. Only the isolated virtual display may accept focus and ignore the empty Electron helper page. Keep the host guard enabled. A background desktop launch can still steal focus.
- **Drive one vault: `example-vault/`.** Port 9333 must expose exactly one page. The guard checks the vault path and focus at connection time and rechecks the path before input. Fix the setup if it refuses.
- **Assert the layout before you click or drag it.** A collapsed sidebar gives every panel entry a `0×0` rect, and `cdp.drag` refuses a layout-less entry rather than clicking whatever sits at those coordinates.
- **Settle before asserting.** `openLinkText`, a frontmatter write and a metadata reindex are asynchronous; reading immediately reads a half-applied state.
- **An environment limit is not a pass.** A throttled window (`requestAnimationFrame` never firing, `Menu` mounting no DOM) changes _how_ you assert — on the handler (a real right-click reaching it, `defaultPrevented`) or on the action behind a menu entry — and you say so in the report.
- **Put a check where its lifetime belongs.** A one-off check answers a question once, so it stays outside the repository (`/tmp/…`), importing the primitives — nothing test-shaped is committed. Add recurring isolated assertions to `scripts/test-ui.mjs`. A separate reusable tool belongs in `scripts/`, in one of two shapes:
  - **An assertion-style check** locks a **named invariant** and exits non-zero on drift (`check-slide-geometry.mjs` is the worked example).
  - **A two-run comparison tool** compares two runs **the caller supplies** instead of asserting a baked-in expected value: capture a baseline from the tree as it stands, make the change, capture again, diff the two (`slide-geometry-snapshot.mjs` for the computed numbers, `slide-visual-check.mjs` for the pixels). It is still a check worth committing — the comparison _is_ the assertion, and it is the only gate that can see a hand-pinned layout, which no unit test can — but its evidence is the pair of runs rather than a number in the source, so the report names both captures and what produced them.

  Either shape must be linted and formatted like the rest of the repository, **runnable by name from `package.json`** (`check:geometry`, `check:geometry-snapshot`, `check:style-snapshot`, `check:visual`), documented in [`docs/development.md`](../../../docs/development.md) (the `scripts/` inventory), and write nothing into the repository — it never ships: the Release workflow publishes only `main.js`, `manifest.json` and `styles.css`.
