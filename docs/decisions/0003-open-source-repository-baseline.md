# ADR-0003: Open-source repository baseline

- **Status:** Accepted
- **Date:** 2026-11-10
- **Source:** #3

## Context

HAS was prepared for public contributions and an npm release.

## Decision

- Add community files: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`,
  `SUPPORT.md`, issue and PR templates, and `CODEOWNERS`.
- Run CI (build, tests, coverage of at least 85% lines, site build) on every PR,
  plus CodeQL.
- Pin every GitHub Action to a full commit SHA with the release tag in a
  comment, and let Dependabot propose updates.
- Document the `main` ruleset in `docs/REPOSITORY_SETTINGS.md`.

## Consequences

- An action can't change under us without a reviewed PR.
- One maintainer means zero required approvals for now. Revisit this when a
  second maintainer joins.
