# Changelog

## 0.1.0

First release.

- Virtual models: an agent bound to `virtual/<role>` runs the model its root session's team gives
  that role.
- Teams and rules are set only in the plugin's `options`.
- Explicit models are always kept, for tool calls, commands, the CLI and the API.
- Command, CLI and API child sessions are resolved before their first prompt.
- `lockedRoles` option to require agents to bind their own role.
- Unknown options are warned about in the OpenCode log.
- Install from the tag: `github:ABWalters/opencode-virtual-models#v0.1.0`.
