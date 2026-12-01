---
name: omnifex-release
description: Use when Greg asks to cut, ship, build or release a new OmniFex version ("release", "ship it", "cut v0.4.x", "increment the release number", "build it", "commit and push and release"). Outstanding work is committed and pushed automatically as part of the run, and a feature branch is merged into main first. Append `local` to build + verify without publishing.
argument-hint: "[version] [local]"
allowed-tools: Bash(bash ${CLAUDE_SKILL_DIR}/scripts/*)
---

# OmniFex Release

Signed + notarized macOS build, published as `--latest` on GitHub. No CI, no
draft gate: `gh release create --latest` is live the moment it returns and every
running OmniFex offers it on its next check. `local` mode stops after
verification and uploads nothing.

**Iron law: never upload an artifact `scripts/gatekeeper.sh` has not passed.**

**Invoking this skill is Greg's "commit" for the whole run.** It overrides the
"no commits until Greg reviews" rule in his global CLAUDE.md, for this skill
only (Greg, 2026-11-30). Commit and push without waiting: the outstanding
work, the bump, and any fix made during the run to get a gate passing (say
what it was in the report). Secrets still stop the run.

## Preflight (computed when this skill loaded)

```
!`bash ${CLAUDE_SKILL_DIR}/scripts/preflight.sh`
```

Act on it before anything else:

- Any `STATUS:` line → stop and tell Greg which one. Do not start the build.
- `uncommitted > 0` → stage everything, commit on the current branch with a
  conventional-commit message inferred from the diff, no approval step. Stop
  instead if the diff contains secrets (`.env`, tokens, keys).
- Branch not `main` (preflight prints a `merge:` line) → after that commit,
  merge it into main: `git checkout main && git merge --ff-only <branch>`; if
  that refuses, `git merge --no-edit <branch>`. A conflict → `git merge
  --abort` and stop. Once merged, `git branch -d <branch>`. Everything below
  runs on main — `--latest` ships whatever main points at.
- `unpushed > 0`, or anything just merged → `git push origin main`.
- Nothing uncommitted, unpushed or to merge → say so in one line. No empty commit.
- Version: `$ARGUMENTS` if given, else `next patch`. If preflight says the tag
  exists, use the next free patch and say why.

## Runbook

1. **Gates** — `npm run check && npm test && npm run test:swift && npm run build`. All pass or stop.
2. **Release notes** — write the CHANGELOG body for this version to
   `/tmp/changelog-$V.md` with the Write tool (body only: `### Added` /
   `### Changed` / `### Fixed` / `### Removed`, Keep-a-Changelog style,
   summarising the `commits since` list from preflight). Never say installers
   are unsigned; they have been signed since v0.4.135.
3. **README** — open `README.md` and ask, per changelog item: does the Features
   section now describe the app wrongly or incompletely? Fix only what that
   touches, in the section's own voice, no version numbers or "new in". Most
   releases need nothing; report "checked, no change" rather than inventing one.
4. **Bump** — `bash ${CLAUDE_SKILL_DIR}/scripts/bump.sh $V < /tmp/changelog-$V.md`
   (edits `package.json` and `CHANGELOG.md`; refuses an existing tag).
5. **Commit, tag, push** —
   `git add package.json CHANGELOG.md README.md && git commit -m "chore: bump version to $V" && git tag v$V && git push origin main v$V`.
   Include README.md only if step 3 changed it.
6. **Build** — run **in the background** (`run_in_background: true`), then wait
   for the task notification. Do not `sleep`, do not poll with `tail`.
   ```bash
   rm -rf out/make && OMNIFEX_NOTARIZE=1 npm run make > /tmp/release-$V-make.log 2>&1
   ```
   `make` builds the renderer, the daemon bundles and the Swift app, bundles
   Node (`packaging/node-runtime.ts`), signs, then notarizes and staples the
   app and the DMG. Normal duration 10–20 min, mostly the two notary round
   trips. Past 30 min:
   `xcrun notarytool history --keychain-profile omnifex-notary | head -12` —
   `In Progress` means Apple still has it. `OMNIFEX_NOTARIZE=1` is the only
   thing that makes this build shippable; without it the run exits 0 signed
   but never notarized.
7. **Gatekeeper gate** — `bash ${CLAUDE_SKILL_DIR}/scripts/gatekeeper.sh $V`.
   Non-zero exit → do not upload; report the FAIL lines. `local` mode: stop
   after this.
8. **Publish** —
   ```bash
   bash ${CLAUDE_SKILL_DIR}/scripts/release-notes.sh $V
   gh release create v$V "out/make/OmniFex-$V-arm64.dmg" \
     "out/make/zip/darwin/arm64/OmniFex-darwin-arm64-$V.zip" \
     --latest --title "v$V" --notes-file /tmp/release-notes-$V.md
   ```
9. **Confirm** — `bash ${CLAUDE_SKILL_DIR}/scripts/publish-check.sh $V`. This
   reads the same `releases/latest` endpoint the updater polls. It is the only
   post-publish check; `gh release view --json isLatest` does not exist.

## Report

- Release URL and the two artifact paths (local mode: paths only, "nothing uploaded").
- Gatekeeper result as verified output: signed, notarized, stapled, accepted.
- What step 3 did to the README, including "checked, nothing needed".
- Default mode: the release is live for every running OmniFex.

## Don't

- Don't use `--draft`; Greg removed the manual publish click on purpose.
- Don't re-point an existing tag; take the next number.
- Don't fold feature work into the bump commit; preflight commits it separately first.
- Don't rename artifacts without updating the zip pattern in
  `macos/Sources/OmniFexCore/Updater.swift`. The pre-Swift Electron app (one
  other user may still run it) parses the same name and checks
  `Contents/MacOS/OmniFex` + `CFBundleShortVersionString`, which is how it
  installs the Swift app.

Signing setup, identifiers and notary troubleshooting: `reference/signing.md`.
