import { displayZone, facilities } from "./facilities.js";
import { zones, zone, person } from "./operations.js";
import { observe, novelty } from "./engine.js";

export const limits = [14, 20, 16, 12, 14, 8];
export const ratio = (v, total) => (total ? Math.round((v * 100) / total) : 0);
export function loadByZone(db) {
  return zones.map((z, j) => {
    const count = db.assets.filter((a) => zone(a) === z).length;
    return { count, limit: limits[j], percent: ratio(count, limits[j]) };
  });
}
export function flags(a, t) {
  const warnings = [];
  if (a.condition && a.condition !== "Good")
    warnings.push("Condition · " + a.condition);
  if (a.stress) warnings.push("Flex hold");
  if (a.service && a.service <= t) warnings.push("Inspection due");
  if (a.owner && a.due && a.due <= t) warnings.push("Loan overdue");
  return warnings;
}
export function summary(db, t) {
  const load = loadByZone(db),
    last = db.readings.at(-1),
    model = novelty(db.readings);
  const available = db.assets.filter((a) => a.state === "Available").length;
  const issues = db.assets.filter((a) => flags(a, t).length);
  const ambient =
    last?.valid && (last.c > db.limits.temp || last.rh > db.limits.rh);
  const warning = ["offline", "paused"].includes(db.scenario)
    ? db.scenario === "offline"
      ? "Offline"
      : "Paused"
    : !last?.valid
      ? "No sample"
      : ambient
        ? "Over limit"
        : model?.unusual
          ? "Unusual pair"
          : "Within limits";
  return {
    load,
    available,
    issues,
    ambient,
    warning,
    model,
    last,
    utilization: ratio(db.assets.length - available, db.assets.length),
  };
}
export function findAll(sites, query, filter, t) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return sites.flatMap((db, n) =>
    db.assets.flatMap((a) => {
      const f = facilities[n],
        owner = person(a.owner)?.name || "",
        place = displayZone(n, zone(a)),
        warnings = flags(a, t);
      const text = [
        a.id,
        a.name,
        a.category,
        a.model,
        a.serial,
        a.owner,
        a.condition,
        f.code,
        f.city,
        f.title,
        owner,
        place,
        a.state,
        ...warnings,
      ]
        .join(" ")
        .toLowerCase();
      if (
        !words.every((w) => text.includes(w)) ||
        (filter === "attention" && !warnings.length) ||
        (filter === "loan" && !a.owner) ||
        (filter === "available" && a.state !== "Available")
      )
        return [];
      return [{ n, a, owner, place, warnings }];
    }),
  );
}
export function eligibility(db, a, t) {
  if (!a) return "Asset has moved";
  if (a.state !== "Available" || a.owner) return "Return the loan first";
  if (zone(a) === "Exit gate") return "Return at Receiving first";
  if (flags(a, t).length) return flags(a, t)[0];
  if (db.assets.length <= 1) return "Keep one asset at the site";
  if (["paused", "offline"].includes(db.scenario))
    return "Resume the source reader";
  return "";
}
export function requestMove(sites, ledger, from, to, id, employee, t) {
  const s = sites[from],
    d = sites[to],
    a = s?.assets.find((x) => x.id === id);
  if (!s || !d || from === to) throw Error("Choose two different facilities.");
  if (!person(employee)?.exit)
    throw Error("Use a badge with dispatch permission.");
  const error = eligibility(s, a, t);
  if (error) throw Error(error);
  if (d.assets.some((x) => x.id === id))
    throw Error("Duplicate destination tag.");
  if (ledger.some((x) => x.status === "Pending" && x.id === id))
    throw Error("A request already exists for this tag.");
  if (ledger.filter((x) => x.status === "Pending").length >= 50)
    throw Error("Review open requests first.");
  return {
    from,
    to,
    id,
    employee,
    name: a.name,
    t,
    status: "Pending",
    origin: zone(a),
  };
}
// Re-check the asset, limits and badge at receipt. No inventory changes on refusal.
export function settle(sites, entry, receiver, t, cancel = false) {
  if (entry.status !== "Pending") throw Error("This request is closed.");
  if (cancel) {
    entry.status = "Cancelled";
    entry.closed = t;
    return;
  }
  if (
    !person(receiver) ||
    receiver === entry.employee ||
    (person(receiver).site &&
      person(receiver).site !== sites[entry.to]?.facility)
  )
    throw Error("Select a different receiving employee.");
  const { from, to, id, employee } = entry;
  const check = requestMove(sites, [], from, to, id, employee, t);
  if (entry.name !== check.name || entry.origin !== check.origin)
    throw Error("The item changed. Cancel and prepare a fresh request.");
  const src = sites[from],
    dst = sites[to];
  if (["paused", "offline"].includes(dst.scenario))
    throw Error("Resume the receiving reader.");
  if (loadByZone(dst)[0].percent >= 100 || dst.assets.length >= 500)
    throw Error("Receiving is full. Move an item to storage first.");
  const a = src.assets.find((x) => x.id === id);
  src.assets = src.assets.filter((x) => x !== a);
  entry.history = src.floor.moves.filter((m) => m.id === id);
  src.floor.moves = src.floor.moves.filter((m) => m.id !== id);
  a.zone = "Receiving";
  dst.assets.unshift(a);
  for (const [db, action] of [
    [src, "Released"],
    [dst, "Received"],
  ]) {
    observe(
      db,
      id,
      t,
      "Scan",
      action + " · " + facilities[action === "Released" ? to : from].code,
    );
    db.audit.unshift({
      t,
      entry:
        action +
        " " +
        id +
        " · " +
        facilities[from].city +
        " → " +
        facilities[to].city +
        " · " +
        employee +
        " / " +
        receiver,
    });
    db.audit.length = Math.min(db.audit.length, 1000);
  }
  Object.assign(entry, { status: "Received", receiver, closed: t });
}
// Rolling, one-hour-ahead scan volume estimate. Only complete time bins are used.
export function forecast(events, t) {
  const end = Math.floor(t / 3600000) * 3600000,
    counts = Array(12).fill(0);
  for (const e of events) {
    const j = 12 + Math.floor((e.t - end) / 3600000);
    if (e.kind === "Scan" && j >= 0 && j < 12) counts[j]++;
  }
  const predict = (i) =>
    (counts[i - 3] + 2 * counts[i - 2] + 3 * counts[i - 1]) / 6;
  const mae =
    counts.slice(3).reduce((s, x, j) => s + Math.abs(x - predict(j + 3)), 0) /
    9;
  return {
    counts,
    estimate: Math.round(predict(12)),
    mae: +mae.toFixed(1),
    enough: events.some((e) => e.t <= end - 12 * 3600000),
  };
}
export function validateSites(sites) {
  const ids = new Set(),
    serials = new Set();
  for (const db of sites)
    for (const a of db.assets) {
      if (ids.has(a.id.toUpperCase()))
        throw Error(
          "Duplicate tag " +
            a.id +
            " across sites. Resolve the conflict before importing.",
        );
      ids.add(a.id.toUpperCase());
      if (a.serial) {
        const key = a.serial.toLowerCase();
        if (serials.has(key))
          throw Error("Duplicate serial alias across sites.");
        serials.add(key);
      }
      if (person(a.owner)?.site && person(a.owner).site !== db.facility)
        throw Error("Assignment belongs to another site.");
    }
}
