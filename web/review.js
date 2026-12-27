import { zone, zones, person, reminders, report } from "./operations.js";
import { displayZone } from "./facilities.js";

const upper = (s) => s.toUpperCase();
export function reconcile(list, n, area, input) {
  if (!zones.includes(area) || !list[n]) throw Error("Select a valid zone.");
  const tags = input
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(upper);
  if (
    (!tags.length && input.trim()) ||
    tags.length > 1000 ||
    tags.some((id) => !/^[A-Z0-9_-]{3,32}$/.test(id))
  )
    throw Error(
      "Use up to 1,000 aliases, each 3–32 letters, digits, underscores or dashes.",
    );
  const records = new Map(),
    expected = [];
  list.forEach((db, j) =>
    db.assets.forEach((a) => {
      const row = {
        id: a.id,
        name: a.name,
        site: db.facility,
        place: displayZone(j, zone(a)),
        expected: j === n && zone(a) === area,
      };
      records.set(upper(a.id), row);
      if (row.expected) expected.push(row);
    }),
  );
  const reads = new Map();
  for (const id of tags) reads.set(id, (reads.get(id) || 0) + 1);
  const rows = [];
  for (const [id, hits] of reads) {
    const row = records.get(id);
    rows.push({
      ...row,
      id: row?.id || id,
      hits,
      status: !row ? "Unknown" : row.expected ? "Matched" : "Unexpected",
    });
  }
  for (const row of expected)
    if (!reads.has(upper(row.id)))
      rows.push({ ...row, hits: 0, status: "Not seen" });
  const matched = rows.filter((r) => r.status === "Matched").length;
  return {
    area,
    expected: expected.length,
    matched,
    exceptions: rows.length - matched,
    repeats: tags.length - reads.size,
    rows,
  };
}
export function saveCount(list, n, area, input, badge, t) {
  const db = list[n],
    p = person(badge);
  if (!p || (p.site && p.site !== db.facility))
    throw Error("Select a counter from this site.");
  const count = reconcile(list, n, area, input);
  if (!count.rows.length) throw Error("No assets expected or observed here.");
  const record = { ...count, badge, t };
  db.counts = [record, ...(db.counts || [])].slice(0, 10);
  const entry =
    displayZone(n, area) +
    " · " +
    count.matched +
    "/" +
    count.expected +
    " matched · " +
    count.exceptions +
    " exceptions · " +
    badge;
  db.audit.unshift({ t, entry: "Stocktake · " + entry });
  db.audit.length = Math.min(1000, db.audit.length);
  if (count.exceptions) report(db, "stock", t, entry, "");
  return record;
}
export const needsCheck = (a, t) =>
  !!((a.condition && a.condition !== "Good") || (a.service && a.service <= t));
export function inspect(db, ledger, id, { badge, outcome, due, check }, t) {
  const a = db.assets.find((a) => a.id === id),
    p = person(badge);
  if (!a) throw Error("Asset no longer at this site.");
  if (a.owner || zone(a) === "Exit gate")
    throw Error("Return the asset before inspection.");
  if (ledger.some((m) => m.id === id && m.status === "Pending"))
    throw Error("Close the pending transfer first.");
  if (
    !p ||
    (p.site && p.site !== db.facility) ||
    !["Quality checks", "Maintenance"].includes(p.team)
  )
    throw Error("Choose a local quality or maintenance badge.");
  if (
    !["Good", "Inspect", "Damaged"].includes(outcome) ||
    !["Visual check", "Function test", "Repair and retest"].includes(check)
  )
    throw Error("Choose a check and its result.");
  if (outcome === "Good" && a.stress)
    throw Error(
      "Repeat the flex test in Warehouse before releasing this asset.",
    );
  if (!Number.isSafeInteger(due) || due <= t || due >= 1e13)
    throw Error("Choose a future inspection date.");
  a.inspections = [
    { badge, outcome, due, check, t },
    ...(a.inspections || []),
  ].slice(0, 20);
  a.condition = outcome;
  a.service = due;
  db.audit.unshift({ t, entry: [id, check, outcome, badge].join(" · ") });
  db.audit.length = Math.min(1000, db.audit.length);
  reminders(db, t);
  return a;
}
export function schedule(db, ledger, a, when, t) {
  if (ledger.some((m) => m.id === a.id && m.status === "Pending"))
    throw Error("Finish the pending transfer before rescheduling.");
  if (a.service && a.service <= t && a.service !== when)
    throw Error("Record the overdue inspection in Inventory first.");
  if (!Number.isSafeInteger(when) || when <= 0 || when >= 1e13)
    throw Error("Choose a valid inspection date.");
  a.service = when;
  reminders(db, t);
}
