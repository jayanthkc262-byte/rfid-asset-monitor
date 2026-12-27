export const defaults = { temp: 30, rh: 70, duration: 10, missing: 120 };
export const period = 86400000;
export const readers = ["Receiving", "Assembly", "Dispatch"];
export const fmtID = (i) => "AST-" + String(i).padStart(4, "0");
const known = [
  ["Digital multimeter", "Measurement", "gauge"],
  ["ThinkPad laptop", "Computing", "laptop"],
  ["Torque wrench", "Tools", "wrench"],
  ["USB oscilloscope", "Measurement", "activity"],
  ["Thermal camera", "Imaging", "camera"],
  ["Network switch", "Computing", "network"],
  ["Soldering station", "Tools", "zap"],
  ["Bench power supply", "Electrical", "battery-charging"],
  ["Sensor kit", "Electronics", "cpu"],
  ["Barcode scanner", "Electronics", "scan-barcode"],
  ["Inspection tablet", "Computing", "tablet"],
  ["Test fixture", "Tools", "box"],
];
export function createStore(now = Date.now(), seed = true) {
  const db = {
    assets: [],
    events: [],
    readings: [],
    alerts: [],
    audit: [],
    limits: { ...defaults },
    started: now,
    seq: 0,
    scenario: "normal",
    last: 0,
    miss: null,
  };
  if (!seed) return db;
  db.assets = Array.from({ length: 48 }, (_, i) => {
    const [name, category, icon] = known[i % 12];
    return {
      name: name + " " + String(1 + Math.floor(i / 12)).padStart(2, "0"),
      category,
      icon,
      id: fmtID(1001 + i),
      state: i % 6 === 2 ? "Checked out" : "Available",
    };
  });
  for (let i = 720; i >= 1; i--) {
    const t = now - i * 120000,
      [c, rh] = wave(t);
    db.readings.push({ t, c, rh, valid: true });
  }
  for (let i = 185; i >= 0; i--) {
    const a = db.assets[(i * 7 + 1) % 48];
    observe(
      db,
      a.id,
      now - (i * i * 2400 + i * 10400 + 12000),
      i % 8 === 3 ? "Check-out" : i % 8 === 4 ? "Check-in" : "Scan",
      readers[i % 3],
      true,
    );
  }
  const last = db.readings.at(-1);
  db.last = now;
  db.lastScan = db.events[0].t;
  for (const [key, age] of [
    ["rh", 94],
    ["temp", 38],
  ]) {
    let row = db.readings[720 - age / 2];
    let before = db.readings[719 - age / 2];
    const field = key === "temp" ? "c" : "rh";
    row[field] = before[field] = key === "temp" ? 31.4 : 73.2;
    addAlert(
      db,
      key,
      row.t,
      key === "temp" ? "31.4 °C exceeded 30 °C" : "73.2% exceeded 70%",
      row.t + 120000,
    );
  }
  sample(db, { t: now, c: last.c, rh: last.rh, valid: true });
  return db;
}
export function wave(t) {
  const x = t / 600000;
  return [
    +(
      24.6 +
      1.53 * Math.sin(x * 0.39) +
      0.84 * Math.sin(x * 1.8) +
      0.58 * Math.cos(x * 3.1) +
      0.37 * Math.sin(x * 7)
    ).toFixed(1),
    +(
      53 +
      4.4 * Math.sin(x * 0.65 + 0.1) +
      2.5 * Math.cos(x * 2.1) +
      1.6 * Math.cos(x * 5)
    ).toFixed(1),
  ];
}
export function observe(
  db,
  id,
  t,
  kind = "Scan",
  reader = readers[0],
  seed = false,
  eventId = "",
) {
  if (eventId && db.events.some((e) => e.eventId === eventId)) return false;
  const last = db.events.find(
    (e) => e.id === id && e.reader === reader && e.kind === kind,
  );
  if (kind === "Scan" && last && Math.abs(t - last.t) < 1500) return false;
  const a = db.assets.find((a) => a.id === id);
  if (!a && kind !== "Scan") return false;
  if (a && kind !== "Scan" && !seed)
    a.state = kind === "Check-in" ? "Available" : "Checked out";
  db.events.unshift({
    t,
    id,
    kind,
    reader,
    eventId: eventId || "scan-" + t + "-" + ++db.seq,
  });
  db.events.length = Math.min(3000, db.events.length);
  if (kind === "Scan") {
    db.lastScan = t;
    db.miss = null;
    resolve(db, "missing", t);
  }
  return true;
}
export const titles = {
  temp: "High temperature",
  rh: "High humidity",
  invalid: "Invalid sensor data",
  offline: "Reader offline",
  missing: "Expected scan missed",
  deviation: "Unusual temperature",
};
export function addAlert(db, key, t, reason, end = 0) {
  let old = db.alerts.find((a) => a.key === key && !a.end);
  if (old) return null;
  let a = { key, t, reason, end, id: ++db.seq, ack: 0 };
  db.alerts.unshift(a);
  db.alerts.length = Math.min(db.alerts.length, 300);
  return a;
}
export function resolve(db, key, t) {
  for (const a of db.alerts) if (a.key === key && !a.end) a.end = t;
}
export function robust(values, value) {
  if (values.length < 12 || !Number.isFinite(value)) return null;
  const median = (v) => {
    let s = v.slice().sort((a, b) => a - b),
      i = Math.floor(s.length / 2);
    return (s[i] + s[s.length - 1 - i]) / 2;
  };
  const base = median(values),
    mad = median(values.map((x) => Math.abs(x - base)));
  return { base, score: (value - base) / Math.max(0.5, 1.4826 * mad) };
}
export function sample(db, { t, c, rh, valid }) {
  if (!Number.isFinite(t) || t < db.last) return false;
  valid =
    !!valid &&
    Number.isFinite(c) &&
    c >= -40 &&
    c <= 80 &&
    Number.isFinite(rh) &&
    rh >= 0 &&
    rh <= 100;
  let score = valid
    ? robust(
        db.readings
          .slice(-30)
          .filter((x) => x.valid)
          .map((x) => x.c),
        c,
      )
    : null;
  db.readings.push({
    t,
    c: valid ? c : null,
    rh: valid ? rh : null,
    valid,
    score,
  });
  if (db.readings.length > 4000) {
    const older = db.readings.splice(0, 2000);
    db.readings = older
      .filter((v, j) => v.t >= t - period && j % 2 === 0)
      .concat(db.readings);
  }
  db.last = t;
  resolve(db, "offline", t);
  if (!valid)
    addAlert(
      db,
      "invalid",
      t,
      "The sensor did not return a valid temperature and humidity pair.",
    );
  else resolve(db, "invalid", t);
  db.since ??= {};
  for (const [key, val, unit] of [
    ["temp", c, "°C"],
    ["rh", rh, "%"],
  ]) {
    if (valid && val > db.limits[key]) {
      db.since[key] ??= t;
      if (t - db.since[key] >= db.limits.duration * 1000)
        addAlert(
          db,
          key,
          t,
          val +
            " " +
            unit +
            " above " +
            db.limits[key] +
            " " +
            unit +
            " for " +
            Math.round((t - db.since[key]) / 1000) +
            " s",
        );
    } else {
      delete db.since[key];
      resolve(db, key, t);
    }
  }
  if (score && Math.abs(score.score) > 4 && c <= db.limits.temp)
    addAlert(
      db,
      "deviation",
      t,
      "Temperature moved " +
        (c - score.base).toFixed(1) +
        " °C from the recent median.",
    );
  else resolve(db, "deviation", t);
  return true;
}
export function stale(db, t) {
  return !db.last || t - db.last >= 20000;
}
export function tick(db, t) {
  if (stale(db, t)) {
    if (db.last) {
      addAlert(
        db,
        "offline",
        t,
        "No reading received for at least 20 seconds.",
      );
      db.since = {};
    }
  }
  if (db.miss && t >= db.miss)
    addAlert(
      db,
      "missing",
      t,
      "A scheduled scan was not received by the deadline.",
    );
}
export function demoStep(db, t) {
  let s = db.scenario;
  if (!["offline", "paused"].includes(s)) {
    const [rawC, rawRH] = wave(t);
    const c = +(rawC + (db.tempOffset || 0)).toFixed(1),
      rh = +(rawRH + (db.humidityOffset || 0)).toFixed(1);
    sample(db, {
      t,
      c:
        s === "hot"
          ? db.tempOffset
            ? 11.8
            : 35.8
          : s === "critical"
            ? db.tempOffset
              ? 15.4
              : 42.1
            : c,
      rh: s === "wet" || s === "critical" ? 84.2 : rh,
      valid: s !== "invalid",
    });
    if (!db.miss && t - db.lastScan >= 22000)
      observe(
        db,
        db.assets[(db.seq * 11) % db.assets.length].id,
        t,
        "Scan",
        (db.readerNames || readers)[db.seq % 3],
      );
  }
  if (s !== "paused") tick(db, t);
}
export function csv(rows) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          let s = String(v ?? "");
          if (typeof v === "string" && /^[\s]*[=+@-]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}

// Unsupervised k-nearest-neighbor novelty detector. The current pair is held out.
export function novelty(rows) {
  const last = rows.at(-1);
  if (!last?.valid) return null;
  const train = rows
    .slice(0, -1)
    .filter((v) => v.valid)
    .slice(-60);
  if (train.length < 20) return null;
  const distance = (a, b) => Math.hypot(a.c - b.c, (a.rh - b.rh) / 5);
  const score = (q, skip = -1) =>
    train
      .filter((_, i) => i !== skip)
      .map((v) => distance(q, v))
      .sort((a, b) => a - b)
      .slice(0, 5)
      .reduce((a, b) => a + b, 0) / 5;
  const ref = train.map((v, i) => score(v, i)).sort((a, b) => a - b);
  const limit = Math.max(0.5, ref[Math.ceil(0.95 * ref.length) - 1]);
  const nearest = train
    .slice()
    .sort((a, b) => distance(last, a) - distance(last, b))[0];
  const value = score(last);
  return { limit, value, n: train.length, unusual: value > limit, nearest };
}
