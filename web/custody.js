import {
  zones,
  zone,
  person,
  issue,
  receive,
  reminders,
} from "./operations.js";
import { observe } from "./engine.js";
import { snapshot } from "./snapshot.js";

const validDate = (n) => Number.isSafeInteger(n) && n > 0 && n < 1e13;
function entry(db, a, action, from, to, due, t) {
  a.custody = [{ action, from, to, due, t }, ...(a.custody || [])].slice(0, 20);
  logChange(
    db,
    t,
    [a.id, action, from, to, due ? new Date(due).toISOString() : ""]
      .filter(Boolean)
      .join(" · "),
  );
}
function logChange(db, t, description) {
  db.audit.unshift({ t, entry: description });
  db.audit.length = Math.min(1000, db.audit.length);
}
function hasPending(log, id) {
  if (log.some((m) => m.id === id && m.status === "Pending"))
    throw Error("Finish or cancel the pending site transfer first.");
}
export function changeCustody(
  db,
  log,
  id,
  { action, badge, due, condition },
  t,
) {
  const a = db.assets.find((x) => x.id === id);
  if (!a) throw Error("This asset is no longer at this site.");
  const prior = a.owner || "";
  if (action === "Return") {
    if (!["Good", "Inspect", "Damaged"].includes(condition))
      throw Error("Choose the condition at return.");
    if (a.condition && a.condition !== "Good" && condition === "Good")
      throw Error("Return on hold, then record an inspection.");
    if (!prior || !receive(db, a, t))
      throw Error("This item is already checked in.");
    a.condition = condition;
    entry(db, a, action, prior, "", 0, t);
  } else {
    hasPending(log, id);
    const p = person(badge);
    if (!p || (p.site && p.site !== db.facility))
      throw Error("Choose an employee from this site.");
    if (!validDate(due) || due <= t)
      throw Error("Choose a future return deadline.");
    if (
      a.stress ||
      (a.service && a.service <= t) ||
      (a.condition && a.condition !== "Good")
    )
      throw Error(
        "Resolve the inspection or condition hold before assignment.",
      );
    if (zone(a) === "Exit gate")
      throw Error(
        "Check this asset in at Receiving before changing its assignment.",
      );
    if (action === "Assign") {
      if (prior || !issue(db, a, badge, due, t))
        throw Error("This asset is already assigned.");
    } else {
      if (!prior || a.state !== "Checked out")
        throw Error("No current assignment.");
      if (action === "Renew" && badge === prior) {
        if (due <= a.due)
          throw Error("Choose a later date to extend the loan.");
      } else if (action === "Reassign" && badge !== prior) {
        observe(db, a.id, t, "Check-in", prior);
        observe(db, a.id, t, "Check-out", badge);
      } else throw Error("Select a different employee for a handover.");
      a.owner = badge;
      a.due = due;
    }
    entry(db, a, action, prior, badge, due, t);
  }
  reminders(db, t);
  return a;
}
export function configureAsset(list, log, index, existing, fields, t) {
  const db = list[index],
    id = fields.id.trim(),
    a = db.assets.find((x) => x.id === existing);
  const name = fields.name.trim(),
    category = fields.category.trim(),
    serial = fields.serial.trim(),
    model = fields.model.trim();
  if (
    !/^[A-Za-z0-9_-]{3,32}$/.test(id) ||
    (existing && (!a || id !== existing))
  )
    throw Error("Use a unique 3–32 character alias. Existing IDs are locked.");
  if (
    !name ||
    !category ||
    /[<>\u0000-\u001f]/.test(name + category + serial + model) ||
    name.length > 60 ||
    category.length > 32 ||
    serial.length > 40 ||
    model.length > 48
  )
    throw Error(
      "Enter a valid asset name, category and optional equipment details.",
    );
  if (!["Good", "Inspect", "Damaged"].includes(fields.condition))
    throw Error("Choose an asset condition.");
  if (fields.service !== 0 && !validDate(fields.service))
    throw Error("Choose a valid inspection date.");
  for (const site of list)
    for (const item of site.assets) {
      if (item === a) continue;
      if (item.id.toUpperCase() === id.toUpperCase())
        throw Error(
          "That RFID alias is already registered at " + site.facility + ".",
        );
      if (serial && item.serial?.toLowerCase() === serial.toLowerCase())
        throw Error(
          "That serial alias is already registered at " + site.facility + ".",
        );
    }
  hasPending(log, id);
  if (
    a &&
    ((a.condition && a.condition !== "Good" && fields.condition === "Good") ||
      (a.service && a.service <= t && fields.service !== a.service))
  )
    throw Error(
      "Use Record inspection to release a hold or change an overdue date.",
    );
  if (!a && db.assets.length >= 500)
    throw Error("This site has reached its 500-asset limit.");
  if (!a && (!zones.includes(fields.zone) || fields.zone === "Exit gate"))
    throw Error("Choose an internal starting zone.");
  const record = {
    ...(a || { id, state: "Available", icon: "box", zone: fields.zone }),
    name,
    category,
    model,
    serial,
    condition: fields.condition,
    service: fields.service,
  };
  snapshot({ assets: [record], moves: [] });
  if (a) Object.assign(a, record);
  else db.assets.unshift(record);
  logChange(
    db,
    t,
    (a ? "Configured " : "Registered ") +
      id +
      " · " +
      name +
      " · " +
      record.condition,
  );
  reminders(db, t);
  return a || record;
}
