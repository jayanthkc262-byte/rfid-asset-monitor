import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createStore,
  observe,
  demoStep,
  sample,
  stale,
  robust,
  novelty,
  resolve,
  tick,
  csv,
} from "../web/engine.js";
const now = Date.UTC(2026, 0, 2);
const db = () => createStore(now, false);
const reading = (t, c = 24, rh = 50) => ({ t, c, rh, valid: true });
test("no fabricated data in an empty hardware session", () => {
  let d = db();
  assert.equal(d.assets.length + d.readings.length + d.events.length, 0);
  assert(stale(d, now));
});
test("demo fixtures use reproducible data", () => {
  let d = createStore(now);
  assert.deepEqual(d, createStore(now));
  assert.equal(d.assets.length, 48);
});
test("scan preserves inventory status", () => {
  let d = createStore(now);
  let a = d.assets[0];
  let status = a.state;
  observe(d, a.id, now);
  assert.equal(a.state, status);
});
test("deliberate check-out and check-in", () => {
  let d = createStore(now),
    a = d.assets[0];
  observe(d, a.id, now, "Check-out");
  assert.equal(a.state, "Checked out");
  observe(d, a.id, now, "Check-in");
  assert.equal(a.state, "Available");
});
test("same-reader debounce and boundary", () => {
  let d = db();
  assert(observe(d, "tag", now));
  assert(!observe(d, "tag", now + 1499));
  assert(observe(d, "tag", now + 1500));
});
test("unknown tag cannot be checked out", () =>
  assert(!observe(db(), "tag", now, "Check-out")));
test("repeated event ID is suppressed even after cooldown", () => {
  let d = db();
  for (let j of [0, 5000])
    observe(d, "tag", now + j, "Scan", "gate", false, "a");
  assert.equal(d.events.length, 1);
});
test("duration and recovery", () => {
  let d = db();
  for (const dt of [0, 5000, 9999]) sample(d, reading(now + dt, 36));
  assert.equal(d.alerts.length, 0);
  sample(d, reading(now + 10000, 36));
  sample(d, reading(now + 15000, 36));
  assert.equal(d.alerts.length, 1);
  sample(d, reading(now + 16000));
  assert.equal(d.alerts[0].end, now + 16000);
});
test("threshold equality is normal", () => {
  let d = db();
  d.limits.duration = 0;
  sample(d, reading(now, 30, 70));
  assert.equal(d.alerts.length, 0);
});
test("sensor fault clears values and pending durations", () => {
  let d = db();
  sample(d, reading(now, 35, 79));
  sample(d, reading(now + 8000, NaN));
  assert.equal(d.alerts[0].key, "invalid");
  assert.equal(d.readings.at(-1).rh, null);
  sample(d, reading(now + 10000, 35, 79));
  assert.equal(d.alerts.length, 1);
});
test("humidity above 100 is invalid", () => {
  let d = db();
  sample(d, reading(now, 23, 101));
  assert(!d.readings[0].valid);
});
test("stale at 20 seconds", () => {
  let d = db();
  sample(d, reading(now));
  assert(!stale(d, now + 19999));
  tick(d, now + 20000);
  assert.equal(d.alerts[0].key, "offline");
});
test("out-of-order readings rejected", () => {
  let d = db();
  sample(d, reading(now));
  assert(!sample(d, reading(now - 1)));
});
test("scheduled miss clears on observation", () => {
  let d = db();
  d.miss = now;
  tick(d, now);
  observe(d, "tag", now + 1);
  assert(d.alerts[0].end);
});
test("disconnected demo produces no synthetic updates", () => {
  let d = createStore(now);
  d.scenario = "offline";
  demoStep(d, now + 30000);
  assert.equal(d.last, now);
  assert(stale(d, now + 30000));
});
test("critical simulation triggers both limits", () => {
  let d = createStore(now);
  d.scenario = "critical";
  demoStep(d, now + 1);
  demoStep(d, now + 10001);
  assert.deepEqual(
    d.alerts
      .filter((a) => !a.end)
      .map((a) => a.key)
      .sort(),
    ["rh", "temp"],
  );
});
test("robust scale is finite for a constant series", () => {
  assert.equal(robust(Array(12).fill(24), 27).score, 6);
});
test("novelty model waits for a baseline", () =>
  assert.equal(novelty([reading(0)]), null));
test("kNN flags a humidity shift with temperature unchanged", () => {
  let rows = Array.from({ length: 30 }, (_, j) => reading(j, 24, 50 + (j % 3)));
  assert(!novelty(rows).unusual);
  assert(novelty([...rows, reading(30, 24, 80)]).unusual);
});
test("CSV quoting and formula neutralization", () =>
  assert.equal(csv([["=CMD", 'a"b,c', -1]]), '"\'=CMD","a""b,c","-1"'));
test("replay fixture starts with a scan, includes recovery and sensor fault", () => {
  let d = db();
  let r = JSON.parse(readFileSync("web/replay.json"));
  assert(r[0].id);
  for (let a of r) sample(d, { ...a, t: Date.parse(a.t), valid: a.c !== null });
  assert.deepEqual(
    d.alerts.map((a) => a.key),
    ["invalid", "temp"],
  );
  assert(d.alerts.every((a) => a.end));
});
