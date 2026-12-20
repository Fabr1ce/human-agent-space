---
inclusion: always
---

# Review After Every Change

Follow [`REVIEW.md`](../../REVIEW.md) after every change to code, spec,
configuration, or documentation:

1. **Commit the work** with a descriptive message.
2. **Review it** with the `reviewer` agent, which runs a different model than
   the one that wrote the change (see `REVIEW.md`). The pre-commit hook does
   this for staged changes; otherwise run `npm run review`. Run at least 2
   review loops for code changes and 1 for documentation-only changes.
3. **Act on the findings** as `REVIEW.md` describes. A change is not complete
   until it has been reviewed.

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
