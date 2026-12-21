// Fake OpenCode context for the plugin. Sessions, agents and the default model are plain data;
// `switchModel` writes back into the sessions, as OpenCode does.

import plugin from "../src/server.ts";
import type {
  DefaultModel,
  Model,
  PluginContext,
  PromptEvent,
  SessionInfo,
  ToolEvent,
} from "../src/context.ts";

export type Sessions = Record<string, SessionInfo>;

export async function loadPlugin(input: {
  options?: Record<string, unknown>;
  sessions: Sessions;
  agents?: Record<string, Model | undefined>;
  defaultModel?: DefaultModel;
}) {
  const hooks: {
    tool?: (event: ToolEvent) => Promise<void>;
    prompt?: (event: PromptEvent) => void | Promise<void>;
  } = {};
  const switches: Array<{ sessionID: string; model: Model }> = [];
  const { sessions } = input;
  const ctx: PluginContext = {
    options: input.options,
    session: {
      get: async ({ sessionID }) => {
        const session = sessions[sessionID];
        if (!session) throw new Error(`no session ${sessionID}`);
        return session;
      },
      switchModel: async ({ sessionID, model }) => {
        sessions[sessionID]!.model = model;
        switches.push({ sessionID, model });
      },
      hook: async (_name, callback) => {
        hooks.prompt = callback;
        return { dispose: async () => {} };
      },
    },
    agent: { get: async ({ agentID }) => ({ data: { model: input.agents?.[agentID] } }) },
    model: { default: async () => ({ data: input.defaultModel ?? null }) },
    tool: {
      hook: async (_name, callback) => {
        hooks.tool = callback;
        return { dispose: async () => {} };
      },
    },
  };
  const cleanup = await plugin.setup(ctx);
  return {
    cleanup,
    switches,
    /** Runs the `execute.before` hook for `tool` and returns the input it leaves behind. */
    async call(tool: string, sessionID: string, toolInput: unknown): Promise<unknown> {
      const event: ToolEvent = { tool, sessionID, input: toolInput };
      await hooks.tool!(event);
      return event.input;
    },
    subagent(sessionID: string, toolInput: unknown): Promise<unknown> {
      return this.call("subagent", sessionID, toolInput);
    },
    /** Runs the `prompt` hook for a session. */
    async prompt(sessionID: string): Promise<void> {
      await hooks.prompt!({ sessionID });
    },
  };
}
