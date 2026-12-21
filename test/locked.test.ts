import { expect, test } from "bun:test";
import { loadPlugin } from "./harness.ts";

const yaml = `teams:
  alpha:
    general: alpha/mid#medium
    expert: alpha/big#high
    designer: alpha/big#medium
rules:
  - parent: {provider: alpha}
    team: alpha
`;
const root = { id: "root", model: { providerID: "alpha", id: "x" } };
const sessions = { root };
const virtual = (id: string) => ({ providerID: "virtual", id });

test("without lockedRoles, an agent named like a role is an ordinary managed agent", async () => {
  const plugin = await loadPlugin(yaml, sessions, { expert: undefined });
  expect(await plugin.subagent("root", { agent: "expert", model: "beta/big#max" })).toEqual({
    agent: "expert",
    model: "beta/big#max",
  });
  expect(await plugin.subagent("root", { agent: "expert" })).toEqual({ agent: "expert" });
});

test("a locked role must bind its own virtual model and rejects every override", async () => {
  const plugin = await loadPlugin(
    yaml,
    sessions,
    { expert: virtual("expert") },
    { lockedRoles: ["expert"] },
  );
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
    const plugin = await loadPlugin(
      yaml,
      sessions,
      { expert: agentModel },
      { lockedRoles: ["expert"] },
    );
    await expect(plugin.subagent("root", { agent: "expert" })).rejects.toThrow(
      "expert must use virtual/expert",
    );
  }
});

test("only the configured locked roles are pinned", async () => {
  const plugin = await loadPlugin(
    yaml,
    sessions,
    { general: virtual("general") },
    { lockedRoles: ["expert"] },
  );
  const input = { agent: "general", model: "beta/big#max" };
  expect(await plugin.subagent("root", input)).toEqual(input);
});

test("lockedRoles must be a list of role names", async () => {
  await expect(loadPlugin(yaml, sessions, {}, { lockedRoles: "expert" })).rejects.toThrow(
    "option `lockedRoles` must be a list of role names",
  );
  await expect(loadPlugin(yaml, sessions, {}, { lockedRoles: ["Bad Role"] })).rejects.toThrow(
    "option `lockedRoles` must be a list of role names",
  );
});
