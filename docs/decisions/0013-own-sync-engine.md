# ADR-0013: Build a minimal sync engine instead of depending on rulesync or ruler

- **Status:** Accepted
- **Date:** 2026-11-05
- **Source:** evaluation in commit `4ca30c5`, implemented in `03609a9`. The
  evaluation file was later removed from the repository in #1, so the decision
  is restated here.

## Context

`rulesync` and `ruler` (both MIT) already generate Copilot and Claude Code
configuration. Before writing sync code, HAS compared them against its safety
contract: plan before writing, check for drift, adopt explicitly, and never
overwrite hand-authored files.

## Decision

Do not add either as a runtime dependency. Build a small built-in sync engine
and adapters, and use `rulesync` only as a reference for target file formats.

- `rulesync` previews and checks drift, but rewrites changed target files with
  no ownership or adopt step. It also brings a large dependency surface.
- `ruler` has backups, provenance and revert, but still writes over existing
  targets. It has no check or adopt command, and calls itself a beta research
  preview.

## Consequences

- HAS owns `plan`, `apply`, `check` and `adopt`, including the sync manifest and
  its path checks.
- The detailed comparison is in git history at commit `4ca30c5`
  (`docs/decisions/sync-tool-evaluation.md`).
