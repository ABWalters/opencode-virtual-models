import { expect, test } from "bun:test";
import { loadPlugin } from "./harness.ts";
import { anthropicRoot, options, sessionsWith, virtual } from "./fixtures.ts";

test("a bare virtual model resolves through the root's team", async () => {
  const plugin = await loadPlugin({ options, sessions: sessionsWith(anthropicRoot) });
  expect(await plugin.subagent("root", { model: "virtual/general" })).toEqual({
    model: "anthropic/claude-sonnet-5-5#high",
  });
  await plugin.cleanup();
});

test("an openai root resolves through the openai team, variant kept", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: sessionsWith({ providerID: "openai", id: "gpt-6.2-sol" }),
  });
  expect(await plugin.subagent("root", { model: "virtual/general" })).toEqual({
    model: "openai/gpt-6.1-terra#medium",
  });
});

test("a nested child's own model does not change the team; the root does", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: sessionsWith(anthropicRoot, { providerID: "openai", id: "gpt-6.2-sol" }),
  });
  expect(await plugin.subagent("child", { model: "virtual/general" })).toEqual({
    model: "anthropic/claude-sonnet-5-5#high",
  });
});

test("the most specific rule wins over a provider-wide rule", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: sessionsWith({ providerID: "opencode-go", id: "glm-5.3" }),
  });
  expect(await plugin.subagent("root", { model: "virtual/general" })).toEqual({
    model: "opencode-go/glm-5.3-flash#high",
  });
});

test("an unmatched root model and a role missing from its team both fail", async () => {
  const unmatched = await loadPlugin({
    options,
    sessions: sessionsWith({ providerID: "unknown", id: "x" }),
  });
  await expect(unmatched.subagent("root", { model: "virtual/general" })).rejects.toThrow(
    "virtual-models: no team for parent unknown/x",
  );
  const noRole = await loadPlugin({
    options: {
      ...options,
      teams: { ...options.teams, anthropic: { implementer: "anthropic/claude-haiku-5-5" } },
    },
    sessions: sessionsWith(anthropicRoot),
  });
  await expect(noRole.subagent("root", { model: "virtual/general" })).rejects.toThrow(
    "virtual-models: team anthropic has no role general",
  );
});

test("concrete overrides and non-subagent tools pass through untouched", async () => {
  const plugin = await loadPlugin({ options, sessions: sessionsWith(anthropicRoot) });
  const concrete = { model: "openai/gpt-6.1-terra#high" };
  expect(await plugin.subagent("root", concrete)).toBe(concrete);
  const other = { model: "virtual/general" };
  expect(await plugin.call("shell", "root", other)).toBe(other);
});

test("a bound agent gets the team default when its model is omitted", async () => {
  const agents = { general: virtual("general") };
  const plugin = await loadPlugin({ options, sessions: sessionsWith(anthropicRoot), agents });
  for (const model of [undefined, "", "virtual/general"]) {
    const input = model === undefined ? { agent: "general" } : { agent: "general", model };
    expect(await plugin.subagent("root", input)).toEqual({
      agent: "general",
      model: "anthropic/claude-sonnet-5-5#high",
    });
  }
  await expect(
    plugin.subagent("root", { agent: "general", model: "virtual/expert" }),
  ).rejects.toThrow("agent general uses virtual/general; cannot use virtual/expert");
});

test("a bound agent keeps an explicit concrete override and other fields", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: sessionsWith({ providerID: "unknown", id: "x" }),
    agents: { general: virtual("general") },
  });
  const input = { agent: "general", model: "openai/gpt-6#high", prompt: "hello", extra: 42 };
  expect(await plugin.subagent("root", input)).toEqual(input);
});

test("a non-string model on a bound agent is left for OpenCode to validate", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: sessionsWith({ providerID: "unknown", id: "x" }),
    agents: { general: virtual("general") },
  });
  for (const model of [null, 42, {}]) {
    const input = { agent: "general", model };
    expect(await plugin.subagent("root", input)).toBe(input);
  }
});

test("resuming a child keeps a matching family and rejects a different tier or agent", async () => {
  const agents = { general: virtual("general") };
  const matching = await loadPlugin({
    options,
    agents,
    sessions: sessionsWith(
      anthropicRoot,
      { providerID: "anthropic", id: "claude-sonnet-5-5" },
      "general",
    ),
  });
  expect(await matching.subagent("root", { agent: "general", sessionID: "child" })).toEqual({
    agent: "general",
    sessionID: "child",
    model: "anthropic/claude-sonnet-5-5#high",
  });
  const otherTier = await loadPlugin({
    options,
    agents,
    sessions: sessionsWith(
      anthropicRoot,
      { providerID: "anthropic", id: "claude-haiku-5-5" },
      "general",
    ),
  });
  await expect(
    otherTier.subagent("root", { agent: "general", sessionID: "child" }),
  ).rejects.toThrow("Existing sessions are not re-tiered");
  const wrongAgent = await loadPlugin({
    options,
    agents,
    sessions: sessionsWith(
      anthropicRoot,
      { providerID: "anthropic", id: "claude-sonnet-5-5" },
      "implementer",
    ),
  });
  await expect(
    wrongAgent.subagent("root", { agent: "general", sessionID: "child" }),
  ).rejects.toThrow("does not match agent general");
});

test("resuming an overridden child needs the same explicit model family", async () => {
  const override = await loadPlugin({
    options,
    agents: { general: virtual("general") },
    sessions: sessionsWith(
      anthropicRoot,
      { providerID: "openai", id: "gpt-6", variant: "low" },
      "general",
    ),
  });
  const input = { agent: "general", sessionID: "child", model: "openai/gpt-6#high" };
  expect(await override.subagent("root", input)).toEqual(input);
  await expect(override.subagent("root", { ...input, model: "openai/other#high" })).rejects.toThrow(
    "does not match agent general",
  );
  await expect(override.subagent("root", { agent: "general", sessionID: "child" })).rejects.toThrow(
    "does not match agent general",
  );
});

test("invalid options fail at setup", async () => {
  await expect(
    loadPlugin({ options: { teams: [], rules: [] }, sessions: sessionsWith(anthropicRoot) }),
  ).rejects.toThrow("expected a `teams` map and a `rules` list");
  await expect(
    loadPlugin({ options: undefined, sessions: sessionsWith(anthropicRoot) }),
  ).rejects.toThrow("`teams` and `rules` are required");
});
