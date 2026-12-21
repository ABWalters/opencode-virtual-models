// OpenCode server plugin entry. Loaded by OpenCode from `opencode-virtual-models/server`.

import type { PluginContext } from "./context.ts";
import { readOptions } from "./options.ts";
import { resolvePrompt } from "./prompt.ts";
import { rewriteSubagent } from "./subagent.ts";

export const PLUGIN_ID = "virtual-models";

export async function setup(ctx: PluginContext): Promise<() => Promise<void>> {
  const { config, locked } = readOptions(ctx.options);
  const tool = await ctx.tool.hook("execute.before", (event) =>
    rewriteSubagent(ctx, config, locked, event),
  );
  const prompt = await ctx.session.hook("prompt", (event) =>
    resolvePrompt(ctx, config, event.sessionID),
  );
  return async () => {
    await tool.dispose();
    await prompt.dispose();
  };
}

export default { id: PLUGIN_ID, setup };
