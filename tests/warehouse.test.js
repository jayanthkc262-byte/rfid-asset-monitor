import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../web/engine.js";
import {
  prepare,
  issue,
  transfer,
  receive,
  flex,
  zone,
  reminders,
  routeScore,
} from "../web/operations.js";
import { snapshot } from "../web/snapshot.js";
import { api } from "../cloud/api.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
const t = 1800000000000;
function model() {
  const db = createStore(t);
  prepare(db, t);
  return [db, db.assets[1]];
}
test("Initialization preserves state across page visits", () => {
  const [db, a] = model();
  transfer(db, a, "E-208", "Dispatch", t);
  prepare(db, t);
  assert.equal(zone(a), "Dispatch");
  assert.equal(db.floor.moves.length, 6);
});
test("Rejected badge cannot change location, custody or successful scan count", () => {
  const [db, a] = model(),
    before = JSON.stringify(a),
    n = db.events.length;
  assert.equal(transfer(db, a, "Guest", "Exit gate", t).ok, false);
  assert.equal(JSON.stringify(a), before);
  assert.equal(db.events.length, n);
  assert.equal(db.alerts[0].key, "gate");
});
test("Assignment, badge match, exit and check-in", () => {
  const [db, a] = model();
  assert.equal(transfer(db, a, "E-104", "Exit gate", t).ok, false);
  assert(issue(db, a, "E-104", t + 50000, t));
  assert(!issue(db, a, "E-208", t + 50000, t));
  assert(!transfer(db, a, "E-208", "Exit gate", t + 1000).ok);
  assert(transfer(db, a, "E-104", "Exit gate", t + 2000).ok);
  assert(!transfer(db, a, "E-104", "Storage", t + 3000).ok);
  assert(receive(db, a, t + 6000));
  assert.equal(zone(a), "Receiving");
  assert.equal(a.owner, "");
  assert.equal(a.state, "Available");
});
test("Maintenance badge has internal access only", () => {
  const [db, a] = model();
  issue(db, a, "E-315", t + 50000, t);
  assert(transfer(db, a, "E-315", "Service", t).ok);
  assert(!transfer(db, a, "E-315", "Exit gate", t).ok);
});
test("Overdue alert and assignment expire at the deadline", () => {
  const [db, a] = model();
  assert(!issue(db, a, "E-104", t, t));
  issue(db, a, "E-104", t + 1, t);
  reminders(db, t + 1);
  assert.equal(db.alerts[0].assetId, a.id);
  assert(!transfer(db, a, "E-104", "Exit gate", t + 1).ok);
  receive(db, a, t + 2);
  assert.equal(
    db.alerts.find((x) => x.key === "late" && x.assetId === a.id).end,
    t + 2,
  );
});
test("Upcoming and due services have distinct behavior", () => {
  const [db, a] = model();
  issue(db, a, "E-104", t + 5000, t);
  a.service = t;
  reminders(db, t);
  assert.equal(db.alerts[0].key, "service");
  assert(!transfer(db, a, "E-104", "Exit gate", t).ok);
  a.service = t + 4000;
  assert(transfer(db, a, "E-104", "Exit gate", t).ok);
});
test("Flex limits are inclusive and holds clear on recovery", () => {
  const [db, a] = model();
  issue(db, a, "E-104", t + 5000, t);
  assert(!flex(db, a, 101, 0, t));
  assert(!flex(db, a, 20, -2, t));
  assert(flex(db, a, 70, 0, t));
  assert(a.stress);
  assert(!transfer(db, a, "E-104", "Exit gate", t).ok);
  flex(db, a, 12, 35, t + 1);
  assert(a.stress);
  flex(db, a, 69, 34, t + 2);
  assert(!a.stress);
  assert(transfer(db, a, "E-104", "Exit gate", t + 3).ok);
});
test("Route score adapts only to accepted moves", () => {
  const p = routeScore([], "Storage", "Exit gate"),
    m = { from: "Storage", to: "Exit gate", ok: false };
  assert(p < 0.05);
  assert.equal(routeScore([m], m.from, m.to), p);
  m.ok = true;
  assert(routeScore([m], m.from, m.to) > p);
});
test("Backups filter raw fields and reject invalid records", () => {
  const [db, a] = model();
  a.credentials = "private";
  const input = { assets: db.assets, moves: db.floor.moves };
  assert(!JSON.stringify(snapshot(input)).includes("private"));
  a.id = "!!!";
  assert.throws(() => snapshot(input));
});
function cloud(ready = false, roles = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("drizzle/0000_workspace.sql", "utf8"));
  const env = {
    RFID_TEAM_ROLES: JSON.stringify(roles),
    DB: {
      prepare: (q) => ({
        bind: (...args) => ({
          first: () => db.prepare(q).get(...args),
          run: () => db.prepare(q).run(...args),
        }),
      }),
    },
    ...(ready
      ? { RESEND_API_KEY: "mock", RFID_FROM: "demo@example.test" }
      : {}),
  };
  return async function request(
    route,
    user,
    body,
    send = () => {
      throw Error("No network");
    },
    origin = "https://example.test",
  ) {
    const payload = body ? JSON.stringify(body) : undefined;
    return api(
      new Request("https://example.test/ops/" + route, {
        method: body ? "POST" : "GET",
        headers: {
          "X-RFID-Client": "station",
          Origin: origin,
          "Content-Type": "application/json",
          "Content-Length": String(payload?.length || 0),
          ...(user
            ? {
                "oai-authenticated-user-id": user,
                "oai-authenticated-user-email": user + "@example.test",
              }
            : {}),
        },
        body: payload,
      }),
      env,
      send,
    );
  };
}
test("Guests cannot store or read backups", async () => {
  const request = cloud();
  assert.equal((await request("save", null, {})).status, 401);
  assert.equal((await request("restore", null)).status, 401);
  assert.equal((await (await request("account")).json()).member, false);
});
test("Account isolation and revision conflicts use the SQLite schema", async () => {
  const [db] = model();
  const request = cloud(),
    body = { rev: 0, data: { assets: db.assets, moves: db.floor.moves } };
  assert.equal((await request("save", "a", body)).status, 200);
  assert.equal((await request("save", "a", body)).status, 409);
  assert.equal((await request("restore", "b")).status, 404);
  assert.equal(
    (await (await request("restore", "a")).json()).data.assets.length,
    48,
  );
  assert.equal((await request("save", "a", { ...body, rev: 1 })).status, 200);
});
test("Cross-origin and malformed saves rejected", async () => {
  const r = cloud();
  assert.equal(
    (await r("save", "a", {}, undefined, "https://other.test")).status,
    403,
  );
  assert.equal((await r("save", "a", { rev: 0 })).status, 400);
});
test("Unconfigured email never claims success", async () =>
  assert.equal((await cloud()("notify", "a", { kind: "gate" })).status, 503));
