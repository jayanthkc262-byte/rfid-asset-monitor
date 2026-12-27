import test from "node:test";
import assert from "node:assert/strict";
import { facilities, createFacility } from "../web/facilities.js";
import { shift, personMesh } from "../web/crew.js";
import { renderCrew, renderModel } from "../web/render.js";
import { crewView, startView } from "../web/floor.js";
import { prepare } from "../web/operations.js";
import { findAll, validateSites } from "../web/network.js";
test("All industrial sites have mobile operators and no duplicate slot identifiers", () => {
  let count = 0;
  facilities.forEach((f, i) => {
    const workers = shift(i, 1);
    count += workers.length;
    assert.ok(workers.length >= 12);
    assert.equal(new Set(workers.map((a) => a.id)).size, workers.length);
    for (let t = 0; t < 58; t += 0.43)
      for (const a of shift(i, t)) {
        assert.ok(a.x >= 0 && a.x < 34 && a.y >= 0 && a.y < 22);
        assert.ok(Number.isFinite(a.angle) && Number.isFinite(a.phase));
      }
    assert.ok(workers.filter((a) => a.pace > 0).length >= 3);
  });
  assert.equal(count, 148);
});
test("Mesh joints remain finite on walk, scan, seated and load poses", () => {
  for (const a of shift(0, 2.1)) {
    const mesh = personMesh(a);
    assert.ok(mesh.length > 150);
    for (const face of mesh)
      for (const v of face.slice(0, 4)) {
        assert.ok(v.every(Number.isFinite));
        assert.ok(v[2] > 0 && v[2] < 2.6);
      }
  }
});
test("Distinct poses render between ticks and equipment occludes workers", () => {
  const w = 412,
    h = 240,
    view = crewView(w, h, 6, "work"),
    frame = {};
  const base = renderModel(6, view, w, h, false, frame);
  const draw = (t) => renderCrew(base, frame.depth, w, h, view, 6, t);
  const same = (a, b) => Buffer.from(a).equals(Buffer.from(b));
  assert.ok(!same(draw(1), base));
  assert.ok(!same(draw(1), draw(1.6)));
  assert.ok(same(draw(1), draw(1)));
  frame.depth.fill(900);
  assert.ok(same(draw(1), base));
});
test("Ten-site inventory migration retains existing records and resolves industry searches", () => {
  const now = Date.now(),
    list = facilities.map((_, i) => createFacility(i, now));
  list.forEach((s) => prepare(s, now));
  const old = list.slice(0, 6);
  old[0].assets[1].name = "My saved laptop";
  const restored = facilities.map((_, i) => old[i] || list[i]);
  validateSites(restored);
  assert.equal(restored[0].assets[1].name, "My saved laptop");
  for (const [q, id] of [
    ["chemical pump", "BDQ-0002"],
    ["auto chassis", "CJB-0002"],
    ["Surat fabric", "STV-0002"],
    ["Noida laptop", "NDA-0002"],
  ])
    assert.equal(findAll(restored, q, "", now)[0].a.id, id);
});
