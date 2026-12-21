// Session helpers shared by both hooks.

import type { PluginContext } from "./context.ts";
import type { Parent } from "./teams.ts";

const MAX_DEPTH = 32;

/** The model of the top-most session above `sessionID`, which chooses the team. */
export async function rootModel(ctx: PluginContext, sessionID: string): Promise<Parent> {
  let session = await ctx.session.get({ sessionID });
  for (let depth = 0; session.parentID; depth++) {
    if (depth >= MAX_DEPTH) {
      throw new Error(`virtual-models: session ${sessionID} is nested deeper than ${MAX_DEPTH}`);
    }
    session = await ctx.session.get({ sessionID: session.parentID });
  }
  if (!session.model) throw new Error(`virtual-models: root session ${session.id} has no model`);
  return session.model;
}
