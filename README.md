# Human-Agent Space

Human-Agent Space (`has`) keeps your project guidance in one human-owned place
and syncs it to the coding agents you use. Instead of maintaining separate
copies of instructions for each agent, write rules and skills once under
`.has/`, review changes safely, and keep the agent-specific files in sync.

[Website](https://fabr1ce.github.io/human-agent-space/) · [MIT License](LICENSE)

HAS helps when you switch between agents, work across several projects, or want
to preserve shared team guidance. It does not replace your normal editor, agent,
or workflow; you can keep working as usual and adopt HAS incrementally.

## How it fits together

```mermaid
flowchart LR
  person["You maintain guidance"] --> project["Project rules and skills"]
  global["Optional global rules and skills"] --> combine["HAS combines guidance<br/>matching project entries take precedence"]
  project --> combine
  combine --> preview["Review sync plan"]
  preview --> decision{"Any conflicts?"}
  decision -- No --> generated["Generated agent-specific files"]
  generated --> agents["Your coding agents"]
  decision -- Yes --> preserved["Keep existing files; apply no changes"]
  preserved --> resolve["Resolve conflicts, or adopt one target"]
  resolve --> preview
```

## Install HAS

Install the published npm package globally (requires Node.js 22 or newer):

```sh
npm install --global human-agent-space
```

Then run the `has` CLI from the root of the project you want HAS to
configure:

```sh
cd /path/to/your/project
has init --workspace "$PWD"
has status --workspace "$PWD"
```

To run it without installing, prefix commands with `npx` (for example,
`npx human-agent-space init --workspace "$PWD"`). The short npm name `has`
belongs to an unrelated package, so `npm install has` will not install
Human-Agent Space.

## Install HAS from source

Build the CLI locally when you want to change HAS itself, or to try
unpublished changes before they are released. Requires Git and Node.js 22 or
newer.

```sh
mkdir -p "$HOME/src"
git clone https://github.com/Fabr1ce/human-agent-space.git "$HOME/src/human-agent-space"
cd "$HOME/src/human-agent-space"
npm ci
npm run build
```

Keep the checkout wherever convenient. Link it so the `has` command is on your
`PATH`, then change to the **root of the project you want HAS to configure**:

```sh
npm link                        # run once, from the HAS checkout
cd /path/to/your/project
has init --workspace "$PWD"
has status --workspace "$PWD"
```

After you rebuild (`npm run build`), `has` runs the new build. Remove the link
with `npm unlink --global human-agent-space`.

`init` creates `<project>/.has/` in the selected project; it does not initialize
the HAS source checkout. Add `--global` to `init` to create personal guidance
under `~/.has/` instead.

## Add guidance and sync it

After initialization, add Markdown files under `.has/rules/` and
`.has/skills/<skill-name>/SKILL.md`. Rules describe instructions that apply to
the whole project or selected files. Skills document reusable workflows and
may include supporting files. HAS validates and lists this content; it never
executes skill scripts.

To start from a valid template instead of writing frontmatter by hand:

```sh
has rules new versions --description "Prefer the latest package versions" --workspace "$PWD"
has skills new release-notes --description "Write release notes" --workspace "$PWD"
```

Add `--glob <pattern>` to limit a rule to some files, `--global` to write to
`~/.has`, or `--dry-run` to see the file first. These commands never overwrite
an existing file. Then edit the body of the new file.

```sh
has rules list --workspace "$PWD"
has skills list --workspace "$PWD"
has sync --dry-run --workspace "$PWD"
has sync --workspace "$PWD"
```

Review the dry-run plan, then sync to generate project files for the supported
coding agents. Use `--agent kiro` to target Kiro alone (or `copilot`,
`claude-code`, `opencode`).
`has sync --check --workspace "$PWD"` checks whether generated files
have drifted.
If any target conflicts with a hand-written or edited file, HAS preserves it
and applies **none** of that sync plan. Resolve conflicts, then rerun sync.
Before adopting a file, copy any edits you want to keep into the canonical
`.has/rules/` or `.has/skills/` source: `has adopt <path>` replaces
only that target, saves a local backup, and does not merge its edits back into
HAS. Add `--workspace "$PWD"` to the command when running it outside the
project root.

Project knowledge overrides global knowledge with the same rule ID or skill
name. Temporary runtime data is kept under `.has/.local/` and gitignored.
Verify agent trust settings in each agent; HAS cannot inspect them.

See [`docs/ADAPTERS.md`](docs/ADAPTERS.md) for supported formats and limitations.
OpenCode needs one extra step: add `"instructions": [".opencode/rules/*.md"]` to
your `opencode.json` so it loads the generated rules. HAS never edits that file,
and `has doctor` warns if the line is missing.

## Import existing agent files

Already have Kiro, Cursor, Claude Code, Copilot or OpenCode rules and skills? Preview them
with `has import --workspace "$PWD"` and add `--yes` to copy them into
`.has`. Import is opt-in, never overwrites, and never changes your source files.
See [`docs/IMPORT.md`](docs/IMPORT.md).

## Philosophy

HAS is built around human-authored guidance, human control, and open source.
Read [`docs/PHILOSOPHY.md`](docs/PHILOSOPHY.md) for the principles and limits.

## Contributing and running tests

From the HAS source checkout, install dependencies and run the build, tests,
and coverage gate:

```sh
npm ci
npm run build
npm test
npm run test:coverage
```

The coverage command enforces at least 85% line coverage.

Every change is reviewed by a read-only Kiro agent. Turn on the pre-commit
review once per checkout (needs [Kiro CLI](https://kiro.dev/docs/getting-started/installation/)
and a `KIRO_API_KEY`), and run it by hand when you like:

```sh
npm run hooks:install   # review staged changes on every commit
npm run review          # review the staged changes now
HAS_REVIEW_SKIP=1 git commit -m "..."   # skip it once
```

A `FAIL` finding blocks the commit. Pull requests from this repository get the
same review as a comment. See [`REVIEW.md`](REVIEW.md).

## Community and security

See [CONTRIBUTING.md](CONTRIBUTING.md) to submit changes,
[SUPPORT.md](SUPPORT.md) for help, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
for community expectations. Report vulnerabilities privately as described in
[SECURITY.md](SECURITY.md).
