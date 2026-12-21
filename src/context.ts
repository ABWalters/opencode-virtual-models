// The slice of OpenCode's plugin context this plugin uses. These shapes mirror OpenCode 2.5.1;
// the plugin is checked by running it in OpenCode (see scripts/live-check.ts), not by importing
// OpenCode's types.

export type Model = { providerID: string; id: string; variant?: string };
export type Registration = { dispose(): Promise<void> };

/** A `tool.hook("execute.before")` event: the tool name, the calling session and its raw input. */
export type ToolEvent = { tool: string; sessionID: string; input: unknown };

/** A `session.hook("prompt")` event: the session about to receive a prompt. */
export type PromptEvent = { sessionID: string };

/** The server default model, as `model.default()` returns it in `data` (null when none is set). */
export type DefaultModel = { providerID: string; id: string };
export type SessionInfo = { id: string; parentID?: string; agent?: string; model?: Model };

export type PluginContext = {
  options?: Record<string, unknown>;
  session: {
    get(input: { sessionID: string }): Promise<SessionInfo>;
    switchModel(input: { sessionID: string; model: Model }): Promise<unknown>;
    hook(
      name: "prompt",
      callback: (event: PromptEvent) => void | Promise<void>,
    ): Promise<Registration>;
  };
  agent: { get(input: { agentID: string }): Promise<{ data: { model?: Model } }> };
  model: {
    default(): Promise<{ data: DefaultModel | null }>;
  };
  tool: {
    hook(
      name: "execute.before",
      callback: (event: ToolEvent) => Promise<void>,
    ): Promise<Registration>;
  };
};