test("Email requires opt-in, sends only to the signed-in address and applies cooldown", async () => {
  const r = cloud(true);
  const body = { kind: "gate", recipient: "other@example.test" };
  assert.equal((await r("notify", "a", body)).status, 429);
  assert.equal((await r("preference", "a", { enabled: true })).status, 200);
  let dest;
  const reply = await r("notify", "a", body, async (_, req) => {
    dest = JSON.parse(req.body).to;
    return { ok: true };
  });
  assert.equal(reply.status, 200);
  assert.deepEqual(dest, ["a@example.test"]);
  assert.equal((await r("notify", "a", body)).status, 429);
});
test("Backups are isolated by warehouse while existing account settings remain shared", async () => {
  const [db] = model(),
    r = cloud(true),
    body = { rev: 0, data: { assets: db.assets, moves: db.floor.moves } };
  assert.equal((await r("save", "a", body)).status, 200);
  assert.equal((await r("restore?facility=PNQ", "a")).status, 404);
  body.data.assets[0].name = "Insulated tote";
  assert.equal((await r("save?facility=PNQ", "a", body)).status, 200);
  assert.equal(
    (await (await r("restore?facility=PNQ", "a")).json()).data.assets[0].name,
    "Insulated tote",
  );
  assert.notEqual(
    (await (await r("restore?facility=BLR", "a")).json()).data.assets[0].name,
    "Insulated tote",
  );
  assert.equal((await r("restore?facility=PNQ", "b")).status, 404);
  assert.equal((await r("save?facility=OTHER", "a", body)).status, 400);
  await r("preference?facility=PNQ", "a", { enabled: true });
  assert.equal(
    (await (await r("account?facility=COK", "a")).json()).enabled,
    true,
  );
});
test("Team reports require server roles and separate each facility", async () => {
  const r = cloud(false, {
    "a@example.test": "operator",
    "b@example.test": "manager",
    "c@example.test": "security",
    "d@example.test": "admin",
  });
  const body = {
    action: "submit",
    assets: 48,
    loan: 8,
    service: 2,
    holds: 3,
    rev: 0,
    tag: "private",
  };
  assert.equal(
    (await r("team", "outsider", { ...body, role: "admin" })).status,
    403,
  );
  assert.equal((await r("team", "a", body)).status, 200);
  assert.equal(
    (await r("team", "a", { action: "approve", rev: 1 })).status,
    403,
  );
  assert.equal(
    (await r("team", "b", { action: "approve", rev: 1 })).status,
    200,
  );
  assert.equal((await r("team", "a", body)).status, 409);
  assert.equal((await r("team", "c", { ...body, rev: 2 })).status, 403);
  assert.deepEqual((await (await r("team", "c")).json()).totals, {
    assets: 48,
    holds: 3,
    approved: true,
  });
  assert.equal((await (await r("team?facility=PNQ", "b")).json()).totals, null);
  assert.equal((await r("restore", "b")).status, 404);
  assert.equal((await r("team", "b", { action: "clear", rev: 2 })).status, 403);
  assert.equal((await r("team", "d", { action: "clear", rev: 2 })).status, 200);
});
