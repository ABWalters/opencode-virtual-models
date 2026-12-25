# AGENTS.md

This is a public repository. Never commit personal details, machine paths, hosts, secrets or private project names.

An OpenCode server plugin that resolves `virtual/<role>` models to a team's concrete model, chosen
by the root session's model. Read `README.md` for behaviour.

## Public repo

This repo is public (or will be).

- Keep personal config, details and data out of everything, including mocks, designs, fixtures
  and sample data. Use made-up examples.
- Never commit secrets or personal or sensitive information.
- Design secrets handling, CI workflows and automation to resist attack, including from
  untrusted pull requests and input.

## Layout

- `src/server.ts`: plugin entry (`opencode-virtual-models/server`). Registers the `subagent` tool hook
  and the `prompt` session hook.
- `src/options.ts`: reads plugin options (`teams`, `rules`, `lockedRoles`). Unknown names warn.
  Teams are defined nowhere else.
- `src/teams.ts`: validation, team choice from a parent model, role lookup. Pure.
- `src/subagent.ts`: rules for `subagent` tool calls, including locked roles and resume checks.
- `src/prompt.ts`: rules before each prompt: child sessions on a virtual model, and root sessions
  with no model.
- `src/session.ts`: root model lookup. `src/context.ts`: the slice of OpenCode's plugin API used.
- `examples/opencode.snippet.json`: the shipped config. `examples/agents/`: three sample agents.
- `scripts/live-check.ts`: isolated live check (`bun run live`).
- `test/`: `bun test`. `harness.ts` is a fake OpenCode context. Its shapes must match OpenCode;
  check them against the OpenCode source (plugin API in `packages/plugin/src/promise`, client types
  in `packages/client/src/promise/generated`).

## Rules

- Explicit models are never replaced. Any change to `src/prompt.ts` or `src/subagent.ts` needs a
  test for the explicit case as well as the virtual case.
- Unit tests do not prove the plugin works in OpenCode. Run `bun run live` after any change to a hook,
  a context shape or the OpenCode version. It caught a wrong plugin API shape that unit tests missed.
- Keep it public-safe. No private team or provider names, host paths, hostnames, personal cost or
  evaluation notes, or internal references in any file or commit. Check with `git grep` and
  `git log` before publishing.
- Example model IDs must exist. Check them against OpenCode's bundled catalogue
  (`packages/core/src/models-dev/snapshot.txt` in the OpenCode repo) or `opencode models`.
- Live checks use an isolated HOME and an in-process mock. Never point them at the real HOME or a
  real provider. Scratch goes to `VM_LIVE_ROOT`; `/tmp` can be small.
- Do not publish to npm, change repository visibility, or comment on upstream issues without the
  owner's say-so. `private: true` in `package.json` stays until the owner decides otherwise.

## Checks

- `bun run check` (typecheck, unit tests, format check). CI runs the same.
- `bun run live` for any change touching hooks or the OpenCode version.
- Conventional commits, one line each.
