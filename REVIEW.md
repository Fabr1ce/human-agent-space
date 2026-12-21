# Review rules

Every change to HAS is reviewed before it is complete: code, tests,
configuration, workflows, specs, and documentation.

## Who reviews

- The reviewer must be a **different model** from the one that wrote the
  change. Two `auto` sessions, or two agents on the same model, do not count.
- The pinned reviewer is `gpt-5.6-terra` (OpenAI), set in `scripts/review.sh`.
  Write changes with a pinned model from another family, such as a Claude
  model, so the difference can be shown. The hook cannot tell which model wrote
  the change, so the author checks this.
- A human review also satisfies this rule.

## How many review loops

A loop is one review followed by fixing what it found.

- **Code changes** (anything under `src/`, `tests/`, `scripts/`, `bin/`,
  `.github/`, or package files): at least **2 loops**. The second review
  checks the fixes from the first. Keep going until a review has no FAIL.
- **Documentation-only changes**: at least **1 loop**. If you fix a FAIL,
  review again.

## How to run a review

The `reviewer` agent (`.kiro/agents/reviewer.json`) does the review. It can
only read files, runs on the pinned model, and ends its answer with one line:
`VERDICT: PASS`, `VERDICT: WARN` or `VERDICT: FAIL`. `scripts/review.sh` runs it
and turns that line into an exit code: 0 for PASS or WARN, 1 for FAIL, and 2 for
BLOCKED (the review could not run, or gave no verdict).

It needs [Kiro CLI](https://kiro.dev/docs/getting-started/installation/) and
either a stored login or a `KIRO_API_KEY`.

- **On every commit.** Run `npm run hooks:install` once. The pre-commit hook
  then reviews the staged changes. FAIL blocks the commit. BLOCKED prints a
  warning and lets the commit through, so a human must review it. Skip the hook
  once with `HAS_REVIEW_SKIP=1 git commit`.
- **By hand.** `npm run review` reviews the staged changes. To review a whole
  branch, write its diff and run the script:

  ```sh
  git diff origin/main...HEAD > review.diff
  sh scripts/review.sh review.diff
  ```

- **On every pull request.** `.github/workflows/review.yml` runs the same
  script for branches in this repository, except Dependabot's (it has no access
  to the secret), and posts the review as a comment. It
  needs the `KIRO_API_KEY` secret and is advisory: a FAIL fails the job, but the
  check is not required to merge.

Set `HAS_REVIEW_MODEL` to use another reviewer model, for example a different
family when the author already runs `gpt-5.6-terra`. The review text is saved
to `.review/last-review.md` after a hook run.

The review is an extra pair of eyes, not a security boundary. The agent has
read-only tools and, in CI, no GitHub token. A diff can still try to steer it,
so the agent is told to treat the diff as untrusted data, and a person reads
the findings.

Known limit: the CI job runs the pull request's own `scripts/review.sh`, agent
file and workflow with `KIRO_API_KEY` available. Anyone who can push a branch to
this repository can change those files to expose the key, which is the same
trust that lets them edit any workflow. Keep write access small, use a key with
a spending limit, and rotate it.

## Reviewer checklist

Check the diff for:

- Correctness, and consistency with `AGENTS.md`, the ADRs in
  `docs/decisions/`, and the private spec in `.kiro/specs/` when present.
- Security issues.
- Missing tests or missing coverage of the stated requirements.
- **Unnecessary code**: code no current requirement needs.
- **Duplicate code**: logic that already exists elsewhere.
- **Premature abstraction**: layers or options added without a real need.
- **Dead code**: imports, functions, types or variables that are never used.

Rate each finding **PASS**, **WARN**, or **FAIL**, with a short reason and a
file reference. The last four items are FAIL, not WARN.

## Acting on findings

- Fix every FAIL before moving on.
- Resolve each WARN, or record it as a known limitation with a reason.
- If the reviewer cannot run, or the author's model is unknown or from the
  same family, the review is **BLOCKED**. A human then reviews the change, or
  explicitly accepts the unverified review. Record that acceptance with the
  person's name, the date, and the commit or PR.

## Recording reviews

Note the reviewer command, the model, the number of loops, and the outcome in
the PR description or in `docs/reviews/`. Record any decision the review
produced as an ADR in `docs/decisions/`.
