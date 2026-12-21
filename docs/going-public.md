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

## Public settings

The repo became public for stage 1 of the release flow. These were blocked while private and are
now applied:

- [x] Private vulnerability reporting enabled.
- [x] Secret scanning and push protection enabled.
- [x] Fork pull request approval: `all_external_contributors`.
- [x] Ruleset `protect-release-tags`: tags `v*` cannot be updated or deleted (existing; creation is
      not restricted, which is fine while the owner is the only writer).
- [x] Ruleset `protect-main`: no deletion, no force-push. It does not require pull requests, so
      the owner can still push directly.

Still open: pull requests and required status checks on `main` (would change how the owner pushes).

## Release

- [x] `v0.1.0` tag and GitHub release, created locally with `gh`. There is no release workflow: there
      is no build artifact and no publish, and the owner runs the same checks locally.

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
