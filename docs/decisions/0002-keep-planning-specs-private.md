# ADR-0002: Keep planning specs out of the public repository

- **Status:** Accepted
- **Date:** 2026-11-10
- **Source:** #1, #12

## Context

Early planning prompts, the design spec and its task list lived in the
repository. They were working notes, not user documentation, and they went stale.

## Decision

Keep planning material in `.kiro/specs/human-agent-space/`, which is gitignored.
Public docs describe shipped behavior only.

## Consequences

- Reviewers check against the private spec only when it is present.
- Public decisions go in this ADR log instead.
