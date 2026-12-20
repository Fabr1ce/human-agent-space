# ADR-0001: Record decisions as ADRs

- **Status:** Accepted
- **Date:** 2026-12-19
- **Source:** this change

## Context

Decisions were scattered across PR descriptions, review notes and a private
planning spec. A new contributor could not see why HAS works the way it does.

## Decision

Record each significant decision as a short, numbered ADR in `docs/decisions/`.
Accepted ADRs are not rewritten. A changed decision gets a new ADR that
supersedes the old one.

## Consequences

- PR authors add an ADR when a change makes a lasting choice. `AGENTS.md` says when.
- Early product decisions (binary name, `.has/` layout, license, first
  adapters) were recorded in the private spec before this log existed, and are
  not repeated here.
