import { expect, test, vi } from "vitest";
import { HubStore } from "../src/hub/store.js";

test("recovery uses the state index and returns only unresolved requests for the machine", () => {
  const store = new HubStore(":memory:");
  try {
    for (const [request_id, machine, state] of [
      ["r1", "alpha", "completed"],
      ["r2", "alpha", "accepted"],
      ["r3", "alpha", "dispatched_unknown"],
      ["r4", "beta", "accepted"],
    ] as const) {
      store.createRequest({ request_id, machine, state, tool: "read_file", effect: "read", principal: "owner", idempotency_key: null, args_summary: "{}" });
    }
    const prepare = vi.spyOn(store.db, "prepare");
    expect(store.unknownRequestsFor("alpha").map((row) => row.request_id)).toEqual(["r2", "r3"]);
    const sql = prepare.mock.calls[0][0];
    prepare.mockRestore();
    const plan = store.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all("alpha") as { detail: string }[];
    expect(plan.some((row) => row.detail.includes("requests_by_machine_state") && row.detail.includes("state=?"))).toBe(true);
  } finally {
    store.close();
  }
});
