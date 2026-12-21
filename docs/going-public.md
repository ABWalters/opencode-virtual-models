# Going public

The repository is still private. The owner has approved going public, but visibility has not
been changed. Work through this list before changing it. The owner makes the final call.

## Done (on `main`, private)

- [x] Baseline files: README, AGENTS.md (public-repo line), CONTRIBUTING.md, SECURITY.md, LICENSE
      (MIT), CODEOWNERS, issue and pull request templates.
- [x] Workflow hardening: read-only top-level token, actions pinned to commit SHAs, no
      `pull_request_target`, no secrets, no release or publish job, `persist-credentials: false`.
- [x] Dependabot config for GitHub Actions and npm.
- [x] Audit of the tree and all history (one identity, no tags, no private names or paths).
- [x] Repo description and topics set.
- [x] No repository secrets exist.

## Blocked until public (this plan does not offer them on a private repo)

Apply these right after the visibility change. Each returned 403 or 422 while private:

- [ ] Branch protection or a ruleset on `main`: pull requests required, no force-push, no deletion,
      required status checks.
- [ ] Tag protection for release tags.
- [ ] Fork pull request approval for all outside collaborators
      (`PUT repos/ABWalters/opencode-virtual-models/actions/permissions/fork-pr-contributor-approval`).
- [ ] Secret scanning with push protection (`security_and_analysis`), if the API still reports it
      as unavailable once public.

## Verify

- [ ] CI is green on `main` and on a pull request. The last run was blocked by an account billing
      limit; that does not affect public repositories.
- [ ] `bun run live` passes on a current OpenCode, with an isolated HOME. The last full run passed
      all nine checks on OpenCode 2.5.1. Re-run after each OpenCode upgrade.
- [ ] Example model IDs are live on an authenticated account (`opencode models`). So far they were
      checked against OpenCode 2.5.1's bundled catalogue only.
- [ ] The interactive picker records its model choice on the session the way `-m` and the API do.
      Checked in OpenCode's source only. A TUI check is still needed.
- [ ] `lockedRoles` is covered by unit tests only, not live.
- [ ] The README's comparison with pi still matches pi's public docs.

## Decide

- [ ] Copyright holder in `LICENSE` (currently the GitHub handle).
- [ ] Whether `SECURITY.md`'s response time (two weeks) matches what the owner can keep.
- [ ] Whether to publish to npm. Not approved. If yes, remove `"private": true`, check the `files`
      list, and confirm the package works from a packed tarball.
- [ ] Whether to file an upstream issue. Nothing has been filed. Candidate: command-launched
      subagents bypass the `subagent` tool hook. The prompt hook works around this.
- [ ] First release tag and a short changelog. A release should use a protected tag or a manual
      workflow with an approval environment.

## Scrub

- [ ] Re-run the audit on the final `main` (tree, all history, tags) just before visibility changes.
- [ ] Commit author is the GitHub noreply address on every commit (true as of the last audit).
