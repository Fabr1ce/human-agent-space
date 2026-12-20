# ADR-0006: Minimal structured diagnostics before OpenTelemetry

- **Status:** Accepted
- **Date:** 2026-12-14
- **Source:** #37

## Context

`AGENTS.md` prefers OpenTelemetry for logs. HAS is a small CLI with no
telemetry dependency yet.

## Decision

Use `src/core/log.ts`: it is silent by default, and with `HAS_LOG=1` it writes
one JSON object per line to stderr. Log identifiers and counts only, never file
contents or secrets.

## Consequences

- A known deviation from the OpenTelemetry preference. Bridge `logEvent` to the
  OpenTelemetry Logs API when a real need for collection appears.
- User-facing output stays on stdout and is separate from diagnostics.
