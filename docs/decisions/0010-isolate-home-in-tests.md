# ADR-0010: Isolate HOME in tests

- **Status:** Accepted
- **Date:** 2026-12-20
- **Source:** #46

## Context

HAS reads the global workspace from `~/.has`. A developer's real
`~/.has/rules/versions.md`, which had no frontmatter, made six CLI tests fail
locally while CI passed.

## Decision

A Vitest setup file (`tests/setup-home.ts`) points `HOME` and `USERPROFILE` at a
new temporary folder for each test file and deletes it afterwards. A test checks
that the home folder is not the real one.

## Consequences

- Test results no longer depend on the machine they run on.
- Tests that need a specific home folder still pass one to `resolveWorkspace`.
