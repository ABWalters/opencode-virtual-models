import { expect, test } from "bun:test";
import { readOptions } from "../src/options.ts";
import { options } from "./fixtures.ts";

test("known options produce no warnings", () => {
  const warnings: string[] = [];
  readOptions({ ...options, lockedRoles: [] }, (message) => warnings.push(message));
  expect(warnings).toEqual([]);
});

test("an unknown option name warns and is ignored; the teams still load", () => {
  const warnings: string[] = [];
  const settings = readOptions({ ...options, teamz: {}, config: "x.yaml" }, (message) =>
    warnings.push(message),
  );
  expect(warnings).toHaveLength(2);
  expect(warnings[0]).toContain('unknown option "teamz" is ignored');
  expect(warnings[1]).toContain('unknown option "config" is ignored');
  expect(settings.config.rules).toHaveLength(options.rules.length);
});

test("a config-file option is unknown now and only warns", () => {
  const warnings: string[] = [];
  readOptions({ ...options, config: "/some/file.yaml" }, (message) => warnings.push(message));
  expect(warnings[0]).toContain('unknown option "config"');
});

test("teams and rules are required", () => {
  expect(() => readOptions({ teams: options.teams }, () => {})).toThrow(
    "`teams` and `rules` are required",
  );
  expect(() => readOptions(undefined, () => {})).toThrow("`teams` and `rules` are required");
});

test("lockedRoles defaults to none and is read as a set", () => {
  expect(readOptions(options, () => {}).locked.size).toBe(0);
  expect([...readOptions({ ...options, lockedRoles: ["oracle"] }, () => {}).locked]).toEqual([
    "oracle",
  ]);
});
