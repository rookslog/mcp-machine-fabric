// Denying the token file's whole folder must not deny the allowed root itself:
// with ~/agent.token and --root ~/work, every file tool call was refused.
import { mkdir, writeFile } from "node:fs/promises";
import nodePath from "node:path";
import { afterEach, expect, test } from "vitest";
import { Agent } from "../src/agent/agent.js";
import { normalizePolicy } from "../src/agent/policy.js";
import { call, makeHarness, type Harness } from "./helpers.js";

const harnesses: Harness[] = [];
afterEach(async () => {
  await Promise.all(harnesses.splice(0).map((h) => h.cleanup()));
});

for (const layout of ["root below the token folder", "root is the token folder"]) {
  test(`${layout}: files stay readable and the token stays private`, async () => {
    const h = await makeHarness([], { reader: ["fabric:read"] });
    harnesses.push(h);
    const home = nodePath.join(h.dir, "home");
    const root = layout === "root is the token folder" ? home : nodePath.join(home, "work");
    await mkdir(root, { recursive: true });
    await writeFile(nodePath.join(root, "notes.txt"), "ordinary file");
    const { token } = h.store.addDevice("alpha");
    const tokenFile = nodePath.join(home, "agent.token");
    await writeFile(tokenFile, "private credential fixture");
    const stateDir = nodePath.join(h.dir, "state");
    const policy = await normalizePolicy({ roots: [root] });
    const agent = new Agent({ hubUrl: `ws://127.0.0.1:${h.port}/agent`, token, policy, stateDir, tokenFile, minBackoffMs: 100, maxBackoffMs: 500 });
    await agent.start();
    await agent.waitConnected();
    h.agents.alpha = { agent, root: policy.roots[0], stateDir, token };
    const reader = await h.client("reader");
    expect((await call(reader, "read_file", { machine: "alpha", path: nodePath.join(root, "notes.txt") })).isError).toBeFalsy();
    const denied = await call(reader, "read_file", { machine: "alpha", path: tokenFile });
    expect(denied.structuredContent).toMatchObject({ error_code: "policy_denied" });
  });
}
