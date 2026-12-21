// Fake OpenCode context for the plugin's hook. Sessions and agent models are plain data.

import plugin from "../src/server.ts";
import type { Model, PluginContext, SessionInfo, ToolEvent } from "../src/context.ts";

export type Sessions = Record<string, SessionInfo>;

export function fakeContext(
  sessions: Sessions,
  agentModels: Record<string, Model | undefined> = {},
  options?: Record<string, unknown>,
) {
  const hooks: { tool?: (event: ToolEvent) => Promise<void> } = {};
  const ctx: PluginContext = {
    options,
    session: {
      get: async ({ sessionID }) => {
        const session = sessions[sessionID];
        if (!session) throw new Error(`no session ${sessionID}`);
        return session;
      },
    },
    agent: { get: async ({ agentID }) => ({ data: { model: agentModels[agentID] } }) },
    tool: {
      hook: async (_name, callback) => {
        hooks.tool = callback;
        return { dispose: async () => {} };
      },
    },
  };
  return { ctx, hooks };
}

/** Loads the plugin against `yaml` as its team file and returns a runner for the tool hook. */
export async function loadPlugin(
  yaml: string,
  sessions: Sessions,
  agentModels: Record<string, Model | undefined> = {},
  options: Record<string, unknown> = {},
) {
  const { ctx, hooks } = fakeContext(sessions, agentModels, {
    config: "/virtual/teams.yaml",
    ...options,
  });
  const cleanup = await plugin.setup(ctx, async () => yaml);
  return {
    cleanup,
    /** Runs the `execute.before` hook for `tool` and returns the input it leaves behind. */
    async call(tool: string, sessionID: string, input: unknown): Promise<unknown> {
      const event: ToolEvent = { tool, sessionID, input };
      await hooks.tool!(event);
      return event.input;
    },
    subagent(sessionID: string, input: unknown): Promise<unknown> {
      return this.call("subagent", sessionID, input);
    },
  };
}
