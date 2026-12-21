// The slice of OpenCode's plugin context this plugin uses. These shapes mirror OpenCode 2.5.1;
// the plugin is checked by loading it in OpenCode, not by importing OpenCode's types.

export type Model = { providerID: string; id: string; variant?: string };
export type Registration = { dispose(): Promise<void> };

/** A `tool.hook("execute.before")` event: the tool name, the calling session and its raw input. */
export type ToolEvent = { tool: string; sessionID: string; input: unknown };

export type SessionInfo = { id: string; parentID?: string; agent?: string; model?: Model };

export type PluginContext = {
  options?: Record<string, unknown>;
  session: {
    get(input: { sessionID: string }): Promise<SessionInfo>;
  };
  agent: { get(input: { agentID: string }): Promise<{ data: { model?: Model } }> };
  tool: {
    hook(
      name: "execute.before",
      callback: (event: ToolEvent) => Promise<void>,
    ): Promise<Registration>;
  };
};
