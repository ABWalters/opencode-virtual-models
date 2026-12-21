// OpenCode server plugin entry. Loaded by OpenCode from `opencode-virtual-models/server`.

import type { PluginContext } from "./context.ts";
import { readOptions } from "./options.ts";
import { rewriteSubagent } from "./subagent.ts";

export const PLUGIN_ID = "virtual-models";

export async function setup(ctx: PluginContext): Promise<() => Promise<void>> {
  const { config, locked } = readOptions(ctx.options);
  const tool = await ctx.tool.hook("execute.before", (event) =>
    rewriteSubagent(ctx, config, locked, event),
  );
  return async () => {
    await tool.dispose();
  };
}

export default { id: PLUGIN_ID, setup };
