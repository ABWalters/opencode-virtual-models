// Locates and loads the user's team file. The file lives outside this package so the same
// package works on any machine with any providers.

import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { parseTeams, type Teams } from "./teams.ts";

export const TEAM_FILE_NAME = "virtual-models.yaml";

/** OpenCode's config directory: `OPENCODE_CONFIG_DIR`, else `$XDG_CONFIG_HOME/opencode`. */
export function opencodeConfigDir(env: Record<string, string | undefined> = process.env): string {
  if (env.OPENCODE_CONFIG_DIR) return env.OPENCODE_CONFIG_DIR;
  return path.join(env.XDG_CONFIG_HOME || path.join(homedir(), ".config"), "opencode");
}

/**
 * The team file's path: the plugin option `config` if set, else `virtual-models.yaml` in the
 * OpenCode config directory. A relative option is relative to that directory; `~/` is expanded.
 */
export function teamFilePath(option: unknown, env?: Record<string, string | undefined>): string {
  const dir = opencodeConfigDir(env);
  if (option === undefined) return path.join(dir, TEAM_FILE_NAME);
  if (typeof option !== "string" || option === "") {
    throw new Error("virtual-models: option `config` must be a non-empty path string");
  }
  const expanded = option.startsWith("~/") ? path.join(homedir(), option.slice(2)) : option;
  return path.resolve(dir, expanded);
}

export async function loadTeams(
  file: string,
  readText: (path: string) => Promise<string> = (path) => readFile(path, "utf8"),
): Promise<Teams> {
  let text: string;
  try {
    text = await readText(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(
        `virtual-models: team file not found at ${file}. Copy examples/virtual-models.yaml from ` +
          "the package there, or set the plugin option `config` to your file.",
      );
    }
    throw error;
  }
  return parseTeams(text, file);
}
