# ADR-0016: Run the reviewer as a Kiro agent from a pre-commit hook and a PR workflow

- **Status:** Accepted
- **Date:** 2026-12-20
- **Source:** feat/reviewer-agent

## Context

ADR-0012 pins a different reviewer model, but the review was a long
`kiro-cli chat` command that authors had to remember to run, and its result was
free text. Reviews were skipped or not recorded.

## Decision

- Define a `reviewer` agent in `.kiro/agents/reviewer.json`. It has read tools
  only, denies writes and shell commands, loads no MCP servers, and must end
  with a `VERDICT: PASS|WARN|FAIL` line.
- `scripts/review.sh` runs the agent on a diff and maps the verdict to an exit
  code: 0 for PASS or WARN, 1 for FAIL, and 2 for BLOCKED. Only `read_file` and
  `grep_search` are trusted. The model is pinned to `gpt-5.6-terra` and can be
  overridden with `HAS_REVIEW_MODEL`.
- A committed pre-commit hook (`.githooks/pre-commit`) reviews the staged diff.
  FAIL blocks the commit. BLOCKED (no `kiro-cli`, no login, a timeout, or no
  verdict) warns and lets the commit through, so an outage does not stop work;
  REVIEW.md still requires a human to review a BLOCKED change. Contributors opt
  in with `npm run hooks:install`, which sets `core.hooksPath`. No hook
  framework is added.
- `.github/workflows/review.yml` runs the same script on `pull_request` and
  posts the result as one comment, updated on each push. It runs only for
  branches in this repository and skips Dependabot, so fork content and
  secrets never meet. The checkout does not keep the GitHub token, the agent
  step gets only `KIRO_API_KEY`, and a later step posts the comment with the
  repository token. That step refuses to post text that contains the API key.
  The only action used is `actions/checkout`, pinned to a full commit SHA.
  Kiro CLI is not installed with the `curl | bash` script. The workflow
  downloads a pinned release zip (version 3.13.0) and checks it against a
  SHA-256 digest committed in the workflow, so a changed download fails the job
  before anything runs with the API key. The digest comes from Kiro's published
  release index, so it proves the download did not change, not that Kiro's
  host was honest when it was copied. Update the version and digest by hand.
- The workflow is advisory. It is not a required check.

## Consequences

- Every commit and PR gets a review that a different model produced and that a
  script can read, which makes the ADR-0012 rule easier to follow.
- A commit can take minutes while the reviewer runs. `HAS_REVIEW_SKIP=1` skips
  it once.
- The reviewer reads untrusted diffs, so a diff can try to steer it. The
  mitigations (read-only tools, a deny list for secrets paths, no GitHub token,
  and the key check before posting) lower the risk. They are not a security
  boundary, and a person still reads the findings.
- The Kiro CLI version is pinned, so it will fall behind. Bump the version and
  digest when a newer release is needed.
- The workflow runs the pull request's own review script, agent file and
  workflow file with the key in the environment. A same-repository author can
  change them to leak the key, for instance in an encoded form that the
  plain-text check before posting will not catch. This is no wider than what
  write access already allows, because that author can edit any workflow. Fork
  pull requests never run it. Limit write access, give the key a spending
  limit, and rotate it. Running the reviewer from the base branch would not
  help, because the workflow file also comes from the pull request.
- `package-lock.json` is reviewed like any other file. The agent checks it for
  supply-chain signals with `grep_search` instead of reading it line by line.
- A hook in a contributor's checkout can be bypassed with `--no-verify`. The PR
  workflow is the backstop.
- Because the key is a repository secret, the workflow skips with a notice when
  the secret is missing.
