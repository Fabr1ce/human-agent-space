# ADR-0009: Land compatibility fixes on main before a major dependency bump

- **Status:** Accepted
- **Date:** 2026-12-18
- **Source:** #41, #43, #44

## Context

Major updates (js-yaml 5, TypeScript 7) broke the build. Pushing fixes to a
Dependabot branch stops Dependabot from managing it.

## Decision

Make the code work on both the old and new major version in a small PR to
`main`, for example a namespace import or `"types": ["node"]`. Then ask
Dependabot to rebase. Remove leftovers, such as `@types/js-yaml`, after the bump
merges.

## Consequences

- Dependabot keeps owning its PRs.
- Each fix is small and easy to review.
