import test from "node:test";
import assert from "node:assert/strict";
import { createFacility, facilities } from "../web/facilities.js";
import { prepare } from "../web/operations.js";
import { snapshot } from "../web/snapshot.js";
import {
  requestMove,
  settle,
  findAll,
  summary,
  validateSites,
  forecast,
  loadByZone,
} from "../web/network.js";
import { truck, startView } from "../web/floor.js";
import { perspective } from "../web/render.js";
const now = 1798347834486;
function setup() {
  const sites = facilities.map((f, n) => {
    const s = createFacility(n, now);
    prepare(s, now);
    return s;
  });
  const m = requestMove(sites, [], 0, 2, "AST-1002", "E-104", now);
  return { sites, m };
}
test("Global search matches city, aliases, employee and hold state", () => {
  const { sites } = setup();
  assert.equal(findAll(sites, "", "", now).length, 480);
  assert.equal(findAll(sites, "PUNE crate", "", now).length, 4);
  assert.equal(findAll(sites, "ast-1002", "", now)[0].place, "Electronics");
  assert.equal(findAll(sites, "", "loan", now).length, 80);
  assert.equal(findAll(sites, "Mira", "attention", now).length, 10);
});
test("A handoff commits once, retains history and keeps snapshots valid", () => {
  const { sites, m } = setup();
  assert.equal(sites[0].assets.length, 48);
  settle(sites, m, "E-208", now + 100);
  assert.equal(sites[0].assets.length, 47);
  assert.equal(sites[2].assets.length, 49);
  assert.equal(sites[2].assets[0].zone, "Receiving");
  assert.equal(m.history.length, 1);
  assert.throws(() => settle(sites, m, "E-208", now + 101), /closed/);
  validateSites(sites);
  for (const s of sites) snapshot({ assets: s.assets, moves: s.floor.moves });
});
test("Reject duplicate requests, duplicate tags and same employee receipt", () => {
  const { sites, m } = setup();
  assert.throws(
    () => requestMove(sites, [m], 0, 2, m.id, "E-104", now),
    /exists/,
  );
  assert.throws(() => settle(sites, m, "E-104", now), /different/);
  sites[2].assets.push({ ...sites[0].assets[1] });
  assert.throws(() => validateSites(sites), /Duplicate/);
  assert.throws(() => settle(sites, m, "E-208", now), /Duplicate/);
});
test("Holds and full receiving bays block pending transfers without losing stock", () => {
  const { sites, m } = setup(),
    a = sites[0].assets[1];
  a.stress = true;
  assert.throws(() => settle(sites, m, "E-208", now), /Flex/);
  a.stress = false;
  a.service = now;
  assert.throws(() => settle(sites, m, "E-208", now), /Inspection/);
  a.service = 0;
  sites[2].assets.forEach((x) => (x.zone = "Receiving"));
  assert.ok(loadByZone(sites[2])[0].percent > 100);
  assert.throws(() => settle(sites, m, "E-208", now), /full/);
  settle(sites, m, null, now, true);
  assert.equal(m.status, "Cancelled");
  assert.equal(sites[0].assets.length, 48);
});
test("Offline stations and unprivileged dispatches are blocked", () => {
  const { sites, m } = setup();
  assert.throws(
    () => requestMove(sites, [], 1, 2, "MAA-0002", "E-315", now),
    /permission/,
  );
  sites[2].scenario = "offline";
  assert.equal(summary(sites[2], now).warning, "Offline");
  assert.throws(() => settle(sites, m, "E-208", now), /Resume/);
});
test("Forecast uses completed hours and exposes error against earlier observations", () => {
  const hour = 3600000,
    t = 24 * hour;
  const events = Array.from({ length: 13 }, (_, i) => ({
    kind: "Scan",
    t: t - (12 - i) * hour,
  }));
  assert.deepEqual(forecast(events, t), {
    counts: Array(12).fill(1),
    estimate: 1,
    mae: 0,
    enough: true,
  });
  assert.equal(forecast([], t).enough, false);
});
test("Lift vehicle projects all headings with finite coordinates", () => {
  const { project } = perspective(620, 400, startView());
  for (let n = 0; n < 8; n++) {
    const mesh = truck(project, 8, 11, (n * Math.PI) / 4);
    assert.doesNotMatch(mesh, /NaN|undefined|Infinity/);
    assert.ok(mesh.includes("polygon"));
  }
});
