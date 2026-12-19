---
inclusion: always
---

# Review After Every Change

After completing any change to code, spec, configuration, or documentation in this project:

1. **Commit the work** — stage and commit all changed files with a descriptive message before calling the review agent.

2. **Call the review agent** — write the diff to a file, then run the review headless with a pinned reviewer model that may only read files:

   ```sh
   git diff HEAD~1 HEAD > review.diff   # or base...head for a whole PR
   kiro-cli chat --model gpt-5.6-terra --no-interactive --trust-tools=read_file \
     "Start with the exact name of your model. Read the diff at review.diff with read_file. <prompt below>"
   ```

   Use this prompt:

   > Review the changes in the diff. Check for:
   > - Correctness and consistency with the spec in `.kiro/specs/human-agent-space/`
   > - Security issues
   > - Missing tests or acceptance criteria coverage
   > - Deviations from the ADRs in `.kiro/specs/human-agent-space/decisions/ADRs.md`
   > - **Unnecessary code** — any code that is not required by a current task's acceptance criteria
   > - **Duplicate code** — logic that already exists elsewhere in the codebase; extract or reuse instead
   > - **Premature abstraction** — interfaces, generics, or layers added speculatively without a verified need
   > - **Dead code** — imports, functions, types, or variables that are defined but never used
   >
   > Report findings as PASS, WARN, or FAIL with a brief explanation for each. Simplicity failures (unnecessary, duplicate, or dead code) are FAIL, not WARN.

   The reviewer MUST use a different underlying model from the model that authored the change. The pinned reviewer is `gpt-5.6-terra` (OpenAI). Author changes on a pinned model from a different family (for example a Claude model), not `auto`, so independence is verifiable. Record the reviewer command and model in the PR. Do not assume that a separate agent or two `auto` sessions are independent. If the pinned reviewer cannot run, or the author model is unknown or from the same family, mark the review **BLOCKED** and ask a human: either a human reviews it, or a human explicitly accepts an unverified review. An unverified review MUST say that model independence could not be verified.

3. **Report and act on findings** — report each review as PASS, WARN, FAIL, or BLOCKED, with a brief explanation. Address any FAIL findings before moving to the next task. WARN findings must be acknowledged and either resolved or recorded as a known limitation with a reason. A BLOCKED review remains incomplete until a verified different-model review is obtained, a human reviews the change, or a human explicitly accepts the unverified review. Record that acceptance with the human's identity, date, and commit/review reference in the PR or review record; handle the unverified review's findings as normal WARNs and FAILs.

4. **Do not skip** — this rule applies to all changes: spec edits, code, config, documentation, and schema updates. A change is not complete until it has been reviewed.

## Commit message format

```
<type>(<scope>): <short description>

Types: feat | fix | chore | docs | test | refactor | security
Scope: core | memory | context | skills | adapters | collaboration | security | mcp | cli | spec | eval
```

Examples:
- `feat(core): implement atomic file write with temp-rename`
- `docs(spec): add observability requirements REQ-13`
- `fix(memory): block agent self-accept on propose endpoint`
