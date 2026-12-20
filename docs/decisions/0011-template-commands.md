# ADR-0011: Template commands validate first and never overwrite

- **Status:** Proposed
- **Date:** 2026-12-19
- **Source:** #47

## Context

Writing rule and skill frontmatter by hand is error-prone.

## Decision

`has rules new` and `has skills new` build frontmatter that passes the schema,
check it before writing, and write with `createFileIfAbsent`. An existing file is
an error, including in `--dry-run`. `--global` cannot be combined with
`--workspace`. Skill compatibility accepts only built-in adapter IDs.

## Consequences

- Names that fail the schema (for example ones containing `/`) cannot write
  outside `.has/`.
