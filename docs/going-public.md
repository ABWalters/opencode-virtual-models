# Going public

The repository is private. Work through this list before changing its visibility or publishing
it to npm. The owner makes both decisions.

## Verify

- [ ] Example model IDs are live on an authenticated account (`opencode models`). So far they
      were checked against OpenCode 2.5.1's bundled catalogue only.
- [ ] The live check passes on a current OpenCode: plugin loads from a package path, the
      tool-launched path resolves, and the missing-file error is logged. The check ran by hand
      with a mock provider and is not yet scripted.
- [ ] `lockedRoles` and the `config` option were verified with unit tests only, not live.
- [ ] Command-launched subagents with a `virtual/<role>` agent still fail
      (`Model unavailable`). Re-test after each OpenCode upgrade. If upstream changes the
      session model check, consider removing the limitation.
- [ ] CI is green on GitHub.
- [ ] The README's comparison with pi still matches pi's public docs.

## Decide

- [ ] Copyright holder in `LICENSE` (currently the GitHub handle).
- [ ] Whether to publish to npm. If yes, remove `"private": true`, pick the `files` list, and
      confirm the package works from a packed tarball.
- [ ] Whether to file an upstream issue about command-launched subagents. Nothing has been filed.
- [ ] First release tag and a short changelog.

## Scrub

- [ ] `git grep -niE` for private team, provider and host names; local paths; personal
      e-mail addresses. Run it on the tree and on the full history (`git log -p --all`).
- [ ] Commit author is the GitHub noreply address on every commit.
- [ ] `docs/` and `examples/` contain no owner-specific names or settings.

## Then

- [ ] `gh repo edit ABWalters/opencode-virtual-models --visibility public --accept-visibility-change-consequences`
      (only after the owner agrees).
