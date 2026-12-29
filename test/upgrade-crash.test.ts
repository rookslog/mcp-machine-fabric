// An unauthenticated peer must not be able to stop the hub through the
// websocket upgrade path. The failure is an uncaught exception, which ends a
// real hub process, so the test collects those instead of trusting a status.
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import nodePath from "node:path";
import { expect, test } from "vitest";
import { createHub } from "../src/hub/server.js";
import { HubStore } from "../src/hub/store.js";
import { StaticVerifier } from "./helpers.js";

function upgrade(port: number, target: string, reset: boolean): Promise<string> {
  return new Promise((resolve) => {
    let reply = "";
    const socket = net.connect(port, "127.0.0.1", () => {
      socket.write(
        `GET ${target} HTTP/1.1\r\nHost: hub\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n` +
          "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\n\r\n",
      );
      if (reset) setImmediate(() => socket.resetAndDestroy());
    });
    socket.on("data", (chunk) => { reply += chunk; });
    socket.on("error", () => {});
    socket.setTimeout(2000, () => socket.destroy());
    socket.on("close", () => resolve(reply.split("\r\n")[0]));
  });
}

test("a malformed or reset unauthenticated upgrade leaves the hub running", async () => {
  const dir = await mkdtemp(nodePath.join(tmpdir(), "mmf-upgrade-"));
  const store = new HubStore(dir);
  const hub = createHub({ store, publicUrl: "http://127.0.0.1:1", hubVersion: "test", verifier: new StaticVerifier({}) });
  const uncaught: unknown[] = [];
  const saved = process.listeners("uncaughtException");
  process.removeAllListeners("uncaughtException");
  process.on("uncaughtException", (error) => uncaught.push(error));
  try {
    const port = await hub.listen(0, "127.0.0.1");
    for (let i = 0; i < 50; i++) await upgrade(port, "/agent", true);
    const malformed = await upgrade(port, "//", false);
    await new Promise((r) => setTimeout(r, 100));
    expect(uncaught).toEqual([]);
    expect(malformed).toBe("HTTP/1.1 404 Not Found");
    expect(await upgrade(port, "/agent", false)).toBe("HTTP/1.1 401 Unauthorized");
    expect((await fetch(`http://127.0.0.1:${port}/healthz`)).status).toBe(200);
  } finally {
    process.removeAllListeners("uncaughtException");
    for (const listener of saved) process.on("uncaughtException", listener);
    // A crashed upgrade leaves its socket half open; do not wait for it forever.
    await Promise.race([hub.close(), new Promise((r) => setTimeout(r, 2000))]);
    store.close();
    await rm(dir, { recursive: true, force: true });
  }
});
