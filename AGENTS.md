# AGENTS.md — Agent Operating Rules

Rules that agents (AI or human) MUST follow when working in this repository. This file is an index: each rule is stated in a few lines, and the procedure lives in the skill it links to. Read that skill before starting the kind of work it covers.

## Rule 1 — Development workflow (CLI-first)

Every change follows **branch → PR → CI → review → merge → cleanup**, driven by CLI tools (the review is skipped for docs-only PRs, Rule 2). Never commit directly to `main`. Update every affected document (`README.md` / `README-zh.md`, `docs/`, `CHANGELOG.md`) in the same commit as the code.

Procedure: [dev-workflow](.agents/skills/dev-workflow/SKILL.md)

## Rule 2 — Review and verify before merging

Follow [dev-workflow §4](.agents/skills/dev-workflow/SKILL.md#4-review-and-verify).
Choose a reviewer or a targeted check that covers the change. Herdr is optional.
Record the evidence, resolve blockers and wait for green CI before squash-merging.
Respect a request to hold. User-requested releases follow Rule 4.
[Prose-only PRs](.agents/skills/dev-workflow/SKILL.md#3a-docs-only-prs-skip-the-review) use the documentation self-check.

### Cleanup after a merge: local is the agent's, remote is the user's

- **Agent**: after a merge, in this order: delete the **local** branch of the PR it just merged with the non-force `git branch -d <branch>`, sync `main`, and close the Herdr panes it spawned for that PR's review. These are normal steps and need no permission.
- **User**: every remote ref, including the merged PR's head branch, plus deleting tags and anything forced. Say which remote branches remain and leave them to the user. Never delete a remote ref, never hand over a command that would, and never use, for example, `git branch -D`, `git tag -d`, `git push --delete` / `-d`, `git push origin :<ref>`, `gh pr merge --delete-branch` or `gh api -X DELETE`.
- **Order matters**: delete the local branch before anything prunes `origin/<branch>`. See [dev-workflow §5](.agents/skills/dev-workflow/SKILL.md#5-after-the-pr-is-merged-delete-the-local-branch-sync-close-the-panes).
- **If a guard refuses one of the agent's steps**, report which branch or pane remains and stop.

This is policy, not a deduction from what a local guard happens to block. Do not route around a refusal.

## Rule 3 — Test in `example-vault/`, never in another vault

Use only this repository’s `example-vault/`. Never open, trust or automate a personal vault.

- Default to `npm run test:ui` for iteration and `npm run verify:ui` for a full local check of UI changes. Pure logic and tooling checks can use `npm run verify` without Docker.
- On macOS run the npm commands directly. They start and stop the dedicated `native-slides` Colima VM. Leave shared engines alone. Docker runs Obsidian with Xvfb against disposable example fixtures. Trust stays inside that container. No host Obsidian, focus changes, host CDP port or manual reload required.
- If Docker fails, diagnose the local engine and report any unverified UI behaviour. Never fall back to launching or attaching to the user's desktop.
- Scratch notes go inside `example-vault/` and are removed afterwards. The `Probe*.md` / `test.md` / `untitled-slides.md` slides and the `tests/typography-*.md` fixtures are not yours to delete.
- Driving the app over CDP is fine, through `scripts/vault-cdp.mjs`, which refuses to connect unless exactly one window holds `example-vault/`. Identify the target by asking the app, not by window title.
- **Never drive the instance the user is working in.** Run captures in a dedicated instance holding only `example-vault/`.

Procedure: [vault-cdp-testing](.agents/skills/vault-cdp-testing/SKILL.md). Mechanism: [docs/development.md](docs/development.md#testing-in-the-example-vault).

## Rule 4 — Agent-managed releases

When the user requests a release, the agent prepares the release PR, completes Rule 2 review and verification, then automatically squash-merges the reviewed commit and publishes the tag. No separate maintainer merge is required. Stop on a requested hold, failed checks or unresolved blockers.

- Tag `main`'s commit, never the release branch tip. Sync `main` first and check `git rev-parse <version>^{commit}` equals `git rev-parse main`.
- Creating and re-pointing a tag is the agent's. Deleting one is the user's.
- Verify the published chain (Release workflow, assets, `manifest.json`, `main.js` byte-identical to a local `build:release`). A merged GitHub release is not the end of a release.

Procedure: [dev-workflow §6](.agents/skills/dev-workflow/SKILL.md#6-releasing)

## Agent skills

`.agents/skills/` holds this repository's own skills (`dev-workflow`, `herdr-subagent`, `code-review-herdr`, `vault-cdp-testing`) and a vendored copy of [mattpocock/skills](https://github.com/mattpocock/skills). Layout, update commands and which vendored skills this repository actually relies on: [docs/development.md](docs/development.md#agent-skills).

- **Issue tracker**: GitHub Issues through the `gh` CLI. [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md)
- **Triage labels**: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. [docs/agents/triage-labels.md](docs/agents/triage-labels.md)
- **Domain docs**: one `CONTEXT.md` and `docs/adr/` at the repo root. [docs/agents/domain.md](docs/agents/domain.md)
