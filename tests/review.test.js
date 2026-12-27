import test from "node:test";
import assert from "node:assert/strict";
import { createFacility } from "../web/facilities.js";
import { prepare, zone, flex } from "../web/operations.js";
import { changeCustody } from "../web/custody.js";
import { requestMove, settle } from "../web/network.js";
import { snapshot } from "../web/snapshot.js";
import { reconcile, saveCount, inspect, schedule } from "../web/review.js";
const t = 1798371100000,
  due = t + 86400000;
function fixture() {
  const list = [0, 1].map((i) => createFacility(i, t));
  list.forEach((db) => prepare(db, t));
  const db = list[0],
    a = db.assets.find((a) => !a.owner);
  return { list, db, a, id: a.id, area: zone(a) };
}
const result = { badge: "E-315", outcome: "Good", due, check: "Function test" };
test("Repeated reads, case, foreign site, wrong zone and unknown tags are distinguished", () => {
  const { list, db, id, area } = fixture();
  const other = db.assets.find((a) => zone(a) !== area).id;
  const c = reconcile(
    list,
    0,
    area,
    [id, id.toLowerCase(), other, list[1].assets[0].id, "NEW-101"].join(",\n"),
  );
  assert.equal(c.matched, 1);
  assert.equal(c.repeats, 1);
  assert.equal(c.exceptions, c.expected + 2);
  assert.deepEqual(
    c.rows.slice(0, 4).map((r) => r.status),
    ["Matched", "Unexpected", "Unexpected", "Unknown"],
  );
  assert.equal(c.rows[2].site, "MAA");
  assert.equal(c.rows[4].status, "Not seen");
});
test("Full count never mutates custody, inventory or RFID scans", () => {
  const { list, db, area } = fixture();
  const before = structuredClone(db);
  const tags = db.assets.filter((a) => zone(a) === area).map((a) => a.id);
  const c = saveCount(list, 0, area, tags.join(" "), "BLR-W01", t);
  assert.equal(c.matched, tags.length);
  assert.equal(c.exceptions, 0);
  for (const k of ["assets", "events", "floor", "alerts"])
    assert.deepEqual(db[k], before[k]);
});
test("Stocktake input and counter validation precede storage", () => {
  const { list, db, id, area } = fixture();
  for (const data of ["<tag>", "a", "X".repeat(33), (id + " ").repeat(1001)])
    assert.throws(() => reconcile(list, 0, area, data));
  assert.throws(() => saveCount(list, 0, area, id, "MAA-W02", t), /counter/);
  assert.equal(db.counts, undefined);
});
test("Exceptions create local alerts and retain ten most recent runs", () => {
  const { list, db, area } = fixture();
  for (let i = 0; i < 11; i++)
    saveCount(list, 0, area, "unknown", "E-104", t + i);
  assert.equal(db.alerts[0].key, "stock");
  assert.equal(db.counts.length, 10);
  assert.equal(db.counts.at(-1).t, t + 1);
});
test("Only a passed inspection clears a damage hold for a new assignment", () => {
  const { db, a, id } = fixture();
  inspect(db, [], id, { ...result, outcome: "Damaged" }, t);
  const assign = () =>
    changeCustody(
      db,
      [],
      id,
      { action: "Assign", badge: "BLR-W01", due },
      t + 3,
    );
  assert.throws(assign, /hold/);
  inspect(
    db,
    [],
    id,
    { ...result, badge: "BLR-W03", check: "Repair and retest" },
    t + 2,
  );
  assign();
  assert.equal(a.owner, "BLR-W01");
  assert.equal(a.inspections.length, 2);
  assert.throws(() => inspect(db, [], id, result, t + 4), /Return/);
});
test("No inspection from a different facility, non-inspector or invalid outcome", () => {
  const { db, a, id } = fixture();
  for (const bad of [
    { badge: "BLR-W01" },
    { badge: "MAA-W03" },
    { outcome: "ok" },
    { due: t },
    { check: "none" },
  ])
    assert.throws(() => inspect(db, [], id, { ...result, ...bad }, t));
  assert.equal(a.inspections, undefined);
});
test("A flex warning blocks release until an explicit new sample", () => {
  const { db, a, id } = fixture();
  flex(db, a, 80, 0, t);
  assert.throws(() => inspect(db, [], id, result, t + 1), /flex/);
  flex(db, a, 10, 0, t + 2);
  inspect(db, [], id, result, t + 3);
  assert.equal(a.condition, "Good");
});
test("An overdue date cannot be silently rescheduled through Network", () => {
  const { db, a, id } = fixture();
  schedule(db, [], a, t - 1, t);
  assert.throws(() => schedule(db, [], a, due, t), /overdue/);
  inspect(db, [], id, result, t + 1);
  assert.equal(a.service, due);
  assert.ok(db.alerts.find((r) => r.key === "service" && r.assetId === id).end);
});
test("A pending transfer blocks service and only the receiving site or shared staff can accept", () => {
  const { list, db, a, id } = fixture();
  const m = requestMove(list, [], 0, 1, id, "E-104", t);
  assert.throws(() => inspect(db, [m], id, result, t + 1), /pending/);
  assert.throws(() => schedule(db, [m], a, due, t + 1), /pending/);
  assert.throws(() => settle(list, m, "BLR-W01", t + 2), /receiving/);
  settle(list, m, "MAA-W01", t + 3);
  assert.equal(m.status, "Received");
});
test("Portable service history drops extra fields and travels with the asset", () => {
  const { list, db, a, id } = fixture();
  for (let i = 0; i < 21; i++) inspect(db, [], id, result, t + i);
  a.inspections[0].extra = "drop";
  assert.equal(a.inspections.length, 20);
  const m = requestMove(list, [], 0, 1, id, "E-104", t + 22);
  settle(list, m, "E-208", t + 23);
  const payload = { assets: [list[1].assets[0]], moves: [] };
  const row = snapshot(payload).assets[0].inspections[0];
  assert.equal(row.extra, undefined);
  assert.equal(row.t, t + 20);
  a.inspections[0].badge = "Guest";
  assert.throws(() => snapshot(payload), /inspection/);
});

test("An empty zone check records every expected item as unseen without moving it", () => {
  const { list, db, area } = fixture();
  const before = structuredClone(db.assets);
  const c = saveCount(list, 0, area, "", "E-104", t);
  assert.equal(c.matched, 0);
  assert.ok(c.expected > 0);
  assert.equal(c.expected, c.exceptions);
  assert.ok(c.rows.every((r) => r.status === "Not seen"));
  assert.deepEqual(db.assets, before);
  assert.throws(() => reconcile(list, 0, area, ",,,"));
});
