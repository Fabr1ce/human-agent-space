# Decisions

Architecture decision records (ADRs) explain why HAS works the way it does.
Add one when a change makes a lasting choice. `AGENTS.md` says when.

## Template

Copy this into `NNNN-short-title.md`, using the next free number:

```markdown
# ADR-NNNN: Title

- **Status:** Proposed | Accepted | Superseded by ADR-NNNN
- **Date:** YYYY-MM-DD
- **Source:** PR or commit

## Context

What problem or force led to this decision.

## Decision

What we chose, stated plainly.

## Consequences

What follows from it, including known limitations.
```

Do not rewrite an accepted ADR. To change a decision, add a new ADR and mark the
old one as superseded.

## Index

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-record-decisions-as-adrs.md) | Record decisions as ADRs | Accepted |
| [0002](0002-keep-planning-specs-private.md) | Keep planning specs out of the public repository | Accepted |
| [0003](0003-open-source-repository-baseline.md) | Open-source repository baseline | Accepted |
| [0004](0004-npm-release-process.md) | Publish to npm with trusted publishing | Accepted |
| [0005](0005-opt-in-import.md) | Import from other agents is opt-in | Accepted |
| [0006](0006-minimal-structured-logging.md) | Minimal structured diagnostics before OpenTelemetry | Accepted |
| [0007](0007-dependency-updates-on-deps-weekly.md) | Collect Dependabot updates on deps/weekly | Accepted |
| [0008](0008-cli-smoke-test.md) | Run the built CLI in CI | Accepted |
| [0009](0009-fix-on-main-before-major-bumps.md) | Land compatibility fixes on main before a major bump | Accepted |
| [0010](0010-isolate-home-in-tests.md) | Isolate HOME in tests | Accepted |
| [0011](0011-template-commands.md) | Template commands validate first and never overwrite | Proposed |
| [0012](0012-different-model-review.md) | Review with a pinned, different model | Proposed |
| [0013](0013-own-sync-engine.md) | Build a minimal sync engine instead of depending on rulesync or ruler | Accepted |
| [0014](0014-opencode-adapter.md) | Add an OpenCode adapter that never edits `opencode.json` | Accepted |
| [0015](0015-parse-opencode-config-without-a-dependency.md) | Parse OpenCode config with a small built-in JSONC reader | Accepted |
| [0016](0016-reviewer-agent-hook-and-pr-workflow.md) | Run the reviewer as a Kiro agent from a pre-commit hook and a PR workflow | Accepted |

Reviews of individual PRs are recorded in [`docs/reviews/`](../reviews/).
