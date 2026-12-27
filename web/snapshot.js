// Explicit allow-list for portable demo records. No hardware sessions or credentials.
import { zones, zone, person } from "./operations.js";
const word = (v, n = 60) =>
  typeof v === "string" &&
  v.trim() &&
  v.length <= n &&
  !/[<>\x00-\x1f]/.test(v);
const stamp = (v) => Number.isSafeInteger(v) && v >= 0 && v < 1e13;
const between = (n, max) => Number.isFinite(n) && n >= 0 && n <= max;

export function snapshot(data) {
  if (
    !Array.isArray(data?.assets) ||
    !data.assets.length ||
    data.assets.length > 500 ||
    !Array.isArray(data?.moves) ||
    data.moves.length > 500
  )
    throw Error("Invalid inventory");
  const ids = new Set(),
    aliases = new Set(),
    serials = new Set();
  const assets = data.assets.map((a) => {
    const { id, name, category, state, owner = "", due = 0, service = 0 } = a;
    if (
      !word(id, 32) ||
      !/^[a-zA-Z0-9_-]{3,32}$/.test(id) ||
      aliases.has(id.toUpperCase()) ||
      !word(name) ||
      !word(category, 32) ||
      !["Available", "Checked out"].includes(state) ||
      !stamp(service) ||
      !stamp(due) ||
      typeof owner !== "string" ||
      (owner && !person(owner)) ||
      !!owner !== (state === "Checked out") ||
      !!owner !== !!due
    )
      throw Error("Invalid asset");
    ids.add(id);
    aliases.add(id.toUpperCase());
    if (a.serial) {
      if (!word(a.serial, 40) || serials.has(a.serial.toLowerCase()))
        throw Error("Invalid serial alias");
      serials.add(a.serial.toLowerCase());
    }
    const out = {
      id,
      name,
      category,
      state,
      owner,
      due,
      service,
      zone: zone(a),
      icon: /^[a-z0-9-]{1,30}$/.test(a.icon || "") ? a.icon : "box",
    };
    for (const [field, limit] of [
      ["model", 48],
      ["serial", 40],
    ]) {
      if (a[field] !== undefined && a[field] !== "") {
        if (!word(a[field], limit)) throw Error("Invalid asset configuration");
        out[field] = a[field];
      }
    }
    if (a.condition !== undefined) {
      if (!["Good", "Inspect", "Damaged"].includes(a.condition))
        throw Error("Invalid condition");
      out.condition = a.condition;
    }
    if (a.custody !== undefined) {
      if (!Array.isArray(a.custody) || a.custody.length > 20)
        throw Error("Invalid custody log");
      out.custody = a.custody.map(({ action, from, to, due, t }) => {
        if (
          !stamp(due) ||
          !stamp(t) ||
          typeof from !== "string" ||
          typeof to !== "string" ||
          (from && !person(from)) ||
          (to && !person(to)) ||
          !(
            (action === "Assign" && !from && to && due > t) ||
            (action === "Return" && from && !to && !due) ||
            (action === "Reassign" && from && to && from !== to && due > t) ||
            (action === "Renew" && from && to === from && due > t)
          )
        )
          throw Error("Invalid custody record");
        return { action, from, to, due, t };
      });
    }
    if (a.inspections !== undefined) {
      if (!Array.isArray(a.inspections) || a.inspections.length > 20)
        throw Error("Invalid inspection history");
      out.inspections = a.inspections.map(
        ({ badge, outcome, due, check, t }) => {
          if (
            !["Quality checks", "Maintenance"].includes(person(badge)?.team) ||
            !stamp(t) ||
            !stamp(due) ||
            due <= t ||
            !["Good", "Inspect", "Damaged"].includes(outcome) ||
            !["Visual check", "Function test", "Repair and retest"].includes(
              check,
            )
          )
            throw Error("Invalid inspection");
          return { badge, outcome, due, check, t };
        },
      );
    }
    if (a.flex) {
      const { pressure, bend, t } = a.flex;
      if (!between(pressure, 100) || !between(bend, 90) || !stamp(t))
        throw Error("Invalid simulated reading");
      out.flex = { pressure, bend, t };
      out.stress = pressure >= 70 || bend >= 35;
    }
    return out;
  });
  const moves = data.moves.map(
    ({ id, t, from, to, badge, ok, score, reason }) => {
      if (
        !word(id, 32) ||
        !ids.has(id) ||
        !stamp(t) ||
        !zones.includes(from) ||
        !zones.includes(to) ||
        (!person(badge) && !["Guest", "Desk"].includes(badge)) ||
        typeof ok !== "boolean" ||
        !(score === null || between(score, 1)) ||
        !word(reason, 100)
      )
        throw Error("Invalid movement");
      return { id, t, from, to, badge, ok, score, reason };
    },
  );
  return { assets, moves };
}
