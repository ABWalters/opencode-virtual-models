import { expect, test } from "bun:test";
import { loadPlugin } from "./harness.ts";
import { virtual } from "./fixtures.ts";

const options = {
  teams: {
    alpha: {
      general: "alpha/mid#medium",
      expert: "alpha/big#high",
      designer: "alpha/big#medium",
    },
  },
  rules: [{ parent: { provider: "alpha" }, team: "alpha" }],
};
const sessions = { root: { id: "root", model: { providerID: "alpha", id: "x" } } };

test("without lockedRoles, an agent named like a role is an ordinary bound agent", async () => {
  const plugin = await loadPlugin({ options, sessions, agents: {} });
  expect(await plugin.subagent("root", { agent: "expert", model: "beta/big#max" })).toEqual({
    agent: "expert",
    model: "beta/big#max",
  });
  expect(await plugin.subagent("root", { agent: "expert" })).toEqual({ agent: "expert" });
});

test("a locked role must bind its own virtual model and rejects every override", async () => {
  const plugin = await loadPlugin({
    options: { ...options, lockedRoles: ["expert"] },
    sessions,
    agents: { expert: virtual("expert") },
  });
  expect(await plugin.subagent("root", { agent: "expert" })).toEqual({
    agent: "expert",
    model: "alpha/big#high",
  });
  expect(await plugin.subagent("root", { agent: "expert", model: "virtual/expert" })).toEqual({
    agent: "expert",
    model: "alpha/big#high",
  });
  for (const model of ["beta/big#max", "virtual/general", null, 42]) {
    await expect(plugin.subagent("root", { agent: "expert", model })).rejects.toThrow(
      "expert cannot override",
    );
  }
});

test("a locked role not bound to its own virtual model fails", async () => {
  for (const agentModel of [undefined, { providerID: "alpha", id: "big" }, virtual("general")]) {
    const plugin = await loadPlugin({
      options: { ...options, lockedRoles: ["expert"] },
      sessions,
      agents: { expert: agentModel },
    });
    await expect(plugin.subagent("root", { agent: "expert" })).rejects.toThrow(
      "expert must use virtual/expert",
    );
  }
});

test("only the configured locked roles are pinned", async () => {
  const plugin = await loadPlugin({
    options: { ...options, lockedRoles: ["expert"] },
    sessions,
    agents: { general: virtual("general") },
  });
  const input = { agent: "general", model: "beta/big#max" };
  expect(await plugin.subagent("root", input)).toEqual(input);
});

test("lockedRoles must be a list of role names", async () => {
  await expect(
    loadPlugin({ options: { ...options, lockedRoles: "expert" }, sessions }),
  ).rejects.toThrow("option `lockedRoles` must be a list of role names");
  await expect(
    loadPlugin({ options: { ...options, lockedRoles: ["Bad Role"] }, sessions }),
  ).rejects.toThrow("option `lockedRoles` must be a list of role names");
});
