# PR review log (PRs #1 to #50)

**Review date:** 2026-12-19
**Reviewer:** `gpt-5.6-terra`, run headless and read-only:
`kiro-cli chat --model gpt-5.6-terra --no-interactive --trust-tools=read_file`.
Each review began by naming its model as `gpt-5.6-terra`.

**Independence:** BLOCKED. The changes were written in a session on `auto`, so
the authoring model can't be shown to differ from the reviewer. Each review
below is unverified until a human accepts it (see `REVIEW.md`).

## Maintainer PRs

| PR | Change | Result | Disposition |
| --- | --- | --- | --- |
| #1 | Move private planning files out | FAIL | The sync-tool evaluation was deleted. Restated as ADR-0013. |
| #3 | Open-source readiness | 3 FAILs | See "Open follow-ups". The ADR-006 removal is covered by ADR-0002 and ADR-0013. |
| #12 | Ignore `.kiro/specs` | 4 FAILs | Disagree: keeping specs private was a deliberate choice (ADR-0002). The review rule now checks the spec only when present. |
| #14 | Release 0.1.1 | PASS | None needed. |
| #15 | README npm install | FAIL | See "Open follow-ups". |
| #16 | Idempotent release step | PASS | None needed. |
| #37 | `has import` and philosophy | FAIL | Terminal escape injection fixed in #49. |
| #38 | Bump minimatch | Not reviewed by terra | Lockfile-only. Gated by CI. |
| #39 | Dependabot automation | 2 FAILs, 1 WARN | Branch setup documented in #50. Merge-base gap recorded as a limitation in #50 and ADR-0007. No workflow tests (WARN): known limitation. |
| #41 | js-yaml namespace import | PASS, 1 WARN | WARN: no evidence of checks in the diff. They were run locally and in CI. |
| #43 | Drop `@types/js-yaml` | PASS | None needed. |
| #44 | `types: ["node"]` | PASS | None needed. |
| #45 | Weekly dependency PR to `main` | PASS | None needed. |
| #46 | Isolate HOME in tests | WARN | Per-file freshness and cleanup are not tested directly. Known limitation. ADR-0010. |
| #47 | `rules new` and `skills new` | Loop 1: FAIL. Loop 2: PASS | `--global` with `--workspace` rejected in f7a7d73. |
| #48 | Pin the reviewer model | Loop 1: 2 FAILs. Loop 2: FAIL | Placeholder prompt replaced by `REVIEW.md` and a complete command. |
| #49 | Escape import output | Loop 1: FAIL. Loop 2: PASS, 1 WARN | JSON output now escapes DEL and C1 controls (cb5d1a4). Misplaced doc comment fixed. |
| #50 | `deps/weekly` notes | PASS | None needed. |
| #48, this log | ADRs, `REVIEW.md`, this log | 1 FAIL, 2 WARNs | FAIL: action comments named major tags (`# v4`) instead of exact releases. Fixed in a separate CI PR. WARN: ADR-0011 and ADR-0012 stay Proposed until their PRs merge. WARN: HOME-isolation cleanup is untested (see #46). |

PR #13 was closed without merging and was not reviewed.

## Dependabot PRs

Dependabot PRs (#4 to #11, #17 to #36, #40 and #42) are version bumps. They
were not reviewed one by one. CI (build, tests, coverage, site build and the
smoke test) gates them, and the weekly PR to `main` gets a human review
(ADR-0007). The major bumps that broke the build were fixed by #41, #43 and #44.

## Open follow-ups

- **Site XSS (#3):** `scripts/build-site.mjs` keeps links of any URL scheme, so a
  Markdown link to `javascript:` would be published as-is. Allow only `http`,
  `https`, `mailto` and relative links.
- **No site-build tests (#3):** link rewriting, escaping and adapter-doc
  validation have no automated tests.
- **README global install (#15):** later README steps use `node "$HAS"` from a
  source checkout, which a user who installed from npm doesn't have.
