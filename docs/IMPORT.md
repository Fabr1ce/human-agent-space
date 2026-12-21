# Import existing agent files

Already have rules or skills in Kiro, Cursor, Claude Code, Copilot or OpenCode? `has import`
copies them into `.has` so HAS can manage them. It is off by default. `init` and
`sync` never run it.

## Use it

```sh
node "$HAS" import --workspace "$PWD"          # preview only
node "$HAS" import --workspace "$PWD" --yes    # write the files
```

Without `--yes`, HAS shows a preview. In a terminal it then asks `y/N`. Other
options: `--dry-run` (never write), `--from <agent>` (`kiro`, `cursor`,
`claude-code`, `copilot`, `opencode`, `agents`), `--json`, and `--global`.

## What it reads

| Source | Imported as |
| --- | --- |
| `.kiro/steering`, `.claude/rules`, `.cursor/rules`, `.github/instructions`, `.opencode/rules` | rules |
| root `AGENTS.md` and `CLAUDE.md` | rules |
| `.kiro/skills`, `.claude/skills`, `.github/skills`, `.opencode/skills` | skills, with their files |

`--global` reads `~/.kiro`, `~/.claude` and `~/.config/opencode/skills`, and writes to `~/.has`.

## Safety

- Your source files are never changed or deleted.
- Existing `.has` files are never overwritten. Those items show as `SKIPPED-EXISTS`.
- Files HAS generated are skipped, so sync output does not come back as input.
- Symbolic links are skipped.
- Skill files are copied byte for byte. HAS never runs scripts.
- Each imported rule and `SKILL.md` starts with a comment naming its source and date.

Review imported rules before you sync. Their scope is wide (`globs` may be empty),
and `author: imported` marks them as not written for HAS. Set `HAS_LOG=1` to
print diagnostic JSON lines to stderr.
