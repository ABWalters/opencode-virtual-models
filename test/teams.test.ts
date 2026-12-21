import { expect, test } from "bun:test";
import { formatRef, parseRef, parseTeams, resolveRole, selectTeam } from "../src/teams.ts";

const config = parseTeams(`teams:
  alpha:
    implementer: alpha/small#low
    general: alpha/mid#medium
  beta:
    implementer: beta/small
rules:
  - parent: {provider: alpha}
    team: alpha
  - parent: {provider: alpha, model: special}
    team: beta
  - parent: {provider: alpha, model: special}
    team: alpha
`);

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

test("a root model that matches no rule fails with the rules listed", () => {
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

test("malformed team files fail parsing with the file and the problem named", () => {
  const fail = (text: string) => () => parseTeams(text, "my.yaml");
  expect(fail("teams: {a: {general: not-a-ref}}\nrules: []")).toThrow(
    "virtual-models: my.yaml: team a role general: invalid model ref",
  );
  expect(fail("teams: {a: {Bad_Role: p/m}}\nrules: []")).toThrow("invalid role name");
  expect(fail("teams: {a: {}}\nrules: []")).toThrow("team a must map roles to models");
  expect(fail("teams: {a: {general: p/m}}\nrules: [{parent: {provider: p}, team: nope}]")).toThrow(
    "names unknown team nope",
  );
  expect(fail("teams: {a: {general: p/m}}\nrules: [{parent: {}, team: a}]")).toThrow(
    "needs parent.provider",
  );
  expect(fail("teams: [unclosed")).toThrow("not valid YAML");
});
