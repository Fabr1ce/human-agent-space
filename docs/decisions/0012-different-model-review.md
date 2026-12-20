# ADR-0012: Review with a pinned, different model

- **Status:** Proposed
- **Date:** 2026-12-19
- **Source:** #48

## Context

Reviews ran on `auto`, so nobody could show that the reviewer differed from the
model that wrote the change.

## Decision

Follow `REVIEW.md`. The reviewer is `gpt-5.6-terra`. It runs headless and can
only read files. Authors use a pinned model from another family. Code changes
get at least 2 review loops. Documentation-only changes get at least 1.

## Consequences

- Reviews cost more credits, but their independence can be checked.
- If independence can't be shown, a human reviews the change or accepts the
  unverified review in writing.
