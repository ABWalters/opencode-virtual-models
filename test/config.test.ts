import { expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { loadTeams, opencodeConfigDir, teamFilePath } from "../src/config.ts";
import { resolveRole } from "../src/teams.ts";

const repo = path.resolve(import.meta.dir, "..");

test("the default team file sits in the OpenCode config directory", () => {
  expect(teamFilePath(undefined, { OPENCODE_CONFIG_DIR: "/cfg/opencode" })).toBe(
    "/cfg/opencode/virtual-models.yaml",
  );
  expect(teamFilePath(undefined, { XDG_CONFIG_HOME: "/xdg" })).toBe(
    "/xdg/opencode/virtual-models.yaml",
  );
  expect(opencodeConfigDir({})).toBe(path.join(homedir(), ".config", "opencode"));
});

test("the `config` option overrides the default; relative paths use the config dir", () => {
  const env = { OPENCODE_CONFIG_DIR: "/cfg/opencode" };
  expect(teamFilePath("/elsewhere/teams.yaml", env)).toBe("/elsewhere/teams.yaml");
  expect(teamFilePath("teams/mine.yaml", env)).toBe("/cfg/opencode/teams/mine.yaml");
  expect(teamFilePath("~/teams.yaml", env)).toBe(path.join(homedir(), "teams.yaml"));
  expect(() => teamFilePath("", env)).toThrow("option `config` must be a non-empty path string");
  expect(() => teamFilePath(42, env)).toThrow("option `config` must be a non-empty path string");
});

test("a missing team file fails with a message that says what to do", async () => {
  const file = path.join(tmpdir(), `vm-missing-${Date.now()}`, "virtual-models.yaml");
  await expect(loadTeams(file)).rejects.toThrow(`team file not found at ${file}`);
  await expect(loadTeams(file)).rejects.toThrow("examples/virtual-models.yaml");
});

test("the example team file loads and every example role resolves for both roots", async () => {
  const file = path.join(repo, "examples", "virtual-models.yaml");
  const config = await loadTeams(file);
  for (const provider of ["anthropic", "openai"]) {
    for (const role of ["implementer", "reviewer", "oracle"]) {
      expect(() => resolveRole(config, { providerID: provider, id: "x" }, role)).not.toThrow();
    }
  }
});

test("each sample agent is bound to a role the example teams define", async () => {
  const dir = path.join(repo, "examples", "agents");
  const files = (await readdir(dir)).filter((name) => name.endsWith(".md"));
  expect(files.length).toBeGreaterThanOrEqual(2);
  const config = await loadTeams(path.join(repo, "examples", "virtual-models.yaml"));
  for (const file of files) {
    const match = /^model: virtual\/([a-z][a-z0-9-]*)$/m.exec(
      await readFile(path.join(dir, file), "utf8"),
    );
    expect(match, file).not.toBeNull();
    expect(
      () => resolveRole(config, { providerID: "anthropic", id: "x" }, match![1]!),
      file,
    ).not.toThrow();
  }
});
