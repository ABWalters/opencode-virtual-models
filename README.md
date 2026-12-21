# opencode-virtual-models

Virtual models that follow your main model. A subagent set to `virtual/<role>` runs the model
that your main session's team gives that role. Change your main model and your whole team
changes with it. You do not need a suite of agent files for each provider.

```json
{
  "plugins": [
    {
      "package": "/path/to/opencode-virtual-models",
      "options": {
        "teams": {
          "anthropic": {
            "implementer": "anthropic/claude-haiku-5-5#medium",
            "oracle": "openai/gpt-6.2-sol#high"
          },
          "openai": {
            "implementer": "openai/gpt-6.1-terra#medium",
            "oracle": "openai/gpt-6.2-sol#xhigh"
          }
        },
        "rules": [
          { "parent": { "provider": "anthropic" }, "team": "anthropic" },
          { "parent": { "provider": "openai" }, "team": "openai" }
        ]
      }
    }
  ]
}
```

With an Anthropic main model, `implementer` runs Haiku at medium effort and `oracle` runs
GPT-6.2 Sol. With an OpenAI main model, the same roles run OpenAI models.

## Install

This package is not on npm. Add the release tag to your OpenCode config
(`~/.config/opencode/opencode.json`, or `$OPENCODE_CONFIG_DIR`). OpenCode fetches it from GitHub
on first start and caches it. The full example is
[`examples/opencode.snippet.json`](examples/opencode.snippet.json).

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "github:ABWalters/opencode-virtual-models#v0.1.0",
      "options": {
        "teams": {
          "anthropic": { "implementer": "anthropic/claude-haiku-5-5#medium" }
        },
        "rules": [{ "parent": { "provider": "anthropic" }, "team": "anthropic" }]
      }
    }
  ]
}
```

The `#v0.1.0` tag pins the version. To upgrade, change the tag to a newer release (see [CHANGELOG.md](CHANGELOG.md)) and
restart OpenCode. `opencode plugin check` reports newer tags. For development, set `package` to a
path to your clone instead.

Optional: copy the sample agents into `~/.config/opencode/agents/`. An agent with
`model: virtual/implementer` runs the team's `implementer` model when it starts:

```sh
cp /path/to/opencode-virtual-models/examples/agents/*.md ~/.config/opencode/agents/
```

## Options

Teams and rules are defined only in the plugin's `options`. There is no separate team file.

| Option        | Required          | Meaning                                                                                    |
| ------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| `teams`       | yes               | Map of team name to roles. Each role maps to `provider/model` or `provider/model#variant`. |
| `rules`       | yes               | Which team a parent model uses: `{ "parent": { "provider", "model"? }, "team" }`.          |
| `lockedRoles` | no (default `[]`) | Agents named after these roles must bind `virtual/<role>` and take no override.            |

Any other option name is ignored, and OpenCode's log gets a warning that names it.

Changes to options are picked up when OpenCode reloads its configuration (`opencode reload`
for a running server).

## Rules

- **Explicit models always win.** A concrete `provider/model#variant` in a subagent call, in a
  command's `model:`, on a session started with `-m`, from the picker or from the API is kept.
  The plugin never replaces it.
- **Tool calls.** A subagent whose agent is bound to `virtual/<role>` gets the team's model when
  its call omits `model`, or uses `virtual/<role>` itself. A different virtual role is rejected.
- **Command, CLI and API launches.** A child session (a `subtask` command, or a subagent started
  without the tool) whose model is still `virtual/<role>` is resolved before its first prompt.
- **Root sessions.** A root session on a virtual-bound agent is resolved only if it has no model
  at all. That is the case for `opencode run --agent <agent>` without `-m`. The team is chosen by
  the server default model. A root with any model keeps it.
- **The team follows the parent.** The most specific rule wins (provider and model beat provider
  alone). A nested child's own model does not change the team; the root's model does.
- **No fallback.** A parent that matches no rule, or a team without the role, fails with a message
  that names both.
- **Resume.** Resuming a child needs the same model family and the same agent. A different tier is
  never applied silently; start a fresh child instead.

## Tested with

OpenCode 2.5.1, on Bun 1.4.5. Unit tests run under Bun. `bun run live` runs the shipped config
against the real OpenCode binary and an in-process mock provider. It checks each launch path and
the explicit-model cases. It uses a throwaway HOME and no real provider.

## Limitations

- **The prompt hook depends on OpenCode's ordering.** Child resolution runs in OpenCode's prompt
  preparation, before the model is chosen for the run. A future OpenCode that changes this order
  would fail the command and CLI checks in `bun run live`. Re-run it after each upgrade.
- **Root sessions depend on what OpenCode records.** Root resolution assumes every explicit model
  choice is stored on the session. The paths the live check covers (`-m`, the API, the command
  endpoint) store it. The interactive picker was checked only in the source, not live.
- **Resolution happens at launch.** A subagent keeps the model it started with. Changing the root
  model later changes only new children.
- **Models are not checked at startup.** A wrong model ID fails when a subagent runs it. Check IDs
  with `opencode models`.
- **Cross-provider roles need that provider.** A team that names another provider works only if
  OpenCode has credentials for it. Otherwise the run fails with `Model unavailable`.
- **Bun only.** The plugin uses Bun's runtime, as OpenCode does.

## How this differs from pi's virtual models

pi's virtual models pick a physical model for each request through a `route` callback. The route
can also keep a turn on the model that started it. This plugin resolves once per child, when the
child's first prompt runs. It records the chosen model on the child session. So pi routes every
request, while this plugin decides once per subagent. (I read pi's behaviour from its public docs,
not its code.)

## Development

```sh
bun install
bun run check   # typecheck, unit tests, formatting
bun run live    # isolated live check against the real OpenCode binary (needs `opencode` on PATH)
```

## Contributing and security

Contributions are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Report vulnerabilities
privately, as described in [SECURITY.md](SECURITY.md).

## Licence

MIT. See [LICENSE](LICENSE).
