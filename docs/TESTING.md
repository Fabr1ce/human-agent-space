# Test HAS end to end

This guide walks you through checking that HAS works from start to finish:
the automated checks, then a hands-on run of every command in a throwaway
project. Use it before a release, after a large change, or when you want to
see how HAS behaves.

Everything runs in temporary folders with a temporary home directory, so your
real projects and `~/.has` are never touched.

## 1. Build and run the automated checks

You need Git and Node.js 22.12 or newer. From the HAS source checkout:

```sh
npm ci
npm run build
npm test
npm run test:coverage   # fails below 85% line coverage
npm run smoke           # runs the built CLI against a throwaway project
npm run site:build      # checks docs/ADAPTERS.md against the adapter registry
```

All six commands must succeed. If `npm test` fails with
`does not provide an export named 'styleText'`, your Node.js is too old.

## 2. Set up a sandbox

Run these in one terminal and keep it open; later steps use these variables.

```sh
HAS="$PWD/dist/bin/has.js"          # run this from the HAS checkout
SANDBOX=$(mktemp -d)
export HOME="$SANDBOX/home" USERPROFILE="$SANDBOX/home"
mkdir -p "$HOME" "$SANDBOX/project"
cd "$SANDBOX/project" && git init -q
has() { node "$HAS" "$@" --workspace "$PWD"; }
```

The `has` function runs your build against the current folder. Setting `HOME`
keeps global guidance inside the sandbox.

## 3. Initialize a project

```sh
has init --dry-run     # lists what it would create; writes nothing
has init
has status
has doctor
```

Check that:

- After the dry run, `ls -a` shows no `.has` folder.
- `init` creates `.has/config.yaml`, `.has/AGENTS.md`, `.has/rules/`, and
  `.has/skills/`, and adds `.has/.local/` to `.gitignore`.
- `doctor` shows PASS for the project and WARN for the global workspace, which
  does not exist yet.

## 4. Add a rule and a skill

```sh
cat > .has/rules/rule-use-tests.md <<'EOF'
---
schema_version: 1
id: rule-use-tests
description: Write tests for every change
scope: project
priority: 1
globs: []
author: human
---
Write a failing test before changing behavior.
EOF

mkdir -p .has/skills/release-notes
cat > .has/skills/release-notes/SKILL.md <<'EOF'
---
schema_version: 1
name: release-notes
description: Draft release notes from merged pull requests
version: 1.0.0
compatibility: []
tags: [release]
author: human
---
List merged PRs since the last tag and group them by type.
EOF
echo "## Template" > .has/skills/release-notes/template.md

has rules list
has rules show rule-use-tests
has rules validate
has skills list
has skills validate
```

Each list shows the new entry, and both `validate` commands print PASS.

**Check that validation catches mistakes.** Change `id: rule-use-tests` to
`id: use-tests` and run `has rules validate`. It prints FAIL with
`/id must match pattern "^rule-..."` and exits 1. `has sync` refuses to run
with the same error. Change the ID back before you continue.

## 5. Sync to the agents

```sh
has sync --dry-run
has sync
has sync --check; echo "exit $?"
has sync
```

Check that:

- The dry run lists 9 `CREATE` lines and writes nothing (no `.kiro`, `.claude`,
  or `.github` folder yet).
- `sync` creates files for all three agents:
  - Kiro: `.kiro/steering/rule-use-tests.md` and `.kiro/skills/release-notes/`
  - Claude Code: `.claude/rules/rule-use-tests.md` and `.claude/skills/release-notes/`
  - Copilot: `.github/instructions/rule-use-tests.instructions.md` and
    `.github/skills/release-notes/`
- Each skill folder includes `template.md`, copied unchanged.
- `.kiro/steering/rule-use-tests.md` starts with `inclusion: always`.
- `sync --check` prints `Workspace is up to date.` and exits 0.
- The second `sync` changes nothing (every line is `UNCHANGED`).

## 6. Update, target one agent, and delete

```sh
echo "Run npm test before pushing." >> .has/rules/rule-use-tests.md
has sync --check; echo "exit $?"   # 3 UPDATE lines, exit 1
has sync --agent kiro              # updates only the Kiro file
has sync --check; echo "exit $?"   # 2 UPDATE lines left
has sync

rm .has/skills/release-notes/template.md
has sync                           # 3 DELETE lines
```

## 7. Conflicts and adopt

HAS never overwrites a file you edited by hand. Check both kinds of conflict.

**A generated file edited by hand:**

```sh
echo "my local note" >> .claude/rules/rule-use-tests.md
has sync; echo "exit $?"
```

Expect `CONFLICT ... target was edited after HAS generated it`,
`no files were changed`, and exit 1. Your note is still in the file. Then:

```sh
has adopt .claude/rules/rule-use-tests.md --dry-run
has adopt .claude/rules/rule-use-tests.md
has sync --check
```

