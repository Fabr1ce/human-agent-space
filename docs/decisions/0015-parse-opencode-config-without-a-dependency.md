# ADR-0015: Parse OpenCode config with a small built-in JSONC reader

- **Status:** Accepted
- **Date:** 2026-12-20
- **Source:** feat/opencode-adapter

## Context

`has doctor` needs to read `opencode.json` and `opencode.jsonc` to tell whether
an `instructions` entry loads the rules HAS generates into `.opencode/rules/`.
OpenCode accepts comments and trailing commas in these files, so `JSON.parse`
alone would reject valid configs and produce false warnings.

## Decision

Strip comments and trailing commas in about 60 lines of code in
`src/core/opencode-config.ts`, then call `JSON.parse`. Do not add a JSONC
dependency. Glob matching uses `minimatch`, which HAS already depends on.

The doctor reads only the `instructions` field, from the project
`opencode.json(c)`, the project `.opencode/opencode.json(c)` and the global
`~/.config/opencode/opencode.json(c)`, combining their entries as OpenCode does,
and warns about every generated rule that no entry loads. It skips URL and `~/` entries. It does
not read `permissions` or any other field, because HAS does not write that
config.

## Consequences

- No new runtime dependency or supply-chain surface.
- The reader supports only what OpenCode documents (line and block comments,
  trailing commas, a leading BOM). A config that uses other JSON5 features is
  reported as unparseable, and the doctor still prints the line to add.
- The check only runs when `.opencode/rules/*.md` exists, so users who never
  sync rules to OpenCode see no new output.
