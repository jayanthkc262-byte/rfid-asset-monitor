import test from "node:test";
import assert from "node:assert/strict";
import {
  facilities,
  createFacility,
  demoKey,
  displayZone,
} from "../web/facilities.js";
import { demoStep } from "../web/engine.js";
import { prepare, transfer } from "../web/operations.js";
import { snapshot } from "../web/snapshot.js";
import { renderModel, perspective } from "../web/render.js";
import { startView, pallet } from "../web/floor.js";
import { centers } from "../web/geometry.js";
const t = 1798347834486;
test("All facilities have distinct inventory and independent, portable records", () => {
  const keys = new Set(),
    ids = new Set();
  facilities.forEach((f, n) => {
    const db = createFacility(n, t);
    prepare(db, t);
    keys.add(demoKey(n));
    assert.equal(db.assets.length, 48);
    assert.equal(db.facility, f.code);
    for (const a of db.assets) ids.add(a.id);
    assert.ok(db.events.every((e) => db.assets.some((a) => a.id === e.id)));
    assert.equal(
      snapshot({ assets: db.assets, moves: db.floor.moves }).assets.length,
      48,
    );
    assert.equal(displayZone(n, "Electronics"), f.area);
  });
  assert.equal(keys.size, 10);
  assert.equal(ids.size, 480);
});
test("Cold storage has separate climate limits, alert duration and recovery", () => {
  const db = createFacility(2, t);
  assert.equal(db.limits.temp, 7);
  assert.equal(db.limits.rh, 82);
  db.scenario = "hot";
  demoStep(db, t + 5000);
  assert.equal(db.readings.at(-1).c, 11.8);
  assert.ok(!db.alerts.some((a) => a.key === "temp" && !a.end));
  demoStep(db, t + 16000);
  assert.ok(db.alerts.some((a) => a.key === "temp" && !a.end));
  db.scenario = "normal";
  demoStep(db, t + 21000);
  assert.ok(!db.alerts.some((a) => a.key === "temp" && !a.end));
});
test("An approved chilled bay delivery updates the local scan log only", () => {
  const db = createFacility(2, t),
    other = createFacility(5, t);
  for (const d of [db, other]) prepare(d, t);
  const a = db.assets[1];
  assert.equal(a.zone, "Receiving");
  assert.ok(transfer(db, a, "E-104", "Electronics", t + 5000).ok);
  assert.equal(db.events[0].reader, "Chilled bay");
  assert.equal(other.assets[1].zone, "Receiving");
});
test("Ten scenes produce distinct pixel images and the camera rotates", () => {
  const view = startView(),
    frames = facilities.map((_, n) => renderModel(n, view, 275, 160));
  for (const [i, frame] of frames.entries()) {
    assert.equal(frame.length, 275 * 160 * 4);
    assert.ok(new Set(frame).size > 95);
    for (const other of frames.slice(i + 1))
      assert.ok(!Buffer.from(frame).equals(Buffer.from(other)));
  }
  const spun = renderModel(5, { ...view, angle: 1.54 }, 275, 160, true);
  assert.ok(!Buffer.from(frames[5]).equals(Buffer.from(spun)));
});
test("All six zone anchors and moving pallet project across an entire orbit", () => {
  for (let i = 0; i < 24; i++) {
    const { project } = perspective(340, 300, {
      ...startView(),
      angle: (i * Math.PI) / 12,
    });
    for (let [x, y] of centers) {
      const [u, v] = project([x, y, 2]);
      assert.ok(u > 0 && v > 0 && u < 340 && v < 300);
    }
    const svg = pallet(project, 5, 11);
    assert.match(svg, /polygon/);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
  }
});
