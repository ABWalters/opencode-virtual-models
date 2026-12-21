// Team file model: parsing and validation, team choice from the root model, and role lookup.
// Pure: no OpenCode or file access, so the rules are tested without a running session.

export type ModelRef = { provider: string; model: string; variant?: string };
export type Rule = { provider: string; model?: string; team: string };
export type Teams = {
  teams: Record<string, Record<string, ModelRef>>;
  rules: Rule[];
};
/** The root session's model: the only input that chooses a team. */
export type Parent = { providerID: string; id: string };

export const ROLE = /^[a-z][a-z0-9-]*$/;
const REF = /^([^/#\s]+)\/([^#\s]+)(?:#([^#\s]+))?$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function parseRef(text: string): ModelRef | undefined {
  const match = REF.exec(text);
  if (!match) return undefined;
  return { provider: match[1]!, model: match[2]!, ...(match[3] ? { variant: match[3] } : {}) };
}

export const formatRef = (ref: ModelRef) =>
  `${ref.provider}/${ref.model}${ref.variant ? `#${ref.variant}` : ""}`;

export function parseTeams(text: string, source = "virtual-models.yaml"): Teams {
  function fail(message: string): never {
    throw new Error(`virtual-models: ${source}: ${message}`);
  }
  let doc: unknown;
  try {
    doc = Bun.YAML.parse(text);
  } catch (error) {
    fail(`not valid YAML (${error instanceof Error ? error.message : String(error)})`);
  }
  if (!isObject(doc) || !isObject(doc.teams) || !Array.isArray(doc.rules)) {
    fail("expected a `teams` map and a `rules` list");
  }
  const teams: Teams["teams"] = {};
  for (const [name, roles] of Object.entries(doc.teams)) {
    if (!isObject(roles) || Object.keys(roles).length === 0) {
      fail(`team ${name} must map roles to models`);
    }
    teams[name] = {};
    for (const [role, value] of Object.entries(roles)) {
      if (!ROLE.test(role)) fail(`team ${name}: invalid role name ${JSON.stringify(role)}`);
      const ref = typeof value === "string" ? parseRef(value) : undefined;
      if (!ref) fail(`team ${name} role ${role}: invalid model ref ${JSON.stringify(value)}`);
      teams[name]![role] = ref;
    }
  }
  const rules = doc.rules.map((raw, index): Rule => {
    const parent = isObject(raw) ? raw.parent : undefined;
    if (
      !isObject(raw) ||
      !isObject(parent) ||
      typeof parent.provider !== "string" ||
      typeof raw.team !== "string"
    ) {
      return fail(`rules[${index}] needs parent.provider and team`);
    }
    if (parent.model !== undefined && typeof parent.model !== "string") {
      return fail(`rules[${index}].parent.model must be a string`);
    }
    if (!teams[raw.team]) return fail(`rules[${index}] names unknown team ${raw.team}`);
    return {
      provider: parent.provider,
      ...(typeof parent.model === "string" ? { model: parent.model } : {}),
      team: raw.team,
    };
  });
  return { teams, rules };
}

/** Most specific rule wins: provider+model beats provider-only; the earlier rule wins a tie. */
export function selectTeam(config: Teams, parent: Parent): string {
  let best: Rule | undefined;
  for (const rule of config.rules) {
    if (rule.provider !== parent.providerID) continue;
    if (rule.model !== undefined && rule.model !== parent.id) continue;
    if (!best || (rule.model !== undefined && best.model === undefined)) best = rule;
  }
  if (!best) {
    const rules = config.rules
      .map((rule) => `${rule.provider}${rule.model ? `/${rule.model}` : ""}->${rule.team}`)
      .join(", ");
    throw new Error(
      `virtual-models: no team for parent ${parent.providerID}/${parent.id}; ` +
        `rules: ${rules || "none"}`,
    );
  }
  return best.team;
}

export function resolveRole(config: Teams, parent: Parent, role: string): ModelRef {
  const team = selectTeam(config, parent);
  const ref = config.teams[team]?.[role];
  if (!ref) throw new Error(`virtual-models: team ${team} has no role ${role}`);
  return ref;
}
