# Contributing

Thanks for looking. This plugin is small, so a short issue or a focused pull request works best.

## Reporting a problem

Open an issue with the bug report template. Leave out API keys, tokens and private paths. For a
security problem, use the private route in [SECURITY.md](SECURITY.md) instead.

## Making a change

1. Fork, branch from `main`, and keep one change per pull request.
2. Install and check. The rules and commands are in [AGENTS.md](AGENTS.md):

   ```sh
   bun install
   bun run check
   ```

   If the change touches a hook, a context shape or the OpenCode version, also run `bun run live`
   (it needs `opencode` on your PATH). See the README for what it covers.
3. Add a test for new behaviour. If a model is chosen, test the explicit-model case too.
4. Open a pull request. The template lists the checks.

Commit messages are one conventional line each, for example `fix: keep explicit subagent models`.
