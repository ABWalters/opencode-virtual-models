// Shared fixtures: a small team set and session/agent shapes used by the tests.

import type { Model, SessionInfo } from "../src/context.ts";

export const options = {
  teams: {
    anthropic: {
      implementer: "anthropic/claude-haiku-5-5#medium",
      general: "anthropic/claude-sonnet-5-5#high",
      expert: "anthropic/claude-opus-5-5#max",
    },
    openai: { implementer: "openai/gpt-6.1-terra#low", general: "openai/gpt-6.1-terra#medium" },
    glm: { general: "opencode-go/glm-5.3-flash#high" },
  },
  rules: [
    { parent: { provider: "anthropic" }, team: "anthropic" },
    { parent: { provider: "openai" }, team: "openai" },
    { parent: { provider: "opencode-go", model: "glm-5.3" }, team: "glm" },
  ],
};

export const anthropicRoot: Model = { providerID: "anthropic", id: "claude-opus-5-5" };
export const virtual = (id: string): Model => ({ providerID: "virtual", id });

/** A root session plus one child. The child's model and agent are optional. */
export function sessionsWith(
  root: Model,
  child?: Model,
  childAgent?: string,
): Record<string, SessionInfo> {
  return {
    root: { id: "root", model: root },
    child: { id: "child", parentID: "root", agent: childAgent, model: child ?? root },
  };
}
