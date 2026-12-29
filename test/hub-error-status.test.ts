// The generic error handler hid every failure from the hub log and answered 500
// for a malformed or oversized request body.
import express from "express";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import nodePath from "node:path";
import { expect, test } from "vitest";
import { createHub } from "../src/hub/server.js";
import { HubStore } from "../src/hub/store.js";
import { StaticVerifier } from "./helpers.js";

test("bad bodies answer 4xx; real failures answer a generic 500 and reach the log", async () => {
  const dir = await mkdtemp(nodePath.join(tmpdir(), "mmf-error-status-"));
  const store = new HubStore(dir);
  const routes = express.Router();
  routes.get("/unexpected", () => { throw new Error("sentinel"); });
  const logged: string[] = [];
  const hub = createHub({ store, publicUrl: "http://127.0.0.1:1", hubVersion: "test", verifier: new StaticVerifier({ reader: ["fabric:read"] }), authRouter: routes, log: (msg, extra) => logged.push(`${msg} ${JSON.stringify(extra)}`) });
  try {
    const base = `http://127.0.0.1:${await hub.listen(0, "127.0.0.1")}`;
    const bad = await fetch(`${base}/mcp`, { method: "POST", headers: { authorization: "Bearer reader", "content-type": "application/json", accept: "application/json, text/event-stream" }, body: "{bad" });
    expect(bad.status).toBe(400);
    expect(await bad.text()).not.toMatch(/node_modules|SyntaxError|at /);
    const failed = await fetch(`${base}/unexpected`);
    expect(failed.status).toBe(500);
    expect(await failed.text()).not.toContain("sentinel");
    expect(logged.join("\n")).toContain("sentinel");
  } finally {
    await hub.close();
    store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
