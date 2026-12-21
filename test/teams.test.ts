import { expect, test } from "bun:test";
import { formatRef, parseRef, parseTeams, resolveRole, selectTeam } from "../src/teams.ts";

const config = parseTeams({
  teams: {
    alpha: { implementer: "alpha/small#low", general: "alpha/mid#medium" },
    beta: { implementer: "beta/small" },
  },
  rules: [
    { parent: { provider: "alpha" }, team: "alpha" },
    { parent: { provider: "alpha", model: "special" }, team: "beta" },
    { parent: { provider: "alpha", model: "special" }, team: "alpha" },
  ],
});

test("a ref keeps its optional variant and formats back to the same text", () => {
  expect(parseRef("alpha/mid#medium")).toEqual({
    provider: "alpha",
    model: "mid",
    variant: "medium",
  });
  expect(parseRef("beta/small")).toEqual({ provider: "beta", model: "small" });
  expect(formatRef({ provider: "beta", model: "small" })).toBe("beta/small");
  expect(parseRef("no-slash")).toBeUndefined();
  expect(parseRef("a/b#c#d")).toBeUndefined();
});

test("a provider+model rule beats a provider rule; the earlier rule wins a tie", () => {
  expect(selectTeam(config, { providerID: "alpha", id: "special" })).toBe("beta");
  expect(selectTeam(config, { providerID: "alpha", id: "other" })).toBe("alpha");
});

test("a parent that matches no rule fails with the rules listed", () => {
  expect(() => selectTeam(config, { providerID: "gamma", id: "x" })).toThrow(
    "virtual-models: no team for parent gamma/x; rules: alpha->alpha",
  );
});

test("a team's role resolves to its ref, and a missing role fails", () => {
  expect(formatRef(resolveRole(config, { providerID: "alpha", id: "x" }, "general"))).toBe(
    "alpha/mid#medium",
  );
  expect(() => resolveRole(config, { providerID: "alpha", id: "special" }, "general")).toThrow(
    "virtual-models: team beta has no role general",
  );
});

test("malformed teams and rules fail with the problem named", () => {
  const fail = (value: unknown) => () => parseTeams(value, "my-options");
  expect(fail({ teams: { a: { general: "not-a-ref" } }, rules: [] })).toThrow(
    "virtual-models: my-options: team a role general: invalid model ref",
  );
  expect(fail({ teams: { a: { Bad_Role: "p/m" } }, rules: [] })).toThrow("invalid role name");
  expect(fail({ teams: { a: {} }, rules: [] })).toThrow("team a must map roles to models");
  expect(
    fail({
      teams: { a: { general: "p/m" } },
      rules: [{ parent: { provider: "p" }, team: "nope" }],
    }),
  ).toThrow("names unknown team nope");
  expect(fail({ teams: { a: { general: "p/m" } }, rules: [{ parent: {}, team: "a" }] })).toThrow(
    "needs parent.provider",
  );
  expect(
    fail({
      teams: { a: { general: "p/m" } },
      rules: [{ parent: { provider: "p", model: 3 }, team: "a" }],
    }),
  ).toThrow("parent.model must be a string");
});
