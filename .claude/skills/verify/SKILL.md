---
name: verify
description: Use when running OmniFex's full verification gate — before a commit, before claiming a change is done, or when Greg says "verify", "run the gate", "run the checks".
argument-hint: "[--quick]"
allowed-tools: Bash(bash ${CLAUDE_SKILL_DIR}/scripts/*)
---

# Verify

Run the gate, from the repo root, as one command:

```bash
bash ${CLAUDE_SKILL_DIR}/scripts/verify.sh $ARGUMENTS
```

- Default: `npm run check` → `npm run lint` → `npm run build` → `npm run test:coverage` →
  `npm run coverage:diff` → `npm run test:swift` → `npm run coverage:areas`, stopping at the first
  failure.
- `--quick`: `npm run check` → `npm run lint` → `npm test` → `npm run test:swift`. Fine during
  implementation; use the default before claiming full verification.
- Lint fails on errors only. Warnings (mostly the `any` family) are reported,
  not gated. Fix a new lint error; don't add an `eslint-disable` without a
  `-- reason`.
- It refuses to run on a node other than `.nvmrc`'s major (26): the native
  modules are built for that one ABI.
- Every gate's full output is kept under `/tmp/omnifex-verify/<timestamp>/`.
  Read the log to find a failure; **never re-run to see it again** — re-running
  resamples a flake instead of replaying it. `account-identity.test.ts` is a
  known load-sensitive flake; check that log before calling it a regression.

## Report

- Each gate: PASS or FAIL, with the failing output for a FAIL.
- Diff coverage: at least 80% of the instrumented lines changed since the merge-base with
  `main` (committed and uncommitted) must be covered. A FAIL lists each file's uncovered
  lines; write the missing tests. Only Greg can waive it, in so many words, for a named
  change: then rerun with `OMNIFEX_COVERAGE_DISPENSATION=1` and name the uncovered lines in
  the report. `OMNIFEX_COVERAGE_BASE` picks a base other than `main`.
- Coverage: the `All files` line and the per-area breakdown. Target is 80%
  lines repo-wide, reported, not gated; flag any touched module below it. The per-area numbers
  matter more than the blend, which hides which population is short.
- If a gate cannot run (missing tooling), say exactly which and why. Node 26,
  npm and Xcode's Swift are the requirements.
