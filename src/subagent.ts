// `subagent` tool calls: rewrites a `virtual/<role>` model (or an agent bound to one) to the
// concrete model its root session's team gives that role. Runs at launch, before the child exists.

import type { PluginContext, ToolEvent } from "./context.ts";
import { rootModel } from "./session.ts";
import { formatRef, resolveRole, type Teams } from "./teams.ts";

export const VIRTUAL = "virtual";

/** The role of a `virtual/<role>` reference, or undefined for anything else. */
export function virtualRole(model: unknown): string | undefined {
  return typeof model === "string" && model.startsWith(`${VIRTUAL}/`)
    ? model.slice(VIRTUAL.length + 1)
    : undefined;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export async function rewriteSubagent(
  ctx: PluginContext,
  config: Teams,
  locked: ReadonlySet<string>,
  event: ToolEvent,
): Promise<void> {
  if (event.tool !== "subagent" || !isObject(event.input)) return;
  const input = event.input;
  const agentName = typeof input.agent === "string" ? input.agent : undefined;
  const agent =
    agentName === undefined ? undefined : (await ctx.agent.get({ agentID: agentName })).data;
  const managedRole = agent?.model?.providerID === VIRTUAL ? agent.model.id : undefined;

  if (agentName !== undefined && locked.has(agentName)) {
    const pinned = `virtual/${agentName}`;
    if (managedRole !== agentName)
      throw new Error(`virtual-models: ${agentName} must use ${pinned}.`);
    if (input.model !== undefined && input.model !== "" && input.model !== pinned) {
      throw new Error(`virtual-models: ${agentName} cannot override ${pinned}.`);
    }
  }

  const role = managedRole ?? virtualRole(input.model);
  if (role === undefined) return;
  // A managed agent with a non-string model is left for OpenCode's own validation.
  if (managedRole && input.model !== undefined && typeof input.model !== "string") return;
  const requestedRole = virtualRole(input.model);
  if (managedRole && requestedRole !== undefined && requestedRole !== role) {
    throw new Error(
      `virtual-models: agent ${agentName} uses virtual/${role}; ` +
        `cannot use virtual/${requestedRole}.`,
    );
  }
  // A concrete `provider/model` (with optional variant) on a managed agent is passed through.
  const explicit =
    managedRole &&
    typeof input.model === "string" &&
    input.model !== "" &&
    requestedRole === undefined
      ? input.model
      : undefined;
  const model =
    explicit ?? formatRef(resolveRole(config, await rootModel(ctx, event.sessionID), role));

  if (managedRole && typeof input.sessionID === "string") {
    await checkResume(ctx, input.sessionID, agentName, model);
  }
  if (explicit === undefined) event.input = { ...input, model };
}

/** Resuming keeps the child's model family and agent; a new tier is never applied silently. */
async function checkResume(
  ctx: PluginContext,
  childID: string,
  agent: string | undefined,
  model: string,
): Promise<void> {
  const child = await ctx.session.get({ sessionID: childID });
  const family = model.includes("#") ? model.slice(0, model.indexOf("#")) : model;
  const sameAgent = child.agent === undefined || child.agent === agent;
  const sameFamily =
    child.model !== undefined && `${child.model.providerID}/${child.model.id}` === family;
  if (!sameAgent || !sameFamily) {
    throw new Error(
      `virtual-models: resumed session ${childID} does not match agent ${agent} on ${model}. ` +
        "Resume it with its original agent and repeat its original model override, or start a " +
        "fresh child. Existing sessions are not re-tiered.",
    );
  }
}
