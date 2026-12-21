#!/usr/bin/env bun
// Isolated live check. Runs OpenCode (the `opencode` on PATH, or $OPENCODE_BIN) against an
// in-process mock provider and asserts which model each launch used. It uses a throwaway HOME,
// never the real one, and no real provider.
//
// Usage: bun run live
//   VM_LIVE_ROOT   scratch directory (default: a folder under the OS temp dir; /tmp can be small)
//   OPENCODE_BIN   OpenCode binary (default: opencode)
//   VM_LIVE_PACKAGE  plugin spec to load instead of this clone, e.g. github:owner/repo#v0.1.0
//
// The config is the shipped examples/opencode.snippet.json, with the package path and mock
// base URLs filled in. Scenarios cover the tool path, command and API launches, explicit models
// on every path, cross-provider roles, the CLI with and without -m, and the server default.

import { openSync } from "node:fs";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const repo = path.resolve(import.meta.dir, "..");
const bin = process.env.OPENCODE_BIN ?? "opencode";
const root = process.env.VM_LIVE_ROOT ?? path.join(os.tmpdir(), `vm-live-${process.pid}`);
const home = path.join(root, "home");
const work = path.join(root, "work");
const password = "vm-live-password";
const serveLog = path.join(root, "serve.log");

type Req = { path: string; model?: string; effort?: string; isChild: boolean; tools: number };
const seen: Req[] = [];
const results: Array<{ name: string; ok: boolean; detail: string }> = [];
const check = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });

// ---- mock provider -------------------------------------------------------------------------

const spawnFor: Record<string, Record<string, unknown>> = {
  "SPAWN-TOOL": { agent: "implementer", description: "probe", prompt: "say hi" },
  "SPAWN-EXPLICIT": {
    agent: "implementer",
    description: "probe",
    prompt: "say hi",
    model: "anthropic/claude-sonnet-5-5#low",
  },
};

const sse = (events: Array<[string, unknown]>) =>
  events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join("");

function anthropicReply(model: string, tool?: Record<string, unknown>) {
  const events: Array<[string, unknown]> = [
    [
      "message_start",
      {
        type: "message_start",
        message: {
          id: "msg_mock",
          type: "message",
          role: "assistant",
          model,
          content: [],
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        },
      },
    ],
  ];
  if (tool) {
    events.push([
      "content_block_start",
      {
        type: "content_block_start",
        index: 0,
        content_block: { type: "tool_use", id: "toolu_mock_1", name: "subagent", input: {} },
      },
    ]);
    events.push([
      "content_block_delta",
      {
        type: "content_block_delta",
        index: 0,
        delta: { type: "input_json_delta", partial_json: JSON.stringify(tool) },
      },
    ]);
    events.push(["content_block_stop", { type: "content_block_stop", index: 0 }]);
    events.push([
      "message_delta",
      {
        type: "message_delta",
        delta: { stop_reason: "tool_use", stop_sequence: null },
        usage: { output_tokens: 1 },
      },
    ]);
  } else {
    events.push([
      "content_block_start",
      { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    ]);
    events.push([
      "content_block_delta",
      { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "mock-ok" } },
    ]);
    events.push(["content_block_stop", { type: "content_block_stop", index: 0 }]);
    events.push([
      "message_delta",
      {
        type: "message_delta",
        delta: { stop_reason: "end_turn", stop_sequence: null },
        usage: { output_tokens: 1 },
      },
    ]);
  }
  events.push(["message_stop", { type: "message_stop" }]);
  return sse(events);
}

const mock = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    const body = (await req.json().catch(() => ({}))) as Record<string, any>;
    const text = JSON.stringify(body.messages ?? body.input ?? []);
    const isChild = text.includes("You are a subagent spawned by another session.");
    const hasToolResult = text.includes('"tool_result"') || text.includes("function_call_output");
    const tools = Array.isArray(body.tools) ? body.tools.length : 0;
    seen.push({
      path: url.pathname,
      model: body.model,
      effort: body.output_config?.effort,
      isChild,
      tools,
    });
    if (!url.pathname.endsWith("/messages")) {
      return Response.json({ error: { message: "not mocked" } }, { status: 404 });
    }
    const trigger = Object.keys(spawnFor).find((key) => text.includes(key));
    const useTool = !isChild && !hasToolResult && tools > 0 && trigger !== undefined;
    return new Response(anthropicReply(body.model, useTool ? spawnFor[trigger!] : undefined), {
      headers: { "content-type": "text/event-stream" },
    });
  },
});
const mockBase = `http://127.0.0.1:${mock.port}/v1`;

// ---- isolated config -----------------------------------------------------------------------

await rm(root, { recursive: true, force: true });
await mkdir(path.join(home, ".config", "opencode", "agents"), { recursive: true });
await mkdir(path.join(home, ".config", "opencode", "commands"), { recursive: true });
await mkdir(work, { recursive: true });

