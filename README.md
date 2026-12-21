# opencode-virtual-models

Virtual models that follow your main model. A subagent set to `virtual/<role>` runs the model
that your main session's team gives that role. Change your main model and your whole team
changes with it. You do not need a suite of agent files for each provider.

```yaml
# virtual-models.yaml
teams:
  anthropic:
    implementer: anthropic/claude-haiku-5-5#medium
    oracle: openai/gpt-6.2-sol#high # a second opinion from another model family
  openai:
    implementer: openai/gpt-6.1-terra#medium
    oracle: openai/gpt-6.2-sol#xhigh
rules:
  - parent: { provider: anthropic }
    team: anthropic
  - parent: { provider: openai }
    team: openai
```

With an Anthropic main model, `implementer` runs Haiku at medium effort and `oracle` runs
GPT-6.2 Sol. With an OpenAI main model, the same roles run OpenAI models.

## Install

This package is not on npm yet. Clone it, then point OpenCode at the clone. Both steps use
OpenCode's config directory (`~/.config/opencode`, or `$OPENCODE_CONFIG_DIR`):

1. Add the plugin to `opencode.json`:

   ```json
   {
     "plugins": [{ "package": "/path/to/opencode-virtual-models" }]
   }
   ```

2. Copy the example team file and edit its model IDs:

   ```sh
   cp /path/to/opencode-virtual-models/examples/virtual-models.yaml ~/.config/opencode/
   ```

3. Optional: copy the sample agents and bind them to roles:

   ```sh
   cp /path/to/opencode-virtual-models/examples/agents/*.md ~/.config/opencode/agents/
   ```

   An agent with `model: virtual/implementer` runs the team's `implementer` model when it
   starts. Its frontmatter can set permissions as usual.

## Configuration

The team file is `virtual-models.yaml` in the OpenCode config directory. Plugin options
(the `options` object next to `package`) change this:

| Option        | Default                            | Meaning                                                                         |
| ------------- | ---------------------------------- | ------------------------------------------------------------------------------- |
| `config`      | `<config dir>/virtual-models.yaml` | Team file. Relative paths start at the config dir.                              |
| `lockedRoles` | `[]`                               | Agents named after these roles must bind `virtual/<role>` and take no override. |

```json
{ "package": "/path/to/opencode-virtual-models", "options": { "lockedRoles": ["oracle"] } }
```

## Rules

- A subagent whose agent is bound to `virtual/<role>` uses the team default when its call
  omits `model`, or uses `virtual/<role>` itself. A concrete `provider/model#variant` in the
  call is passed through to OpenCode. A different virtual role is rejected.
- The root session's model chooses the team. A nested child's model does not. The most
  specific rule wins (provider and model beat provider alone).
- There is no fallback. A root model that matches no rule, or a team without the role, fails
  the call with a message that names both.
- Resuming a child needs the same model family and the same agent. A different tier is not
  applied silently. Start a fresh child instead.
- A missing team file is reported in OpenCode's log as `failed to load plugin`. OpenCode keeps
  running without the plugin.

## Tested with

OpenCode 2.5.1, on Bun 1.4.5 (`Bun.YAML`). The unit tests run under Bun. A live run used
OpenCode with a local mock provider: the tool-launched path resolved as intended, and the
command-launched path hit the limitation below.

## Limitations

- **Command-launched subagents do not resolve.** A command with `subtask: true` whose agent
  is bound to `virtual/<role>` fails with `Model unavailable: virtual/<role>`. OpenCode
  checks the model before any request, so no plugin hook runs in time. The public
  `experimental.model.resolve` hook cannot help: it runs after that check, and it may only
  switch to another model from the same provider. Workaround: set a concrete `model:` in the
  command's frontmatter, or launch the subagent with the `subagent` tool. Verified live.
- **Resolution is at launch.** A subagent keeps the model it got when it started. Changing
  your main model later changes only new children.
- **Tied to OpenCode's plugin API.** The plugin uses the `subagent` tool hook and the session
  and agent lookups of OpenCode 2.5.1. Re-check it after each OpenCode upgrade.
- **Team models are not checked at startup.** A wrong model ID fails when a subagent runs it.
  Check IDs with `opencode models`.
- **Bun only.** The team file is parsed with `Bun.YAML`, which OpenCode's Bun runtime provides.

## How this differs from pi's virtual models

pi's virtual models pick a physical model for each request through a `route` callback. The
route can also keep a turn on the model that started it. This plugin resolves once, when a
subagent starts and records that concrete model on the child session. So pi routes every
request, while this plugin decides once per subagent.
(I read pi's behaviour from its public docs, not its code.)

## Development

```sh
bun install
bun test
bun run typecheck
```

## Licence

MIT. See [LICENSE](LICENSE).
