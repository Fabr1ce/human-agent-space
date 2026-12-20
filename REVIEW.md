# Review rules

Every change to HAS is reviewed before it is complete: code, tests,
configuration, workflows, specs, and documentation.

## Who reviews

- The reviewer must be a **different model** from the one that wrote the
  change. Two `auto` sessions, or two agents on the same model, do not count.
- The pinned reviewer is `gpt-5.6-terra` (OpenAI). Write changes with a pinned
  model from another family, such as a Claude model, so the difference can be
  shown.
- A human review also satisfies this rule.

## How many review loops

A loop is one review followed by fixing what it found.

- **Code changes** (anything under `src/`, `tests/`, `scripts/`, `bin/`,
  `.github/`, or package files): at least **2 loops**. The second review
  checks the fixes from the first. Keep going until a review has no FAIL.
- **Documentation-only changes**: at least **1 loop**. If you fix a FAIL,
  review again.

## How to run a review

Commit first, then write the diff to a file and run the reviewer. It may only
read files.

```sh
git diff origin/main...HEAD > review.diff
kiro-cli chat --model gpt-5.6-terra --no-interactive --trust-tools=read_file \
  "Start with the exact name of your model. Read REVIEW.md and follow its reviewer checklist. Review the diff at review.diff."
```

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
