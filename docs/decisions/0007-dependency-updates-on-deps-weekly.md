# ADR-0007: Collect Dependabot updates on deps/weekly

- **Status:** Accepted
- **Date:** 2026-12-14
- **Source:** #39, #45, #50

## Context

Dependabot opened many PRs against `main`. Each needed attention and sent email.

## Decision

- Dependabot version updates target the `deps/weekly` branch.
- When CI passes on a Dependabot PR, a workflow squash-merges the exact tested
  commit into `deps/weekly`. Nothing merges to `main` automatically.
- Every Monday a workflow brings `deps/weekly` up to date with `main`, and opens
  one PR to `main` for a human to review.

## Consequences

- `deps/weekly` must be created once by hand, and Actions must be allowed to
  create PRs.
- Known limitation: an update is tested against `deps/weekly` as it was when its
  CI ran. The weekly PR's CI is the gate before `main`.
- Security-update PRs still target `main`.
- Pushing workflow-file changes needs a `DEPS_PUSH_TOKEN` secret.
