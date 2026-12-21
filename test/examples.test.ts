import { expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { readOptions } from "../src/options.ts";
import { resolveRole } from "../src/teams.ts";

const repo = path.resolve(import.meta.dir, "..");

async function shippedSnippet() {
  const config = JSON.parse(
    await readFile(path.join(repo, "examples", "opencode.snippet.json"), "utf8"),
  );
  const entry = config.plugins[0];
  return { entry, settings: readOptions(entry.options, () => {}) };
}

test("the shipped config snippet is valid, warns about nothing, and lists its options", async () => {
  const warnings: string[] = [];
  const config = JSON.parse(
    await readFile(path.join(repo, "examples", "opencode.snippet.json"), "utf8"),
  );
  readOptions(config.plugins[0].options, (message) => warnings.push(message));
  expect(warnings).toEqual([]);
  expect(Object.keys(config.plugins[0].options).sort()).toEqual(["lockedRoles", "rules", "teams"]);
});

test("every role the shipped teams define resolves for both example roots", async () => {
  const { settings } = await shippedSnippet();
  for (const provider of ["anthropic", "openai"]) {
    for (const role of ["implementer", "reviewer", "oracle"]) {
      expect(() =>
        resolveRole(settings.config, { providerID: provider, id: "x" }, role),
      ).not.toThrow();
    }
  }
});

test("each sample agent is bound to a role the shipped teams define", async () => {
  const { settings } = await shippedSnippet();
  const dir = path.join(repo, "examples", "agents");
  const files = (await readdir(dir)).filter((name) => name.endsWith(".md"));
  expect(files.length).toBeGreaterThanOrEqual(2);
  for (const file of files) {
    const match = /^model: virtual\/([a-z][a-z0-9-]*)$/m.exec(
      await readFile(path.join(dir, file), "utf8"),
    );
    expect(match, file).not.toBeNull();
    expect(
      () => resolveRole(settings.config, { providerID: "anthropic", id: "x" }, match![1]!),
      file,
    ).not.toThrow();
  }
});
