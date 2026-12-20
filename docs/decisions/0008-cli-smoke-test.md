# ADR-0008: Run the built CLI in CI

- **Status:** Accepted
- **Date:** 2026-12-14
- **Source:** #39

## Context

Unit tests import source modules. They would not catch a broken build output,
a broken `bin` entry, or a dependency that fails only when the CLI runs. A
js-yaml 5 update (#35) showed this.

## Decision

`npm run smoke` runs `dist/bin/has.js` in a throwaway project: `init`,
`rules list`, `sync --dry-run`, `sync` and `sync --check`. CI runs it after the
build.

## Consequences

- Auto-merging dependency updates requires this check to pass.
