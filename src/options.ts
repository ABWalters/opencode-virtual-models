// Reads the plugin's options: the only place teams and rules are defined. Unknown names warn.

import { parseTeams, ROLE, type Teams } from "./teams.ts";

export const KNOWN_OPTIONS = ["teams", "rules", "lockedRoles"] as const;

export type Settings = { config: Teams; locked: ReadonlySet<string> };

export function readOptions(
  options: Record<string, unknown> | undefined,
  warn: (message: string) => void = (message) => console.warn(message),
): Settings {
  const given = options ?? {};
  for (const name of Object.keys(given)) {
    if (!(KNOWN_OPTIONS as readonly string[]).includes(name)) {
      warn(
        `virtual-models: unknown option "${name}" is ignored. ` +
          `Known options: ${KNOWN_OPTIONS.join(", ")}.`,
      );
    }
  }
  if (given.teams === undefined || given.rules === undefined) {
    throw new Error(
      "virtual-models: plugin options `teams` and `rules` are required; see the README.",
    );
  }
  return {
    config: parseTeams({ teams: given.teams, rules: given.rules }, "options"),
    locked: lockedRoles(given.lockedRoles),
  };
}

/** Option `lockedRoles`: agents named after these roles must bind their own `virtual/<role>`. */
function lockedRoles(value: unknown): ReadonlySet<string> {
  if (value === undefined) return new Set();
  if (
    !Array.isArray(value) ||
    !value.every((role) => typeof role === "string" && ROLE.test(role))
  ) {
    throw new Error("virtual-models: option `lockedRoles` must be a list of role names");
  }
  return new Set(value as string[]);
}