const snippet = JSON.parse(
  await readFile(path.join(repo, "examples", "opencode.snippet.json"), "utf8"),
);
const plugin = snippet.plugins[0];
// VM_LIVE_PACKAGE overrides the package spec, e.g. "github:ABWalters/opencode-virtual-models#v0.1.0".
plugin.package = process.env.VM_LIVE_PACKAGE ?? repo;
// An unknown option, to check that the plugin warns about it.
plugin.options.unknownProbe = true;

await writeFile(
  path.join(home, ".config", "opencode", "opencode.json"),
  JSON.stringify(
    {
      $schema: "https://opencode.ai/config.json",
      model: "anthropic/claude-opus-5-5",
      providers: {
        anthropic: { settings: { baseURL: mockBase } },
        openai: { settings: { baseURL: mockBase } },
      },
      plugins: [plugin],
    },
    null,
    2,
  ),
);
for (const agent of ["implementer", "oracle"]) {
  await cp(
    path.join(repo, "examples", "agents", `${agent}.md`),
    path.join(home, ".config", "opencode", "agents", `${agent}.md`),
  );
}
const commands: Record<string, string> = {
  "vm-cmd": "---\ndescription: command launch\nagent: implementer\nsubtask: true\n---\nSay hi.\n",
  "vm-explicit":
    "---\ndescription: explicit command model\nagent: implementer\nmodel: anthropic/claude-sonnet-5-5\nsubtask: true\n---\nSay hi.\n",
  "vm-oracle":
    "---\ndescription: cross-provider oracle\nagent: oracle\nsubtask: true\n---\nSecond opinion.\n",
};
for (const [name, content] of Object.entries(commands)) {
  await writeFile(path.join(home, ".config", "opencode", "commands", `${name}.md`), content);
}

// Only PATH is inherited, so real keys in the caller's environment never reach OpenCode.
const env: Record<string, string> = {
  PATH: process.env.PATH ?? "",
  HOME: home,
  XDG_CONFIG_HOME: path.join(home, ".config"),
  XDG_DATA_HOME: path.join(home, ".local", "share"),
  XDG_CACHE_HOME: path.join(home, ".cache"),
  XDG_STATE_HOME: path.join(home, ".local", "state"),
  OPENCODE_DISABLE_AUTOUPDATE: "1",
  ANTHROPIC_API_KEY: "local-mock-key",
  OPENAI_API_KEY: "local-mock-key",
  OPENCODE_SERVER_PASSWORD: password,
};

// ---- OpenCode server and API ---------------------------------------------------------------

const freePort = () => {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("") });
  const port = probe.port;
  probe.stop(true);
  return port;
};
const port = freePort();
const logFd = openSync(serveLog, "w");
const serve = Bun.spawn(
  [
    bin,
    "serve",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
    "--print-logs",
    "--log-level",
    "info",
  ],
  {
    cwd: work,
    env,
    stdout: logFd,
    stderr: logFd,
  },
);
const auth = `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}`;

