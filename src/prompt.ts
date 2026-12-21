// Runs before each prompt, so it covers launches that skip the `subagent` tool: commands with
// `subtask`, agents started from the CLI, and sessions created through the API.
//
// It never replaces a concrete model. A child is resolved only when its model is still virtual,
// which means its agent or command bound a role and no explicit model was given. A root session
// is resolved only when it has no model at all: nothing was chosen with `-m`, the picker, the API
// or an earlier prompt. OpenCode stores every explicit choice on the session; a configured default
// is not stored there. Such a root then uses the team of the server default model.

import type { Model, PluginContext } from "./context.ts";
import { rootModel } from "./session.ts";
import { VIRTUAL } from "./subagent.ts";
import { resolveRole, type ModelRef, type Parent, type Teams } from "./teams.ts";

const toModel = (ref: ModelRef): Model => ({
  providerID: ref.provider,
  id: ref.model,
  ...(ref.variant ? { variant: ref.variant } : {}),
});

export async function resolvePrompt(
  ctx: PluginContext,
  config: Teams,
  sessionID: string,
): Promise<void> {
  const session = await ctx.session.get({ sessionID });

  if (session.parentID !== undefined) {
    if (session.model?.providerID !== VIRTUAL) return;
    const ref = resolveRole(config, await rootModel(ctx, session.id), session.model.id);
    await ctx.session.switchModel({ sessionID: session.id, model: toModel(ref) });
    return;
  }

  if (session.model !== undefined || session.agent === undefined) return;
  const role = (await ctx.agent.get({ agentID: session.agent })).data.model;
  if (role?.providerID !== VIRTUAL) return;
  const fallback = await ctx.model.default.get();
  // Without a server default there is no team to choose; OpenCode reports its own error.
  if (fallback === undefined) return;
  const parent: Parent = { providerID: fallback.providerID, id: fallback.modelID };
  const ref = resolveRole(config, parent, role.id);
  await ctx.session.switchModel({ sessionID: session.id, model: toModel(ref) });
}
