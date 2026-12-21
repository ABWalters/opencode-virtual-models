// OpenCode server plugin entry. Loaded by OpenCode from `opencode-virtual-models/server`.

import { loadTeams, teamFilePath } from "./config.ts";
import type { PluginContext } from "./context.ts";
import { rewriteSubagent } from "./subagent.ts";
import { ROLE } from "./teams.ts";

export const PLUGIN_ID = "virtual-models";

/** Option `lockedRoles`: agents named after these roles must use their own `virtual/<role>`. */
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

export async function setup(
  ctx: PluginContext,
  readText?: (path: string) => Promise<string>,
): Promise<() => Promise<void>> {
  const config = await loadTeams(teamFilePath(ctx.options?.config), readText);
  const locked = lockedRoles(ctx.options?.lockedRoles);
  const subagent = await ctx.tool.hook("execute.before", (event) =>
    rewriteSubagent(ctx, config, locked, event),
  );
  return async () => {
    await subagent.dispose();
  };
}

export default { id: PLUGIN_ID, setup };
