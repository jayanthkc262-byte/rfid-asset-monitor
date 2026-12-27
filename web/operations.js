import { localCrew, crewMember } from "./roster.js";
import { observe, titles } from "./engine.js";
export const zones = [
  "Receiving",
  "Storage",
  "Electronics",
  "Service",
  "Dispatch",
  "Exit gate",
];
export const staff = [
  { id: "E-104", name: "Anika Rao", team: "Logistics", exit: true },
  { id: "E-208", name: "Dev Shah", team: "Engineering", exit: true },
  { id: "E-315", name: "Mira Das", team: "Maintenance", exit: false },
  { id: "E-421", name: "Arun Roy", team: "Operations", exit: true },
];
export const person = (id) => staff.find((p) => p.id === id) || crewMember(id);
export const staffFor = (code) => [...staff, ...(localCrew[code] || [])];
Object.assign(titles, {
  gate: "Transfer denied",
  strain: "Flex limit exceeded",
  route: "Unusual movement",
  stock: "Stocktake discrepancy",
  late: "Overdue return",
  service: "Service due",
});
const DAY = 86400000;
const places = ["Storage", "Electronics", "Service", "Receiving", "Dispatch"];
export function prepare(db, t) {
  if (db.floor) return;
  db.floor = { moves: [], adjust: 0, pressure: 70, bend: 35 };
  db.assets.forEach((a, j) => {
    a.zone = places[j % 5];
    if (a.state === "Checked out") {
      const local = localCrew[db.facility];
      a.owner =
        local && j >= 14
          ? local[Math.floor((j - 14) / 6) % local.length].id
          : staff[j % staff.length].id;
      a.due = t + (j === 2 ? -1 : 2) * DAY;
    }
  });
  const examples = [
    [7, 0, 1],
    [3, 1, 3],
    [4, 2, 4],
    [0, 2, 1],
    [1, 1, ["PNQ", "BOM", "COK"].includes(db.facility) ? 0 : 2],
  ];
  examples.forEach(([j, from, to], k) => {
    const a = db.assets[j];
    if (!a) return;
    db.floor.moves.unshift({
      t: t - (5 - k) * 237000,
      id: a.id,
      from: zones[from],
      to: zones[to],
      badge: staff[k % 4].id,
      ok: true,
      reason: "Sample transfer",
      score: routeScore(db.floor.moves, zones[from], zones[to]),
    });
    a.zone = zones[to];
  });
  reminders(db, t);
}
export function zone(a) {
  return zones.includes(a?.zone) ? a.zone : zones[0];
}
export function report(db, key, t, reason, assetId, ongoing = false) {
  if (
    ongoing &&
    db.alerts.some((a) => a.key === key && a.assetId === assetId && !a.end)
  )
    return;
  db.alerts.unshift({
    key,
    t,
    reason,
    assetId,
    ack: 0,
    end: ongoing ? 0 : t,
    id: ++db.seq,
  });
  db.alerts.length = Math.min(300, db.alerts.length);
}
function close(db, key, id, t) {
  for (const x of db.alerts)
    if (x.key === key && x.assetId === id && !x.end) x.end = t;
}
export function reminders(db, t) {
  for (const a of db.assets) {
    if (a.owner && a.due && t >= a.due)
      report(
        db,
        "late",
        t,
        a.id + " · " + person(a.owner).name + " missed the return deadline.",
        a.id,
        true,
      );
    else close(db, "late", a.id, t);
    if (a.service && a.service <= t)
      report(db, "service", t, a.id + " is due for inspection.", a.id, true);
    else close(db, "service", a.id, t);
  }
}
export function issue(db, a, badge, due, t) {
  if (
    !person(badge) ||
    (person(badge).site && person(badge).site !== db.facility) ||
    a.state !== "Available" ||
    !Number.isFinite(due) ||
    due <= t
  )
    return false;
  if (!observe(db, a.id, t, "Check-out", badge)) return false;
  a.owner = badge;
  a.due = due;
  return true;
}
export function receive(db, a, t) {
  if (a.state !== "Checked out") return false;
  const from = zone(a);
  observe(db, a.id, t, "Check-in", "Receiving");
  a.owner = "";
  a.due = 0;
  a.zone = "Receiving";
  record(db, {
    t,
    id: a.id,
    from,
    to: a.zone,
    badge: "Desk",
    ok: true,
    reason: "Checked in",
    score: null,
  });
  close(db, "late", a.id, t);
  return true;
}
// Synthetic reference transition counts, updated with the last 200 successful transfers.
const prior = [
  [0, 28, 10, 4, 5, 0],
  [10, 0, 19, 6, 14, 0],
  [5, 24, 0, 9, 15, 0],
  [8, 19, 12, 0, 6, 0],
  [6, 12, 3, 1, 0, 25],
  [29, 0, 0, 0, 0, 0],
];
export function routeScore(moves, from, to) {
  const row = prior[zones.indexOf(from)].map((x) => x + 1);
  for (const m of moves
    .filter((m) => m.ok && m.from === from && m.to !== from)
    .slice(0, 200))
    row[zones.indexOf(m.to)]++;
  return row[zones.indexOf(to)] / row.reduce((a, b) => a + b, 0);
}
function record(db, m) {
  db.floor.moves.unshift(m);
  db.floor.moves.length = Math.min(500, db.floor.moves.length);
}
export function transfer(db, a, badge, to, t) {
  const local = (z) =>
    z === "Electronics" && db.facility && db.facility !== "BLR"
      ? db.readerNames[1]
      : z;
  const from = zone(a),
    p = person(badge),
    exit = to === "Exit gate";
  if (!zones.includes(to) || from === to) return null;
  let reason = "";
  if (!p || (p.site && p.site !== db.facility)) reason = "Badge not recognized";
  else if (from === "Exit gate") reason = "Return the asset at Receiving first";
  else if (exit) {
    if (!a.owner) reason = "No employee assignment";
    else if (a.owner !== badge) reason = "Badge differs from assignee";
    else if (!p.exit) reason = "Badge lacks exit permission";
    else if (a.due <= t) reason = "Return overdue";
    else if (a.service && a.service <= t) reason = "Inspection required";
    else if (a.condition && a.condition !== "Good")
      reason = "Inspection required";
    else if (a.stress) reason = "Inspect sensor warning first";
  }
  const score = routeScore(db.floor.moves, from, to);
  const m = {
    id: a.id,
    from,
    to,
    t,
    badge,
    score,
    reason: reason || "Authorized",
    ok: !reason,
  };
  record(db, m);
  if (reason) {
    report(db, "gate", t, a.id + " · " + reason + " · " + local(to), a.id);
    return m;
  }
  a.zone = to;
  observe(db, a.id, t, "Scan", local(to));
  if (score < 0.05)
    report(
      db,
      "route",
      t,
      a.id +
        " · " +
        local(from) +
        " to " +
        local(to) +
        " has a " +
        (score * 100).toFixed(1) +
        "% estimated route probability.",
      a.id,
    );
  return m;
}
export function flex(db, a, pressure, bend, t) {
  if (
    !Number.isFinite(pressure) ||
    pressure < 0 ||
    pressure > 100 ||
    !Number.isFinite(bend) ||
    bend < 0 ||
    bend > 90
  )
    return false;
  const high = pressure >= db.floor.pressure || bend >= db.floor.bend;
  a.flex = { pressure, bend, t };
  a.stress = high;
  if (high)
    report(
      db,
      "strain",
      t,
      a.id +
        " · Load " +
        pressure +
        "%, bend " +
        bend +
        "°. Inspect the asset.",
      a.id,
      true,
    );
  else close(db, "strain", a.id, t);
  return true;
}
