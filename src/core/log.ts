/**
 * Minimal structured diagnostics. Off by default so command output stays clean.
 * Set HAS_LOG=1 to write one JSON object per line to stderr.
 * Callers must pass identifiers and counts only, never file contents or secrets.
 */
export function logEvent(event: string, fields: Record<string, string | number | boolean> = {}): void {
  if (process.env.HAS_LOG !== '1') {
    return;
  }
  process.stderr.write(`${JSON.stringify({ time: new Date().toISOString(), event, ...fields })}\n`);
}
