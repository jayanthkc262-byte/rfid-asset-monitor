import { inspect } from "../web/review.js";
import test from "node:test";
import assert from "node:assert/strict";
import { facilities, createFacility } from "../web/facilities.js";
import { prepare, person, transfer } from "../web/operations.js";
import { localCrew } from "../web/roster.js";
import { shift } from "../web/crew.js";
import { configureAsset, changeCustody } from "../web/custody.js";
import { validateSites, findAll, requestMove, settle } from "../web/network.js";
import { snapshot } from "../web/snapshot.js";
const t = 1798371100000,
  due = t + 86400000;
const fields = {
  name: "Inspection tablet",
  model: "Rugged",
  serial: "DEMO-27",
  condition: "Good",
  id: "TEST-99",
  service: 0,
  zone: "Storage",
  category: "Tools",
};
function setup() {
  const list = [0, 1].map((n) => createFacility(n, t));
  for (const site of list) prepare(site, t);
  const item = configureAsset(list, [], 0, "", fields, t);
  const act = (
    action,
    badge = "BLR-W01",
    when = due,
    condition = "Good",
    log = [],
  ) =>
    changeCustody(
      list[0],
      log,
      item.id,
      { action, badge, due: when, condition },
      t + 1,
    );
  return { list, item, act };
}
test("All 148 floor workers have distinct local badges matching their role and slot", () => {
  const ids = new Set(),
    names = new Set(),
    jobs = {
      scan: "S",
      walk: "W",
      tablet: "T",
      type: "D",
      carry: "C",
      sort: "P",
    };
  facilities.forEach(({ code }, index) => {
    const site = createFacility(index, t);
    prepare(site, t);
    const team = localCrew[code],
      actors = shift(index, 0);
    assert.equal(team.length, actors.length);
    for (const a of actors) {
      const badge = team[a.id];
      assert.equal(badge.role, jobs[a.job]);
      assert.equal(badge.site, code);
      assert.equal(person(badge.id).slot, a.id);
      ids.add(badge.id);
      names.add(badge.name);
    }
    assert.equal(
      site.assets.filter((a) => person(a.owner)?.site === code).length,
      6,
    );
  });
  assert.equal(names.size, 148);
  assert.equal(ids.size, 148);
});
test("Register, edit fields, preserve original zone and lock alias across tenured assets", () => {
  const { list, item } = setup();
  configureAsset(
    list,
    [],
    0,
    item.id,
    { ...fields, model: "Prober", zone: "Exit gate" },
    t,
  );
  assert.equal(item.model, "Prober");
  assert.equal(item.zone, "Storage");
  assert.throws(
    () => configureAsset(list, [], 0, item.id, { ...fields, id: "MOVED" }, t),
    /locked/,
  );
  assert.throws(
    () =>
      configureAsset(
        list,
        [],
        1,
        "",
        { ...fields, id: "test-99", serial: "" },
        t,
      ),
    /RFID/,
  );
  assert.throws(
    () =>
      configureAsset(
        list,
        [],
        1,
        "",
        { ...fields, id: "OTHER", serial: "demo-27" },
        t,
      ),
    /serial/,
  );
});
test("Assign, reassign without changing zone, extend then return at Receiving", () => {
  const { list, item, act } = setup();
  act("Assign");
  assert.equal(item.owner, "BLR-W01");
  act("Reassign", "BLR-W02");
  assert.equal(item.zone, "Storage");
  act("Renew", "BLR-W02", due + 1000);
  assert.equal(item.due, due + 1000);
  assert.equal(
    findAll(list, "blr-w02 rugged demo-27", "loan", t)[0].a.id,
    item.id,
  );
  act("Return");
  assert.equal(item.owner, "");
  assert.equal(item.due, 0);
  assert.equal(item.zone, "Receiving");
  assert.deepEqual(
    item.custody.map((e) => e.action),
    ["Return", "Renew", "Reassign", "Assign"],
  );
  assert.throws(() => act("Return"), /already/);
});
test("Invalid badge, deadline, single-holder and pending transfer restrictions", () => {
  const { item, act } = setup();
  assert.throws(() => act("Assign", "MAA-W01"), /site/);
  assert.throws(() => act("Assign", "Guest"), /site/);
  assert.throws(() => act("Assign", "BLR-W01", t), /future/);
  assert.throws(
    () =>
      act("Assign", "BLR-W01", due, "Good", [
        { id: item.id, status: "Pending" },
      ]),
    /pending/,
  );
  assert.equal(item.owner, undefined);
  act("Assign");
  assert.throws(() => act("Assign"), /already/);
  assert.throws(() => act("Reassign"), /different/);
  assert.throws(() => act("Renew"), /later/);
  assert.equal(item.custody.length, 1);
});
test("Condition, service and sensor flags prevent new assignments and dispatch", () => {
  const { item, list, act } = setup();
  act("Assign");
  act("Return", "", 0, "Damaged");
  assert.throws(() => act("Assign"), /hold/);
  assert.throws(
    () => requestMove(list, [], 0, 1, item.id, "E-104", t),
    /Condition/,
  );
  assert.throws(
    () => configureAsset(list, [], 0, item.id, fields, t),
    /Record inspection/,
  );
  inspect(
    list[0],
    [],
    item.id,
    { badge: "E-315", outcome: "Good", check: "Repair and retest", due },
    t + 2,
  );
  item.service = t;
  assert.throws(() => act("Assign"), /hold/);
  item.service = 0;
  item.stress = true;
  assert.throws(() => act("Assign"), /hold/);
  item.stress = false;
  act("Assign");
  assert.equal(item.state, "Checked out");
});
test("3D floor badges are internal only and do not bypass exit permissions", () => {
  const { list, item, act } = setup();
  act("Assign");
  assert.equal(transfer(list[0], item, "BLR-W01", "Dispatch", t + 2).ok, true);
  assert.equal(
    transfer(list[0], item, "BLR-W01", "Exit gate", t + 3).ok,
    false,
  );
  assert.equal(transfer(list[0], item, "MAA-W01", "Storage", t + 4).ok, false);
  act("Reassign", "E-104");
  assert.ok(transfer(list[0], item, "E-104", "Exit gate", t + 5).ok);
  assert.throws(() => act("Reassign", "E-208"), /Receiving/);
});
test("Portable backups retain only validated assignment and profile fields", () => {
  const { list, item, act } = setup();
  act("Assign");
  item.custody[0].privateNote = "discard";
  const data = { assets: list[0].assets, moves: list[0].floor.moves };
  const clean = snapshot(data).assets[0];
  assert.equal(clean.owner, "BLR-W01");
  assert.equal(clean.serial, fields.serial);
  assert.equal(clean.custody[0].privateNote, undefined);
  item.custody[0].to = "Guest";
  assert.throws(() => snapshot(data), /custody/);
});
test("History follows a returned item through a two-badge warehouse transfer", () => {
  const { list, item, act } = setup();
  act("Assign");
  act("Return");
  const move = requestMove(list, [], 0, 1, item.id, "E-104", t + 2);
  settle(list, move, "E-208", t + 3);
  validateSites(list);
  assert.equal(list[1].assets[0].custody.length, 2);
  assert.equal(list[1].assets[0].owner, "");
  changeCustody(
    list[1],
    [],
    item.id,
    { action: "Assign", badge: "MAA-W01", due },
    t + 4,
  );
  validateSites(list);
});
