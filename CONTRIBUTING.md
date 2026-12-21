# Contributing

Thanks for helping improve Human-Agent Space (HAS). Bug reports, documentation
updates, and focused code changes are welcome.

## Before you start

- Search existing issues and pull requests before opening a new one.
- For larger changes, open an issue first so the approach can be discussed.
- Report security vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## Development setup

Use Node.js 22 or newer and npm:

```sh
npm ci
npm run build
npm test
npm run test:coverage
```

The coverage command enforces at least 85% line coverage. Run the relevant
checks before opening a pull request.

Optional but encouraged: install the pre-commit review with
`npm run hooks:install`. A read-only Kiro agent then reviews each commit's
staged changes and blocks the commit on a `FAIL` finding. It needs Kiro CLI and
a `KIRO_API_KEY`; if it cannot run, the commit goes ahead with a warning. Skip it
once with `HAS_REVIEW_SKIP=1 git commit`. See [REVIEW.md](REVIEW.md).

## Pull requests

- Keep changes focused and explain the user impact.
- Add or update tests for behavior changes and update documentation when needed.
- Describe the checks you ran and call out any follow-up work.
- Do not include credentials, private user data, or generated build artifacts.

Pull requests run the same build, unit-test, and coverage checks in GitHub
Actions. Pull requests from branches in this repository, other than Dependabot's, also
get an automated review comment from the same reviewer agent. It is advisory, and a person still
reviews the change.

## Dependency updates

Dependabot opens its PRs against the `deps/weekly` branch, not `main`. When CI
(including `npm run smoke`, which runs the built CLI end to end) passes, a
workflow squash-merges each one into `deps/weekly`. Every Monday another
workflow keeps that branch current with `main` and opens a single PR to `main`
for a maintainer to review. Nothing merges to `main` automatically.

Maintainer setup: create the `deps/weekly` branch from `main` once
(`git push origin origin/main:refs/heads/deps/weekly`), because Dependabot cannot
target a branch that does not exist. Allow GitHub Actions to create pull requests (repository
Settings, Actions, General). If `main` changes workflow files, add a
`DEPS_PUSH_TOKEN` secret (a token with the `workflow` scope), because the
default token cannot push workflow changes. Dependabot security-update PRs
always target `main` and are not part of this flow.

Known limitation: each update is tested against `deps/weekly` as it was when
its CI ran. If another update merges first, the combination is not retested
until the weekly PR to `main` runs CI. That PR is the gate before `main`.