`adopt` replaces the file with the HAS version and prints a backup path under
`.has/.local/sync-backups/`. That backup contains your note. `sync --check` is
clean again.

**A hand-written file that HAS did not create:**

```sh
mkdir -p .kiro/skills/deploy && echo "mine" > .kiro/skills/deploy/SKILL.md
mkdir -p .has/skills/deploy
printf -- '---\nschema_version: 1\nname: deploy\ndescription: Deploy\nversion: 1.0.0\ncompatibility: []\ntags: []\nauthor: human\n---\nDeploy steps.\n' \
  > .has/skills/deploy/SKILL.md
has sync; echo "exit $?"
```

Expect `CONFLICT ... target already exists and is not owned by HAS` and exit 1.
The whole plan is blocked: `.claude/skills/deploy` is **not** created either.
Remove both `deploy` folders before you continue.

## 8. Global guidance and precedence

```sh
node "$HAS" init --global
printf -- '---\nschema_version: 1\nid: rule-be-kind\ndescription: Be kind in reviews\nscope: global\npriority: 1\nglobs: []\nauthor: human\n---\nBe kind.\n' \
  > "$HOME/.has/rules/rule-be-kind.md"
printf -- '---\nschema_version: 1\nid: rule-use-tests\ndescription: GLOBAL version\nscope: global\npriority: 1\nglobs: []\nauthor: human\n---\nGlobal body.\n' \
  > "$HOME/.has/rules/rule-use-tests.md"
has rules list
has sync --dry-run --agent kiro
```

`rules list` shows `rule-be-kind [global]` and `rule-use-tests [project]`: the
project rule wins over the global rule with the same ID. The dry run plans to
create `.kiro/steering/rule-be-kind.md` in the project. HAS never writes to
`~/.kiro`.

## 9. Path-scoped rules

```sh
printf -- '---\nschema_version: 1\nid: rule-ts\ndescription: TypeScript style\nscope: project\npriority: 1\nglobs: ["src/**/*.ts"]\nauthor: human\n---\nUse strict types.\n' \
  > .has/rules/rule-ts.md
has sync
```

Each agent gets the pattern in its own format:

| File | Expected frontmatter |
|---|---|
| `.kiro/steering/rule-ts.md` | `inclusion: fileMatch` and `fileMatchPattern: [src/**/*.ts]` |
| `.claude/rules/rule-ts.md` | `paths: [src/**/*.ts]` |
| `.github/instructions/rule-ts.instructions.md` | `applyTo: src/**/*.ts` |

## 10. JSON output

```sh
has sync --check --json
has doctor --json
```

Both print valid JSON (try piping to `node -e 'JSON.parse(require("fs").readFileSync(0))'`).

## 11. Import existing agent files

Use a second project that already has agent files:

```sh
mkdir -p "$SANDBOX/legacy/.claude/rules" "$SANDBOX/legacy/.kiro/skills/lint"
cd "$SANDBOX/legacy" && git init -q
echo "Always run lint." > .claude/rules/lint.md
printf -- '---\nname: lint\ndescription: Run the linter\n---\nRun npm run lint.\n' > .kiro/skills/lint/SKILL.md
printf '# Agents\nBe concise.\n' > AGENTS.md

has init
has import < /dev/null   # preview only
has import --yes
has import --yes         # run again
has rules validate
```

Check that:

- The preview lists 3 `IMPORT` lines and writes nothing to `.has/rules` or
  `.has/skills`.
- `--yes` creates `.has/rules/rule-lint.md`, `.has/rules/rule-agents.md`, and
  `.has/skills/lint/SKILL.md`. Each rule has `author: imported` and a comment
  naming its source.
- The second run shows `SKIPPED-EXISTS` for all 3 and imports 0.
- The original `.claude`, `.kiro`, and `AGENTS.md` files are unchanged.

## 12. Test the published package shape

This checks what users actually install from npm. From the HAS checkout:

```sh
PKG=$(mktemp -d)
npm pack --pack-destination "$PKG"
npm install --global --prefix "$PKG/prefix" "$PKG"/human-agent-space-*.tgz
"$PKG/prefix/bin/has" --version
```

The version matches `package.json`. To test a published release instead, use
`npx human-agent-space@<version> --version`.

## 13. Optional: check a real agent

Open `$SANDBOX/project` in Kiro, Claude Code, or a Copilot client and ask what
rules and skills it sees. It should mention `rule-use-tests` and
`release-notes`. Support varies by agent surface and version; see
[`ADAPTERS.md`](ADAPTERS.md).

## Clean up

```sh
rm -rf "$SANDBOX" "$PKG"
```

Open a new terminal afterwards so `HOME` points to your real home directory
again.

## Report a problem

If a step does not behave as described, open an issue with the step number,
the command, its full output, `node --version`, and your operating system.
Set `HAS_LOG=1` to add diagnostic JSON lines to stderr.
