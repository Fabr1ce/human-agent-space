# Repository settings

These are GitHub-hosted settings; committing this file does not apply them
automatically. The active `Main Protection` ruleset should match the policy
below.

## `main` branch ruleset

- Require pull requests and passing the GitHub Actions `test` check. Require
  the branch to be up to date before merging.
- Require review conversations to be resolved and dismiss stale approvals
  after new pushes.
- Keep required approvals at zero while the repository has only one
  independent maintainer. Revisit this after another maintainer can review;
  then require one approval. Do not let a contributor approve their own
  changes.
- Keep deletion and force-push prevention and the existing coverage rule
  (at least 85% line coverage, with no more than a 5-point coverage drop).
- Treat commit signing as optional; do not require signatures for contributions.
- Keep the bypass actor list empty for routine changes. Add a bypass only for a
  documented recovery need.

## Automated review

- Add a `KIRO_API_KEY` Actions secret (a Kiro API key) so `.github/workflows/review.yml`
  can run the reviewer agent. Without it the workflow skips the review and
  reports a notice. Use a key with a spending limit, rotate it regularly, and
  revoke unused keys. Anyone who can push a branch here can make the workflow
  expose the key, so keep write access small.
- Do not add the `review` check to the required checks while it depends on a
  third-party model service; it is advisory.
- Keep the workflow on `pull_request`, never `pull_request_target`, and keep it
  limited to branches in this repository.

## Repository security

- Keep the default `GITHUB_TOKEN` permission read-only and disallow workflows
  from approving pull requests.
- Keep secret scanning and push protection enabled.
- Keep Dependabot alerts and security updates enabled, in addition to the
  weekly update configuration in `.github/dependabot.yml`.
- Keep private vulnerability reporting enabled and direct reports to
  [SECURITY.md](../SECURITY.md).
- Keep CodeQL analysis enabled for pull requests, default-branch pushes, and
  the weekly scheduled scan.

## Metadata and maintenance

- Set the repository homepage to the project website and use relevant topics
  such as `coding-agents`, `developer-tools`, `typescript`, and `cli`.
- Keep repository description and links consistent with the README.
- Review maintainer access and this policy when ownership changes.
