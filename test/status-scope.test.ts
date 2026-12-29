// SECURITY.md says fabric:read does not permit job output. One OAuth client can
// hold a fabric:exec grant and later a fabric:read grant under the same
// principal, and get_request_status returned the old command output to it.
import type { OAuthTokenVerifier } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import nodePath from "node:path";
import { expect, test } from "vitest";
import { createHub } from "../src/hub/server.js";
import { HubStore } from "../src/hub/store.js";
import { call, text } from "./helpers.js";

test("a read-only grant does not see the output of the same client's earlier exec grant", async () => {
  const dir = await mkdtemp(nodePath.join(tmpdir(), "mmf-status-scope-"));
  const store = new HubStore(dir);
  store.addDevice("alpha");
  const scopes: Record<string, string[]> = { before: ["fabric:read", "fabric:exec"], after: ["fabric:read"] };
  const verifier: OAuthTokenVerifier = {
    verifyAccessToken: async (token) => ({ token, clientId: "one-client", scopes: scopes[token], expiresAt: Math.floor(Date.now() / 1000) + 3600 }),
  };
  const hub = createHub({ store, publicUrl: "http://127.0.0.1:1", hubVersion: "test", verifier });
  const clients: Client[] = [];
  try {
    const port = await hub.listen(0, "127.0.0.1");
    const connect = async (token: string) => {
      const client = new Client({ name: "status-scope", version: "0" });
      await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
      clients.push(client);
      return client;
    };
    const row = { machine: "alpha", principal: "one-client", idempotency_key: null, args_summary: "{}", state: "dispatched" as const };
    store.createRequest({ ...row, request_id: "r_exec", tool: "run_command", effect: "exec" });
    store.finish("r_exec", { ok: true, text: "COMMAND-OUTPUT" }, false);
    store.createRequest({ ...row, request_id: "r_read", tool: "read_file", effect: "read" });
    store.finish("r_read", { ok: true, text: "FILE-TEXT" }, false);

    const before = await connect("before"), after = await connect("after");
    expect(text(await call(before, "get_request_status", { request_id: "r_exec" }))).toContain("COMMAND-OUTPUT");
    const withheld = await call(after, "get_request_status", { request_id: "r_exec" });
    expect(JSON.stringify(withheld)).not.toContain("COMMAND-OUTPUT");
    expect(withheld.structuredContent).toMatchObject({ state: "completed" });
    expect(text(await call(after, "get_request_status", { request_id: "r_read" }))).toContain("FILE-TEXT");
  } finally {
    for (const client of clients) await client.close();
    await hub.close();
    store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
