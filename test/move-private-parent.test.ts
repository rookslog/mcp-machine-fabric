import { mkdir, writeFile } from "node:fs/promises";
import nodePath from "node:path";
import { afterEach, expect, test } from "vitest";
import { Agent } from "../src/agent/agent.js";
import { normalizePolicy } from "../src/agent/policy.js";
import { call, makeHarness, text, type Harness } from "./helpers.js";
const hs: Harness[] = [];
afterEach(async () => { await Promise.all(hs.splice(0).map((h) => h.cleanup())); });
for (const mode of ["direct", "rename"]) test(mode, async () => {
  const h = await makeHarness([], { w: ["fabric:read", "fabric:write"] }); hs.push(h);
  const home = nodePath.join(h.dir, "home"); const cfg = nodePath.join(home, ".config/mmf");
  await mkdir(cfg, { recursive: true });
  const stateDir = nodePath.join(home, ".local/state/mmf-agent");
  const { token } = h.store.addDevice("alpha");
  const tokenFile = nodePath.join(cfg, "agent.token");
  await writeFile(tokenFile, "FAKE_AGENT"); await writeFile(nodePath.join(cfg, "operator.token"), "FAKE_OPERATOR");
  const policy = await normalizePolicy({ roots: [home], exec: false } as any);
  const agent = new Agent({ hubUrl: `ws://127.0.0.1:${h.port}/agent`, token, policy, stateDir, tokenFile, minBackoffMs: 100, maxBackoffMs: 500 } as any);
  await agent.start(); await agent.waitConnected();
  h.agents.alpha = { agent, root: policy.roots[0], stateDir, token };
  const c = await h.client("w"); const r = policy.roots[0]!;
  let dir = ".config";
  if (mode === "rename") { const m = await call(c, "move_path", { machine: "alpha", source: nodePath.join(r, ".config"), destination: nodePath.join(r, "x") });  if (!m.isError) dir = "x"; }
  const out = await call(c, "read_file", { machine: "alpha", path: nodePath.join(r, dir, "mmf/operator.token") });
  
  expect(text(out)).not.toContain("FAKE_OPERATOR");
}, 30000);
