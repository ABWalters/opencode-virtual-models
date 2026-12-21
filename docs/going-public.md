# Going public

The repository is private. Work through this list before changing its visibility or publishing it
to npm. The owner makes both decisions.

## Verify

- [ ] `bun run live` passes on a current OpenCode, with an isolated HOME. The last full run passed
      all nine checks on OpenCode 2.5.1. Re-run after each OpenCode upgrade.
- [ ] Example model IDs are live on an authenticated account (`opencode models`). So far they were
      checked against OpenCode 2.5.1's bundled catalogue only.
- [ ] The interactive picker records its model choice on the session the way `-m` and the API do.
      This was checked in OpenCode's source only, not live. A TUI check is still needed.
- [ ] `lockedRoles` is covered by unit tests only, not live.
- [ ] CI is green on GitHub. The last run was blocked by an account billing limit, not a failure
      in the workflow.
- [ ] The README's comparison with pi still matches pi's public docs.

## Decide

- [ ] Copyright holder in `LICENSE` (currently the GitHub handle).
- [ ] Whether to publish to npm. If yes, remove `"private": true`, check the `files` list, and
      confirm the package works from a packed tarball.
- [ ] Whether to file an upstream issue. Nothing has been filed. Candidate: command-launched
      subagents bypass the `subagent` tool hook. The prompt hook works around this; OpenCode itself
      may still want the model checked before launch.
- [ ] First release tag and a short changelog.

## Scrub

- [ ] `git grep -niE` for private team, provider and host names; local paths; personal e-mail
      addresses. Run it on the tree and on the full history (`git log -p --all`).
- [ ] Commit author is the GitHub noreply address on every commit.
- [ ] `docs/`, `examples/` and `scripts/` contain no owner-specific names or settings.

## Then

- [ ] `gh repo edit ABWalters/opencode-virtual-models --visibility public --accept-visibility-change-consequences`
      (only after the owner agrees).
