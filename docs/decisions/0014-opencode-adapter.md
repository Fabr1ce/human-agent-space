# ADR-0014: Add an OpenCode adapter that writes `.opencode/` and never edits `opencode.json`

- **Status:** Accepted
- **Date:** 2026-12-20
- **Source:** feat/opencode-adapter

## Context

OpenCode reads skills from `.opencode/skills`, `.claude/skills` and
`.agents/skills`, and project guidance from `AGENTS.md` (or `CLAUDE.md` when
`AGENTS.md` is absent) and from the `instructions` globs in `opencode.json(c)`.
It does not read `.claude/rules`, `.kiro/steering`, `.github/instructions` or
`.cursor/rules`, and it has no path-scoped rules. Checked against
opencode.ai/docs (skills, rules, config) on 2026-12-20.

When both Claude Code and OpenCode are synced, OpenCode can see the same skill
from `.claude/skills` and `.opencode/skills`. The docs list `.opencode/skills`
after `.claude/skills` in precedence, so the `.opencode` copy wins.

## Decision

- Add an `opencode` adapter. Skills go to `.opencode/skills/<name>/` and rules
  go to `.opencode/rules/<id>.md`.
- Reuse the shared skill projection, so the OpenCode and Claude Code skill
  files are byte-identical apart from the path. A test enforces this. The
  duplicate is therefore harmless, and the adapter works without Claude Code.
- HAS does not edit `opencode.json(c)`. Rules only load when the user's config
  has a matching `instructions` entry; `has doctor` warns when it does not.
- OpenCode rules have no frontmatter, because OpenCode would not interpret it.
- Verification level is `partial`: the file formats come from the documentation,
  not from a tested OpenCode installation.

## Consequences

- Users must add one `instructions` line themselves before OpenCode loads
  generated rules. Skills load without any configuration.
- Glob-scoped rules cannot be scoped on OpenCode. They are always loaded, and
  the generated file says which globs they were meant for.
- If the Claude Code and OpenCode skill projections ever diverge, the
  `.opencode/skills` copy takes precedence in OpenCode.