async function api(method: string, route: string, body?: unknown): Promise<any> {
  const res = await fetch(`http://127.0.0.1:${port}${route}`, {
    method,
    headers: { authorization: auth, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${route} -> ${res.status}`);
  return res.status === 204 ? undefined : res.json();
}

async function waitUntil(ready: () => Promise<boolean> | boolean, ms: number, label: string) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (await ready()) return true;
    await Bun.sleep(300);
  }
  console.error(`timed out waiting for ${label}`);
  return false;
}

async function run(args: string[]) {
  const proc = Bun.spawn([bin, "run", "--standalone", "--auto", ...args], {
    cwd: work,
    env,
    stdout: "ignore",
    stderr: "ignore",
  });
  const timer = setTimeout(() => proc.kill(), 240_000);
  await proc.exited;
  clearTimeout(timer);
}

async function newRoot(
  model?: { providerID: string; id: string },
  agent?: string,
): Promise<string> {
  const body: Record<string, unknown> = { title: "live check" };
  if (model) body.model = model;
  if (agent) body.agent = agent;
  return (await api("POST", "/api/session", body)).data.id;
}

// ---- scenarios -----------------------------------------------------------------------------

async function waitServer() {
  return waitUntil(
    async () => {
      try {
        await api("GET", "/api/session");
        return true;
      } catch {
        return false;
      }
    },
    90_000,
    "OpenCode server",
  );
}

const opus = { providerID: "anthropic", id: "claude-opus-5-5" };
const sonnet = "claude-sonnet-5-5";
const haiku = "claude-haiku-5-5";

async function scenario(
  name: string,
  expected: string,
  act: (mark: number) => Promise<void>,
  got: (fresh: Req[]) => Req | undefined,
  describe: (r: Req) => string,
  ok: (r: Req) => boolean,
) {
  const mark = seen.length;
  await act(mark);
  await waitUntil(() => got(seen.slice(mark)) !== undefined, 90_000, name);
  const hit = got(seen.slice(mark));
  check(
    name,
    hit !== undefined && ok(hit),
    hit ? describe(hit) : `no request; expected ${expected}`,
  );
}

const childOf = (fresh: Req[]) => fresh.find((r) => r.isChild && r.path.endsWith("/messages"));
const mainRoot = (fresh: Req[]) =>
  fresh.find((r) => !r.isChild && r.tools > 0 && r.path.endsWith("/messages"));
const describeModel = (r: Req) => `${r.model}${r.effort ? `/${r.effort}` : ""}`;

if (!(await waitServer())) {
  serve.kill();
  mock.stop(true);
  console.error(await readFile(serveLog, "utf8").catch(() => "(no log)"));
  process.exit(1);
}

// 1. Tool path: a bound agent started by the subagent tool with no model.
{
  const sid = await newRoot(opus);
  await scenario(
    "tool path: bound agent, no model -> team model",
    `${haiku}/medium`,
    async (mark) => {
      await api("POST", `/api/session/${sid}/prompt`, { text: "SPAWN-TOOL go" });
      void mark;
    },
    childOf,
    describeModel,
    (r) => r.model === haiku && r.effort === "medium",
  );
}

// 2. Command path: a subtask command whose agent is bound to a role.
{
  const sid = await newRoot(opus);
  await scenario(
    "command path: subtask command, bound agent -> team model",
    `${haiku}/medium`,
    async () => {
      await api("POST", `/api/session/${sid}/command`, { name: "vm-cmd", text: "" });
    },
    childOf,
    describeModel,
    (r) => r.model === haiku && r.effort === "medium",
  );
}

// 3. Explicit model on a command: the team must not apply.
{
  const sid = await newRoot(opus);
  await scenario(
    "explicit command model is kept",
    sonnet,
    async () => {
      await api("POST", `/api/session/${sid}/command`, { name: "vm-explicit", text: "" });
    },
    childOf,
    describeModel,
    (r) => r.model === sonnet,
  );
}

// 4. Explicit model in the tool call: must be kept.
{
  const sid = await newRoot(opus);
  await scenario(
    "explicit tool model is kept",
    `${sonnet}/low`,
    async () => {
      await api("POST", `/api/session/${sid}/prompt`, { text: "SPAWN-EXPLICIT go" });
    },
    childOf,
    describeModel,
    (r) => r.model === sonnet && r.effort === "low",
  );
}

// 5. Cross-provider role from a command.
await scenario(
  "cross-provider: openai oracle from a command",
  "gpt-6.2-sol (openai)",
  async () => {
    const sid = await newRoot(opus);
    await api("POST", `/api/session/${sid}/command`, { name: "vm-oracle", text: "" });
  },
  (fresh) => fresh.find((r) => r.path.endsWith("/responses") && r.model !== undefined),
  (r) => `openai ${r.model}`,
  (r) => r.model === "gpt-6.2-sol",
);

// 6. Root session with an explicit model and a bound agent (API): untouched.
await scenario(
  "API root with explicit model and bound agent is kept",
  "opus",
  async () => {
    const sid = await newRoot(opus, "implementer");
    await api("POST", `/api/session/${sid}/prompt`, { text: "hello" });
  },
  mainRoot,
  describeModel,
  (r) => r.model === "claude-opus-5-5",
);

// 7. CLI with -m: explicit, untouched.
{
  const mark = seen.length;
  await run(["--agent", "implementer", "-m", "anthropic/claude-opus-5-5", "hello"]);
  const hit = mainRoot(seen.slice(mark));
  check(
    "CLI -m keeps the explicit model",
    hit?.model === "claude-opus-5-5",
    hit ? describeModel(hit) : "no root request",
  );
}

// 8. CLI without -m: no model chosen, so the team of the server default (opus) applies.
{
  const mark = seen.length;
  await run(["--agent", "implementer", "hello"]);
  const hit = mainRoot(seen.slice(mark));
  check(
    "CLI without -m resolves to the team of the server default",
    hit?.model === haiku && hit?.effort === "medium",
    hit ? describeModel(hit) : "no root request",
  );
}

// 9. Unknown option warning reached the server log.
{
  const log = await readFile(serveLog, "utf8").catch(() => "");
  check(
    "unknown option is warned about",
    log.includes('unknown option "unknownProbe"'),
    log.includes("unknownProbe") ? "found in server log" : "not in server log",
  );
}

// ---- teardown and report -------------------------------------------------------------------

serve.kill();
await serve.exited;
mock.stop(true);

let failed = 0;
for (const { name, ok, detail } of results) {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  (${detail})`);
}
console.log(`\n${results.length - failed}/${results.length} passed; scratch: ${root}`);
if (failed > 0) {
  console.log(`--- server log tail (${serveLog})`);
  console.log((await readFile(serveLog, "utf8").catch(() => "")).split("\n").slice(-40).join("\n"));
  process.exit(1);
}
