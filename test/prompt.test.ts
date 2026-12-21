import { expect, test } from "bun:test";
import { loadPlugin } from "./harness.ts";
import { anthropicRoot, options, virtual } from "./fixtures.ts";
import type { Model, SessionInfo } from "../src/context.ts";
import type { Sessions } from "./harness.ts";

const haikuMedium: Model = { providerID: "anthropic", id: "claude-haiku-5-5", variant: "medium" };
const openaiDefault = { providerID: "openai", modelID: "gpt-6.2-sol" };
const sessions = (root: Model | undefined, child?: SessionInfo): Sessions => ({
  root: { id: "root", model: root, agent: "orchestrator" },
  child: child ?? {
    id: "child",
    parentID: "root",
    agent: "implementer",
    model: virtual("implementer"),
  },
});

test("a command-launched child on a virtual role switches to its team model before its prompt", async () => {
  const plugin = await loadPlugin({ options, sessions: sessions(anthropicRoot) });
  await plugin.prompt("child");
  expect(plugin.switches).toEqual([{ sessionID: "child", model: haikuMedium }]);
});

test("a cross-provider role resolves to the team's provider", async () => {
  const data = sessions(
    { providerID: "openai", id: "gpt-6.2-sol" },
    {
      id: "child",
      parentID: "root",
      agent: "oracle",
      model: virtual("general"),
    },
  );
  const plugin = await loadPlugin({ options, sessions: data });
  await plugin.prompt("child");
  expect(plugin.switches).toEqual([
    { sessionID: "child", model: { providerID: "openai", id: "gpt-6.1-terra", variant: "medium" } },
  ]);
});

test("a child resolves once: a later prompt does not switch it again", async () => {
  const plugin = await loadPlugin({ options, sessions: sessions(anthropicRoot) });
  await plugin.prompt("child");
  await plugin.prompt("child");
  expect(plugin.switches).toHaveLength(1);
});

test("a child with an explicit model is never switched", async () => {
  const explicit: SessionInfo = {
    id: "child",
    parentID: "root",
    agent: "implementer",
    model: { providerID: "openai", id: "gpt-6.1-terra", variant: "low" },
  };
  const plugin = await loadPlugin({ options, sessions: sessions(anthropicRoot, explicit) });
  await plugin.prompt("child");
  expect(plugin.switches).toEqual([]);
});

test("a child without a model is left to OpenCode", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: sessions(anthropicRoot, { id: "child", parentID: "root", agent: "implementer" }),
  });
  await plugin.prompt("child");
  expect(plugin.switches).toEqual([]);
});

test("a grandchild resolves through the root's team, not its parent's model", async () => {
  const data: Sessions = {
    root: { id: "root", model: { providerID: "openai", id: "gpt-6.2-sol" } },
    mid: {
      id: "mid",
      parentID: "root",
      model: { providerID: "anthropic", id: "claude-sonnet-5-5" },
    },
    leaf: { id: "leaf", parentID: "mid", agent: "implementer", model: virtual("implementer") },
  };
  const plugin = await loadPlugin({ options, sessions: data });
  await plugin.prompt("leaf");
  expect(plugin.switches[0]?.model).toEqual({
    providerID: "openai",
    id: "gpt-6.1-terra",
    variant: "low",
  });
});

test("a child whose root matches no rule fails the prompt", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: sessions({ providerID: "unknown", id: "x" }),
  });
  await expect(plugin.prompt("child")).rejects.toThrow(
    "virtual-models: no team for parent unknown/x",
  );
  expect(plugin.switches).toEqual([]);
});

test("a root with no model and a bound agent uses the team of the server default", async () => {
  const data: Sessions = {
    root: { id: "root", agent: "implementer" },
  };
  const plugin = await loadPlugin({
    options,
    sessions: data,
    agents: { implementer: virtual("implementer") },
    defaultModel: { providerID: "anthropic", modelID: "claude-opus-5-5" },
  });
  await plugin.prompt("root");
  expect(plugin.switches).toEqual([{ sessionID: "root", model: haikuMedium }]);
});

test("a root with no model and a bound agent but no server default is left untouched", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: { root: { id: "root", agent: "implementer" } },
    agents: { implementer: virtual("implementer") },
  });
  await plugin.prompt("root");
  expect(plugin.switches).toEqual([]);
});

test("a root with an explicit model keeps it, even when its agent is bound to a role", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: {
      root: {
        id: "root",
        agent: "implementer",
        model: { providerID: "openai", id: "gpt-6.2-sol" },
      },
    },
    agents: { implementer: virtual("implementer") },
    defaultModel: { providerID: "anthropic", modelID: "claude-opus-5-5" },
  });
  await plugin.prompt("root");
  expect(plugin.switches).toEqual([]);
});

test("a root with no model and an unbound agent is left untouched", async () => {
  const plugin = await loadPlugin({
    options,
    sessions: { root: { id: "root", agent: "orchestrator" } },
    agents: { orchestrator: undefined },
    defaultModel: openaiDefault,
  });
  await plugin.prompt("root");
  expect(plugin.switches).toEqual([]);
});
