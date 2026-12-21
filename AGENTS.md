# AGENTS.md

An OpenCode server plugin that resolves `virtual/<role>` subagent models to a team's concrete
model, chosen by the root session's model. Read `README.md` for behaviour.

## Layout

- `src/server.ts`: plugin entry (`opencode-virtual-models/server`). Registers the subagent hook.
- `src/subagent.ts`: rewrite rules for `subagent` calls, including locked roles and resume checks.
- `src/teams.ts`: team file parsing, team choice and role lookup. Pure.
- `src/config.ts`: team file location and loading. `src/session.ts`: root model lookup.
- `src/context.ts`: the slice of OpenCode's plugin API this plugin uses.
- `examples/`: a neutral team file and three sample agents. Users copy them; nothing loads them.
- `test/`: `bun test`. `harness.ts` is a fake OpenCode context.

## Rules

- Keep it public-safe. No private team or provider names, host paths, hostnames, personal
  cost or evaluation notes, or internal references in any file or commit. Check with
  `git grep` and `git log` before publishing.
- Example model IDs must exist. Check them against OpenCode's bundled catalogue
  (`packages/core/src/models-dev/snapshot.txt` in the OpenCode repo) or `opencode models`.
- Do not publish to npm, change repository visibility, or comment on upstream issues without
  the owner's say-so. `private: true` in `package.json` stays until the owner decides otherwise.
- Live checks run OpenCode with an isolated HOME and a local mock provider. Never use the real HOME.

## Checks

- `bun test` and `bun run typecheck`. CI runs both.
- Conventional commits, one line each.
