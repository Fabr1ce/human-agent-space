# ADR-0004: Publish to npm with trusted publishing

- **Status:** Accepted
- **Date:** 2026-11-10
- **Source:** #3, #14, #15, #16

## Context

HAS needs a repeatable release without storing npm tokens.

## Decision

- Publish the first version manually from a maintainer's machine. Publish later
  tagged versions from GitHub Actions with npm trusted publishing (OIDC). No
  token goes in the repository.
- Keep the release job idempotent: if the GitHub release for a tag already
  exists, skip creating it (#16).

## Consequences

- A re-run of a release workflow does not fail on an existing release.
- Steps are in `docs/RELEASING.md`.
