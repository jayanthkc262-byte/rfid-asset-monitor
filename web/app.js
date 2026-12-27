import {
  reconcile,
  saveCount,
  needsCheck,
  inspect,
  schedule,
} from "./review.js";
import { changeCustody, configureAsset } from "./custody.js";
import { appPage, mobileBar } from "./mobile.js";
import {
  floorCamera,
  cameraPage,
  closeMonitor,
  mountMonitor,
} from "./cameras.js";
import { stations } from "./monitor.js";
import {
  summary,
  flags,
  eligibility,
  requestMove,
  settle,
  findAll,
  forecast,
  validateSites,
  loadByZone,
} from "./network.js";
import { centers } from "./geometry.js";
import { perspective } from "./render.js";
import {
  facilities,
  createFacility,
  calibrateDemo,
  displayZone,
  demoKey,
} from "./facilities.js";
import { snapshot } from "./snapshot.js";
import {
  prepare,
  zone,
  zones,
  staff,
  staffFor,
  person,
  issue,
  receive,
  transfer,
  flex,
  reminders,
} from "./operations.js";
import { shift } from "./crew.js";
import {
  renderFloor,
  startView,
  crewView,
  crewPaused,
  toggleCrew,
} from "./floor.js";
import { moduleView } from "./board.js";
import {
  createStore,
  novelty,
  observe,
  period,
  defaults,
  addAlert,
  resolve,
  stale,
  tick,
  sample,
  titles,
  csv,
  demoStep,
  readers,
  fmtID,
} from "./engine.js";
import glyphs from "./icons.js";
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
Object.assign(glyphs, {
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
  minus: '<path d="M5 12h14"/>',
  pan: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
  home: '<path d="M3 11l9-8 9 8m-16 0v9h5v-6h4v6h5v-9"/>',
});
const i = (name, n = 18) =>
  `<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyphs[name] || glyphs.box}</svg>`;
const btn = (action, label, icon = "", cls = "", attrs = "") =>
  `<button type="button" data-action="${action}" class="${cls}" ${attrs}>${icon ? i(icon) : ""}${label}</button>`;
const iconBtn = (action, label, icon) =>
  btn(action, "", icon, "icon", `aria-label="${label}" title="${label}"`);
const badge = (label, color = "blue", dot = false) =>
  `<span class="badge ${color}">${dot ? "<b></b>" : ""}${esc(label)}</span>`;
const titleMap = {
  cameras: "Cameras",
  install: "Mobile app",
  warehouse: "Warehouse",
  network: "Network",
  overview: "Reader",
  inventory: "Inventory",
  history: "Scan history",
  environment: "Environment",
  alerts: "Alerts",
  reader: "Reader & sensors",
  reports: "Reports",
  settings: "Settings",
};

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem("rfid-" + key));
  } catch {
    return null;
  }
};
let memoryOnly = false;
function write(key, v) {
  try {
    localStorage.setItem("rfid-" + key, JSON.stringify(v));
  } catch {
    memoryOnly = true;
  }
}
let facility = Number(read("facility")) || 0;
if (!Number.isInteger(facility) || !facilities[facility]) facility = 0;
const labelZone = (z) => displayZone(facility, z);
const facilityInfo = () => facilities[facility];
const initial = read("network");
let ledger = initial?.log || [],
  netStamp = initial?.stamp || null,
  storageWarning = false;
const stores = new Map(initial?.list?.map((item, n) => [n, item]) || []);
function readDemo() {
  const data =
    stores.get(facility) || read(demoKey(facility)) || createFacility(facility);
  return data;
}
function switchFacility(n) {
  if (!isDemo() || !facilities[n] || n === facility) return;
  save();
  facility = n;
  write("facility", n);
  db = readDemo();
  now = Date.now();
  if (!["offline", "paused"].includes(db.scenario)) {
    db.since = {};
    demoStep(db, now);
  }
  rev = 0;
  motion = null;
  view = startView();
  selected = db.assets[1]?.id || db.assets[0].id;
  operator = current().owner || "E-104";
  destination = "Dispatch";
  panel = "move";
  zoneFilter = "";
  save();
  go("warehouse");
}
let mode = "demo",
  db = readDemo(),
  page = "overview",
  range = 6,
  query = "",
  filter = "All",
  offset = 0,
  notify = !!read("notify"),
  toastTimer,
  lock = false,
  token = "",
  replay = [],
  idx = 0,
  now = Date.now(),
  lastError = "",
  connection = "Offline";
const dialog = $("#modal"),
  isDemo = () => mode === "demo",
  isReplay = () => mode === "replay",
  isLive = () => mode === "live",
  openAlerts = () => db.alerts.filter((a) => !a.ack),
  active = () =>
    !stale(db, now) &&
    db.scenario !== "offline" &&
    db.scenario !== "paused" &&
    !lastError;
const time = (t, seconds = true) =>
  t
    ? new Date(t).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: seconds ? "2-digit" : undefined,
      })
    : "—";
const day = (t) =>
  new Date(t).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const elapsed = (s) =>
  s < 60
    ? s + "s"
    : s < 3600
      ? Math.floor(s / 60) + "m"
      : s < 86400
        ? Math.floor(s / 3600) + "h"
        : Math.floor(s / 86400) + "d";
const ago = (t) =>
  t ? elapsed(Math.max(0, Math.floor((now - t) / 1000))) + " ago" : "Never";
const asset = (id) => db.assets.find((a) => a.id === id);
const options = (values, pick) =>
  values
    .map((v) => `<option ${v === pick ? "selected" : ""}>${esc(v)}</option>`)
    .join("");
const select = (id, values, pick, label) =>
  `<select id="${id}" aria-label="${label}">${options(values, pick)}</select>`;
const blank = (msg, icon = "inbox") =>
  `<div class="empty">${i(icon, 30)}${esc(msg)}</div>`;
const audit = (entry) => {
  db.audit.unshift({ t: Date.now(), entry });
  db.audit.length = Math.min(1000, db.audit.length);
};
const lastScan = () => db.events.find((e) => e.kind === "Scan");
const status = () =>
  isReplay()
    ? "Replay"
    : isLive()
      ? !active()
        ? "Offline"
        : "Connected"
      : db.scenario === "paused"
        ? "Paused"
        : active()
          ? "Online"
          : "Offline";
function save() {
  if (isDemo()) {
    ensureFloor();
    stores.set(facility, db);
    if (netStamp) {
      try {
        commitNetwork(sites(), ledger);
      } catch (e) {
        if (!storageWarning) {
          toast(e.message, true);
          storageWarning = true;
        }
        memoryOnly = true;
      }
    } else write(demoKey(facility), db);
  }
  if (isLive()) {
    write("localAssets", db.assets);
    write("localAudit", db.audit);
    write("localLimits", db.limits);
  }
}
function toast(msg, err = false) {
  let el = $("#toast");
  el.innerHTML = i(err ? "triangle-alert" : "circle-check", 20) + esc(msg);
  el.className = "show " + (err ? "warn" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = ""), 4600);
}
function announce(seq) {
  const a = db.alerts.find((x) => x.id > seq && (!x.end || x.assetId));
  if (!a) return;
  let msg = titles[a.key] + " · " + a.reason;
  toast(msg, true);
  if (isDemo()) emailAlert(a);
  if (notify && window.Notification?.permission === "granted") {
    try {
      new Notification(mode.toUpperCase() + " · RFID Asset Monitor", {
        body: msg,
        tag: "rfid-" + a.id,
      });
    } catch {}
  }
}
function go(target) {
  if (isDemo() && target.startsWith("floor-")) {
    const n = facilities.findIndex((f) => "floor-" + f.code === target);
    if (n >= 0 && n !== facility) {
      switchFacility(n);
      return;
    }
    target = "warehouse";
  }
  page = Object.hasOwn(titleMap, target) ? target : "warehouse";
  query = "";
  filter = "All";
  offset = 0;
  document.body.classList.remove("menu");
  $("#veil").hidden = true;
  window.scrollTo(0, 0);
  render();
}
function navigation() {
  const links = [
    "warehouse",
    "network",
    "cameras",
    "overview",
    "inventory",
    "history",
    "environment",
    "reports",
    "reader",
    "alerts",
    "settings",
    "install",
  ];
  return links
    .map(
      (k) =>
        `<a href="#${k}" ${page === k ? 'aria-current="page"' : ""}>${titleMap[k]}</a>`,
    )
    .join("");
}
function top() {
  $("#top").innerHTML = `<div class="bar">
  ${iconBtn("menu", "Toggle navigation", "menu")}
  <a class="brand" href="#warehouse"><img src="logo.svg" width="35" height="35" alt="">RFID Asset Monitor</a>
  <nav aria-label="Main">${navigation()}</nav>
  <div class="row tools">
  ${btn("controls", isDemo() ? "Demo mode" : isReplay() ? "Replay" : "Local gateway", isDemo() ? "flask-conical" : isReplay() ? "history" : "cable", "mode")}
  ${iconBtn("theme", "Toggle color theme", document.documentElement.dataset.theme === "dark" ? "sun" : "moon")}
  <span class="bell">${iconBtn("go:alerts", "Open alerts", "bell")}${openAlerts().length ? "<b>" + openAlerts().length + "</b>" : ""}</span>
  ${iconBtn("go:settings", "Settings", "settings")}
  </div></div>`;
  clock();
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.body.classList.contains("menu"))
    $("#veil").click();
});
function updateTap() {
  const reading = $(".workbench");
  if (!reading) return;
  const e = lastScan();
  const detected = active() && e && now - e.t >= 0 && now - e.t < 1500;
  reading.classList.toggle("detected", !!detected);
  const text = !active()
    ? "Unavailable"
    : detected
      ? "Tag detected"
      : isReplay()
        ? "Replay idle"
        : "Awaiting tag";
  if ($("#tapState").textContent !== text) $("#tapState").textContent = text;
}

function monitorStats() {
  const panel = $("#monitorStats");
  if (!panel) return;
  const selected = $('.monitorTile[aria-pressed="true"]');
  const index =
    isDemo() && selected
      ? stations[Number(selected.dataset.index)].site
      : facility;
  const source =
    isDemo() && index !== facility ? stores.get(index) || sites()[index] : db;
  const scan = source.events.find((e) => e.kind === "Scan"),
    r = source.readings.at(-1);
  const connected = isDemo()
    ? !stale(source, now) && !["offline", "paused"].includes(source.scenario)
    : active();
  const label = isDemo()
    ? "Simulated RFID · " + city(index)
    : isLive()
      ? "Local RFID gateway"
      : "Reader replay";
  const freshness = connected
    ? "Updated " + time(source.last)
    : source.scenario === "paused"
      ? "Paused"
      : "Offline";
  const values = [
    [label, freshness],
    ["Last tag read", scan ? scan.id + " · " + time(scan.t) : "—"],
    [
      "Temperature / humidity",
      connected && r?.valid
        ? r.c.toFixed(1) + " °C / " + r.rh.toFixed(1) + "%"
        : "Unavailable",
    ],
    ["Open alerts", source.alerts.filter((a) => !a.ack).length],
  ];
  const html = values
    .map(
      ([k, v]) => "<div><span>" + esc(k) + "</span><b>" + esc(v) + "</b></div>",
    )
    .join("");
  if (panel.innerHTML !== html) panel.innerHTML = html;
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-cam]")) monitorStats();
});
function clock() {
  if (page === "cameras") monitorStats();
  let el = $(".clock");
  if (el)
    el.innerHTML =
      i("calendar-days", 16) +
      day(Date.now()) +
      "<b></b>" +
      i("clock-3", 16) +
      time(Date.now());
  updateTap();
  document
    .querySelectorAll("[data-age]")
    .forEach((el) => (el.textContent = ago(+el.dataset.age)));
}
function heading() {
  if (page === "cameras")
    return (
      '<div class="headline"><h1>Camera monitor</h1><div class="row"><span class="clock"></span>' +
      btn("go:install", "Mobile app", "tablet", "small") +
      "</div></div>"
    );
  if (page === "install")
    return (
      '<div class="headline"><h1>Mobile app</h1><div class="row">' +
      btn("go:cameras", "Cameras", "camera", "small") +
      btn("go:network", "Network", "network", "small") +
      "</div></div>"
    );
  if (page === "network")
    return isDemo() ? netHead() : "<h1>Warehouse network</h1>";
  let titles = {
    warehouse: "Warehouse operations",
    overview: "Reader station",
    inventory: "Asset inventory",
    history: "Scan history",
    reader: "Reader & sensors",
    reports: "Reports",
    alerts: "Alert center",
    settings: "Settings",
    environment: "Environment",
  };
  let right =
    page === "warehouse"
      ? `<span class="clock"></span>` +
        btn("go:network", "Network", "layers", "small") +
        btn("go:install", "Mobile app", "tablet", "small desktopApp") +
        btn("cloud", "Cloud", "cloud", "small") +
        btn("controls", "Controls", "sliders-horizontal", "small")
      : page === "overview"
        ? `<span class="clock" title="Local browser time"></span>` +
          btn(
            "controls",
            isDemo() ? "Demo controls" : "Data sources",
            "sliders-horizontal",
            "small",
          )
        : ["settings", "reports"].includes(page)
          ? ""
          : page === "reader"
            ? btn("controls", "Data sources", "radio", "primary")
            : page === "alerts"
              ? btn(
                  "ackAll",
                  "Acknowledge all",
                  "check-check",
                  "primary",
                  !openAlerts().length ? "disabled" : "",
                )
              : btn(
                  "export",
                  "Export CSV",
                  "download",
                  "",
                  'aria-label="Export CSV"',
                ) +
                (page === "inventory" && !isReplay()
                  ? btn("register", "Add asset", "plus", "primary")
                  : isDemo() && page === "history"
                    ? btn("simulate", "Simulate scan", "scan-line", "primary")
                    : page === "environment"
                      ? btn("go:settings", "Limits", "settings", "primary")
                      : "");
  return `<div class="headline"><h1>${titles[page]}${isDemo() && page !== "warehouse" ? `<span class="scope"> ${facilityInfo().code} · ${facilityInfo().city}</span>` : ""}</h1><div class="row">${right}</div></div>${memoryOnly ? '<p class="notice">Storage unavailable. Changes will last only for this session.</p>' : ""}${!isDemo() ? sourceNote() : db.scenario !== "normal" ? '<div class="notice">Demo scenario · ' + esc(scenarios[db.scenario]) + btn("normal", "Return to normal", "rotate-ccw", "small") + "</div>" : ""}`;
}
function sourceNote() {
  return isReplay()
    ? `<div class="notice">REPLAY · replay.json · ${day(now)} ${time(now)} · ${idx} / ${replay.length}<div class="row">${btn("step", "Next event", "play", "small")}${btn("controls", "Sources", "sliders-horizontal", "small")}</div></div>`
    : `<div class="notice">${lastError || (active() ? "Local gateway · " + esc(connection) + " · received " + time(db.last) : "Waiting for fresh hardware telemetry. No demo data shown.")} ${btn("controls", "Data sources", "cable", "small")}</div>`;
}
function counts() {
  const total = db.assets.length,
    out = db.assets.filter((a) => a.state === "Checked out").length;
  const available = db.assets.filter((a) => a.state === "Available").length;
  return block(
    "Inventory",
    `<div class="stock"><div class="stockCount"><strong>${total}</strong> registered assets</div>
 <div class="meter"><span style="width:${total ? (available * 100) / total : 0}%"></span></div>
 <div class="stockLabels">${btn("available", "Available <b>" + available + "</b>", "", "text")}${btn("out", "Checked out <b>" + out + "</b>", "", "text")}</div></div>`,
    "go:inventory",
    "Manage",
  );
}
function workbench() {
  const e = lastScan(),
    a = asset(e?.id);
  const scans = db.events.filter(
    (v) => v.kind === "Scan" && now - v.t <= period,
  ).length;
  const name = e ? a?.name || "Unknown tag" : "No tags scanned";
  return `<section class="card workbench ${active() ? "" : "idle"}">
 <div class="benchTop">
 <div class="module">${moduleView(esc(e?.id.slice(0, 15) || "RFID TAG"))}</div>
 <div class="stationCopy">
 <div class="device">${i("radio", 19)}${esc(db.device || "ESP32-R01")}${badge(status(), active() ? "mint" : "gray", true)}</div>
 <div class="tagInfo"><small>Last scanned asset</small>
 ${e ? btn("detail:" + esc(e.id), esc(name), "", "text lastAsset") : `<h2 class="lastAsset">${name}</h2>`}
 <div class="assetMeta">${i("scan-barcode", 18)}${esc(e?.id || "—")}${e ? "<span>·</span>" + esc(isDemo() ? labelZone(e.reader) : e.reader) : ""}</div></div>
 <div class="row">${isDemo() ? btn("simulate", "Simulate scan", "scan-line", "primary", !active() ? "disabled" : "") : ""}${btn("go:reader", "Reader details", "", "subtle")}</div>
 </div></div>
 <div class="readout"><div><small>Card state</small><strong id="tapState"></strong></div>
 <div><small>Last scan</small><strong>${e ? time(e.t) : "—"}</strong></div>
 <div><small>Scans (24h)</small><strong>${scans}</strong></div></div>
 </section>`;
}
function dial(label, icon, unit, value, limit, min, max) {
  const valid = Number.isFinite(value),
    high = valid && value > limit;
  const pct = valid ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  const tick = Array.from(
    { length: 51 },
    (_, j) =>
      `<path d="M90 21v${j % 5 ? 3 : 7}" transform="rotate(${-135 + j * 5.4} 90 90)"/>`,
  ).join("");
  return `<div class="dial ${unit === "%" ? "moisture" : "heat"} ${high ? "above" : ""}">
 <svg viewBox="0 0 180 168" role="img" aria-label="${label} ${valid ? value.toFixed(1) + unit : "unavailable"}"><g transform="rotate(135 90 90)" fill="none" stroke-width="9" stroke-linecap="round">
 <circle cx="90" cy="90" r="78" stroke="var(--track)" stroke-dasharray="75 100" pathLength="100"/>
 ${pct ? `<circle cx="90" cy="90" r="78" stroke="currentColor" stroke-dasharray="${75 * pct} 100" pathLength="100"/>` : ""}</g>
 <g stroke="var(--ticks)" stroke-width="1.2">${tick}</g>
 <text x="90" y="104" text-anchor="middle">${valid ? value.toFixed(1) : "—"}<tspan font-size="16"> ${unit}</tspan></text>
 <g class="ends"><text x="43" y="163" text-anchor="middle">${min}</text><text x="137" y="163" text-anchor="middle">${max}</text></g></svg>
 <div class="dialIcon">${i(icon, 22)}</div><strong>${label}</strong>
 <small>${valid ? (high ? "Above limit" : "Limit") : "No reading"}${valid ? " · " + limit + unit : ""}</small></div>`;
}
function sensors() {
  const r = db.readings.at(-1),
    valid = active() && r?.valid;
  const text = !active()
    ? "Sensor unavailable"
    : !valid
      ? "Invalid sample"
      : r.c > db.limits.temp || r.rh > db.limits.rh
        ? "Limit exceeded"
        : "Within limits";
  return `<section class="card sensors">
 <div class="cardTitle"><h2>Environment</h2>${btn("go:environment", "View trends", "chart-line", "link")}</div>
 <div class="dials">${dial("Temperature", "thermometer", "°C", valid ? r.c : null, db.limits.temp, -10, 60)}${dial("Humidity", "droplet", "%", valid ? r.rh : null, db.limits.rh, 0, 100)}</div>
 <div class="sensorNote">${badge(text, text === "Within limits" ? "teal" : valid ? "orange" : "gray", true)} <small>${isDemo() ? "Simulated DHT" : isReplay() ? "Replay sample" : "Gateway sample"}</small></div></section>`;
}

function chart() {
  const r = db.readings.at(-1),
    ok = active() && r?.valid;
  return `<section class="card chart"><div class="cardTitle"><h2>Environmental trends</h2><div class="switch">${[1, 6, 24].map((h) => btn("range:" + h, h + "H", "", range === h ? "selected" : "")).join("")}</div></div><div class="legend">${[
    ["Temperature", "blue", ok ? r.c.toFixed(1) + "°C" : "—", "thermometer"],
    ["Humidity", "teal", ok ? +r.rh.toFixed(1) + "%" : "—", "droplets"],
  ]
    .map(
      ([k, col, v, ic]) =>
        `<div class="${col}">${i(ic, 19)}${k}<b>${v}</b></div>`,
    )
    .join("")}</div><div id="plot"></div></section>`;
}
function draw() {
  const el = $("#plot");
  if (!el) return;
  let w = el.clientWidth,
    h = el.clientHeight,
    l = 30,
    b = h - 27,
    right = w - 36,
    span = isReplay() ? 30000 : range * 3600000,
    start = isReplay() ? Date.parse(replay[0].t) : now - span;
  let rows = db.readings.filter((a) => a.t >= start && a.t <= start + span);
  if (!rows.some((a) => a.valid)) {
    el.innerHTML = blank("No valid samples in this window", "chart-line");
    return;
  }
  let thin = rows.filter(
    (a, j) =>
      !j ||
      j === rows.length - 1 ||
      Math.floor(((a.t - start) * 80) / span) !==
        Math.floor(((rows[j - 1].t - start) * 80) / span) ||
      a.valid !== rows[j - 1].valid ||
      a.c > db.limits.temp !== rows[j - 1].c > db.limits.temp ||
      a.rh > db.limits.rh !== rows[j - 1].rh > db.limits.rh,
  );
  let cx = (t) => l + ((t - start) / span) * (right - l),
    cy = (p) => b - (b - 12) * p;
  let min = Math.min(
      20,
      ...rows.filter((a) => a.valid).map((a) => Math.floor(a.c / 4) * 4),
    ),
    max = Math.max(
      36,
      ...rows.filter((a) => a.valid).map((a) => Math.ceil(a.c / 4) * 4),
    ),
    bottom = Math.min(
      0,
      ...rows.filter((a) => a.valid).map((a) => Math.floor(a.rh / 20) * 20),
    ),
    high = Math.max(
      80,
      ...rows.filter((a) => a.valid).map((a) => Math.ceil(a.rh / 20) * 20),
    );
  let chartSVG = `<svg width="${w}" height="${h}" aria-label="Temperature on left axis, humidity on right" role="img">`;
  for (let n = 0; n <= 4; n++) {
    let y = cy(n / 4);
    chartSVG += `<path d="M${l} ${y} H${right}" stroke="var(--line)" stroke-dasharray="4 4"/><text x="0" y="${y + 4}">${+(min + ((max - min) * n) / 4).toFixed(1)}°</text><text text-anchor="end" x="${w}" y="${y + 4}">${bottom + ((high - bottom) * n) / 4}%</text>`;
  }
  let ticks = w < 420 ? 3 : 6;
  for (let n = 0; n <= ticks; n++) {
    let t = start + (span * n) / ticks;
    chartSVG += `<text x="${cx(t)}" text-anchor="middle" y="${h - 3}">${isReplay() ? (n * 30) / ticks + "s" : time(t, false)}</text>`;
  }
  for (let [key, color] of [
    ["rh", "#28baa8"],
    [
      "c",
      document.documentElement.dataset.theme === "dark" ? "#ffcf45" : "#b36600",
    ],
  ]) {
    const yy = (a) =>
      key === "c"
        ? cy((a.c - min) / (max - min))
        : cy((a.rh - bottom) / (high - bottom));
    chartSVG += `<defs><linearGradient id="${key}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".13"/><stop offset="1" stop-color="${color}" stop-opacity=".005"/></linearGradient></defs>`;
    let runs = [[]],
      prev;
    for (let a of thin) {
      if (!a.valid || (prev && a.t - prev.t > Math.max(180000, span / 33)))
        runs.push([]);
      if (a.valid) runs.at(-1).push(a);
      prev = a;
    }
    for (let run of runs.filter((g) => g.length)) {
      let d = run
        .map((a, k) => {
          let x = cx(a.t),
            y = yy(a);
          if (!k) return "M" + x + " " + y;
          let mid = (cx(run[k - 1].t) + x) / 2;
          return (
            "C" +
            mid +
            " " +
            yy(run[k - 1]) +
            " " +
            mid +
            " " +
            y +
            " " +
            x +
            " " +
            y
          );
        })
        .join(" ");
      let end = run.at(-1);
      chartSVG += `<path d="${d} L${cx(end.t)} ${b} H${cx(run[0].t)}Z" fill="url(#${key})"/><path d="${d}" stroke="${color}" fill="none" stroke-width="2.4" stroke-linejoin="round"/><circle cx="${cx(end.t)}" cy="${yy(end)}" r="4" stroke="var(--card)" stroke-width="1.6" fill="${color}"/>`;
    }
  }
  el.innerHTML = chartSVG + '</svg><div class="tip" hidden></div>';
  el.onpointermove = (e) => {
    let x = e.clientX - el.getBoundingClientRect().left;
    let best = rows.reduce((a, v) =>
      Math.abs(cx(v.t) - x) < Math.abs(cx(a.t) - x) ? v : a,
    );
    let tip = el.lastElementChild;
    tip.hidden = false;
    tip.style.left = Math.min(w - 157, Math.max(0, x - 70)) + "px";
    tip.textContent =
      time(best.t) +
      " · " +
      (best.valid ? best.c + "°C / " + best.rh + "%" : "Invalid");
  };
  el.onpointerleave = () => (el.lastElementChild.hidden = true);
}
function readerCard() {
  let e = lastScan();
  return `<section class="reader card ${!active() ? "dim" : ""}"><div class="cardTitle"><h2>RFID reader</h2>${badge(status(), active() ? "mint" : "gray", true)}</div><div class="readerImg">${moduleView(esc(e?.id.slice(0, 15) || "RFID TAG"))}</div><div class="readerFooter"><div><strong>${esc(db.device || "ESP32-R01")}</strong><small>Last scan <span data-age="${e?.t || 0}">${ago(e?.t)}</span></small></div>${btn("go:overview", "Station", "radio", "small")}</div></section>`;
}
function eventsTable(events, compact = false) {
  if (!events.length) return blank("No matching scans", "scan-line");
  return `<div class="tableWrap"><table><thead><tr><th>Asset</th><th>Asset ID</th><th>Event</th><th>Station</th><th>Time</th></tr></thead><tbody>${events
    .map((e) => {
      const a = asset(e.id);
      return `<tr data-action="detail:${esc(e.id)}"><td><button class="text"><span class="mini">${i(a?.icon || "tag", 17)}</span>${esc(a?.name || "Unknown tag")}</button></td><td class="mono">${esc(e.id)}</td><td>${badge(e.kind, e.kind === "Check-out" ? "purple" : e.kind === "Check-in" ? "teal" : "blue")}</td><td>${esc(isDemo() ? labelZone(e.reader) : e.reader)}</td><td title="${day(e.t)}">${compact ? "" : "<small>" + day(e.t) + "</small>"}${time(e.t)}</td></tr>`;
    })
    .join("")}</tbody></table></div>`;
}
function alertList(alerts, compact = false) {
  if (!alerts.length) return blank("No alerts here", "circle-check");
  return alerts
    .map(
      (a) =>
        `<div class="alertRow"><span class="mini ${["temp", "invalid", "offline"].includes(a.key) ? "orange" : a.key === "rh" ? "blue" : "purple"}">${i({ temp: "thermometer", rh: "droplets", offline: "wifi-off" }[a.key] || "circle-alert", 20)}</span><div class="grow"><button class="text" data-action="alert:${a.id}">${titles[a.key]}</button><small>${esc(a.reason)}</small>${compact ? "" : "<small>" + day(a.t) + " · " + time(a.t) + " · " + (a.end === a.t ? "Recorded event" : a.end ? "Recovered after " + elapsed(Math.round((a.end - a.t) / 1000)) : "Ongoing for " + elapsed(Math.round((now - a.t) / 1000))) + "</small>"}</div>${compact ? '<small data-age="' + a.t + '">' + ago(a.t) + "</small>" : a.ack ? badge("Acknowledged", "teal") : btn("ack:" + a.id, "Acknowledge", "check", "small")}</div>`,
    )
    .join("");
}
function block(name, body, action = "", cta = "View all") {
  return `<section class="card"><div class="cardTitle"><h2>${name}</h2>${action ? btn(action, cta, "", "link") : ""}</div>${body}</section>`;
}
function overview() {
  return `<div class="stationGrid">${workbench()}${sensors()}
 <div class="card feed"><div class="cardTitle"><h2>Recent scans</h2><div class="row">${iconBtn("export", "Export CSV", "download")}${btn("go:history", "View history", "", "link")}</div></div>
 ${eventsTable(db.events.slice(0, 6), true)}</div>
 <div class="stack">${counts()}${block("Open alerts " + (openAlerts().length ? badge(openAlerts().length, "orange") : ""), alertList(openAlerts().slice(0, 3), true), "go:alerts")}</div></div>
 <div class="footnote"><span>${i("circuit-board")} MFRC522 · ESP32 · DS3231</span>${btn("about", "Project & team", "info", "text")}</div>`;
}

function filtered(kind = page) {
  let q = query.trim().toLowerCase();
  if (kind === "inventory")
    return db.assets.filter(
      (a) =>
        [
          a.name,
          a.id,
          a.category,
          a.model,
          a.serial,
          a.owner,
          person(a.owner)?.name,
          isDemo() ? labelZone(zone(a)) : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(q) &&
        (filter === "All" ||
          a.state === filter ||
          (filter === "Overdue" && a.owner && a.due <= now) ||
          (filter === "Hold" && held(a)) ||
          (filter === "Ready" && !a.owner && !held(a))),
    );
  if (kind === "alerts")
    return db.alerts.filter(
      (a) =>
        (titles[a.key] + " " + a.reason).toLowerCase().includes(q) &&
        (filter === "All" || (filter === "Open" ? !a.ack : a.ack)),
    );
  return db.events.filter(
    (e) =>
      (e.reader + " " + e.id + " " + (asset(e.id)?.name || "Unknown tag"))
        .toLowerCase()
        .includes(q) &&
      (filter === "All" || filter === e.kind),
  );
}
function list() {
  const managing = page === "inventory" && isDemo();
  return (
    (managing ? assetHeader() : "") +
    `<section class="card"><div class="filters"><label>${i("search")}<input id="search" value="${esc(query)}" placeholder="Search ${page === "history" ? "assets or stations" : page}" aria-label="Search"></label>${select("filter", ["All", ...{ inventory: managing ? ["Available", "Ready", "Checked out", "Overdue", "Hold"] : ["Available", "Checked out"], history: ["Scan", "Check-in", "Check-out"], alerts: ["Open", "Acknowledged"] }[page]], filter, "Filter")}</div><div id="results">${results()}</div></section>`
  );
}
function results() {
  let all = filtered();
  if (offset >= all.length) offset = 0;
  let rows = all.slice(offset, offset + 10);
  let body =
    page === "alerts"
      ? alertList(rows)
      : page === "history"
        ? eventsTable(rows)
        : !rows.length
          ? blank("No matching assets", "boxes")
          : isDemo()
            ? assetRows(rows)
            : `<div class="tableWrap"><table><thead><tr><th>Asset</th><th>Asset ID</th><th>Category</th><th>Status</th><th>Last scan</th><th></th></tr></thead><tbody>${rows.map((a) => `<tr data-action="detail:${esc(a.id)}"><td><button class="text"><span class="mini">${i(a.icon)}</span>${esc(a.name)}</button></td><td class="mono">${esc(a.id)}</td><td>${esc(a.category)}</td><td>${badge(a.state, a.state === "Available" ? "teal" : "purple")}</td><td>${ago(db.events.find((e) => e.kind === "Scan" && e.id === a.id)?.t)}</td><td>${i("chevron-right", 16)}</td></tr>`).join("")}</tbody></table></div>`;
  return (
    body +
    `<footer>${all.length ? offset + 1 : 0}–${offset + rows.length} of ${all.length} <div class="row">${btn("prev", "Previous", "", "small", offset ? "" : "disabled")}${btn("next", "Next", "", "small", offset + 10 >= all.length ? "disabled" : "")}</div></footer>`
  );
}
function pair(a, b) {
  return (
    '<div class="pair"><span>' +
    a +
    "</span><strong>" +
    esc(b) +
    "</strong></div>"
  );
}
function infoBox(head, body) {
  return block(head, '<div class="inside">' + body + "</div>");
}
function insights() {
  const n = active() && novelty(db.readings),
    v = db.readings.at(-1);
  const source = isDemo()
    ? "synthetic demo"
    : isReplay()
      ? "synthetic replay"
      : "private gateway";
  if (!n)
    return infoBox(
      "Anomaly analysis",
      "<p>Waiting for a fresh reading and at least 20 valid prior pairs in this " +
        source +
        " session. Missing readings are excluded.</p>",
    );
  return infoBox(
    "Anomaly analysis",
    `<div class="insights"><div>${badge(n.unusual ? "Unusual pair" : "Typical pair", n.unusual ? "orange" : "teal")}<p>${v.c} °C and ${v.rh}% humidity at ${time(v.t)}. The closest previous reading was ${n.nearest.c} °C and ${n.nearest.rh}% at ${time(n.nearest.t)}. ${n.unusual ? "Check airflow, sensor placement and calibration." : "This pair is close to recent conditions. Check absolute limits separately."}</p></div>
 <div>${pair("5-neighbor distance", n.value.toFixed(3))}${pair("Learned cutoff", n.limit.toFixed(3))}${pair("Reference samples", n.n)}</div></div><small>Experimental unsupervised model · ${source}. The cutoff uses the 95th percentile of previous leave-one-out distances, with a minimum of 0.5. A statistical outlier is a review cue only.</small>`,
  );
}
function environment() {
  let v = db.readings.at(-1),
    s = v?.score,
    valid = active() && v?.valid;
  let window = db.readings.filter(
    (r) => r.valid && now - r.t <= range * 3600000,
  );
  return (
    '<div class="split">' +
    chart() +
    infoBox(
      "Signal analysis",
      `<div class="callout">${i("sparkles")} <b>Adaptive baseline</b></div><p>${!valid ? "No fresh valid sample." : !s ? "Collecting a minimum of 12 prior samples." : `Temperature is ${Math.abs(v.c - s.base).toFixed(1)} °C ${v.c >= s.base ? "above" : "below"} the recent median of ${s.base.toFixed(1)} °C. ${Math.abs(s.score) > 4 ? "Unusual deviation. Check the sensor and surrounding conditions." : "Within the recent variation limit."}`}</p>${pair("Deviation score", valid && s ? s.score.toFixed(2) : "—")}${pair("Valid readings", window.length)}<small>Median and median absolute deviation over up to 30 previous samples. This statistical rule cannot diagnose damage.</small>`,
    ) +
    infoBox(
      "Monitoring limits",
      pair("Temperature", db.limits.temp + " °C") +
        pair("Humidity", db.limits.rh + "%") +
        pair("Duration above limit", db.limits.duration + " seconds") +
        btn("go:settings", "Edit limits", "settings", "small"),
    ) +
    block(
      "Environmental alerts",
      alertList(
        db.alerts
          .filter((a) => ["temp", "rh", "invalid", "deviation"].includes(a.key))
          .slice(0, 4),
        true,
      ),
      "go:alerts",
    ) +
    "</div>" +
    insights()
  );
}
function reader() {
  let e = lastScan(),
    r = db.readings.at(-1);
  return (
    '<div class="split reverse">' +
    readerCard() +
    infoBox(
      "Reader diagnostics",
      pair(
        "Source",
        isDemo()
          ? "Synthetic generator"
          : isReplay()
            ? "Synthetic fixture"
            : "USB serial gateway",
      ) +
        pair(
          "Latest receipt",
          db.last ? day(db.last) + " · " + time(db.last) : "None",
        ) +
        pair(
          "Freshness",
          isReplay()
            ? "Recorded fixture"
            : active()
              ? "Fresh"
              : db.scenario === "paused"
                ? "Paused"
                : "Stale or unavailable",
        ) +
        pair(
          "Clock",
          db.clock ||
            (isLive()
              ? "Awaiting packet"
              : isReplay()
                ? "Sample time"
                : "Browser clock"),
        ) +
        pair("Last scan", e ? e.id + " · " + time(e.t) : "No scans") +
        pair(
          "Tag observation",
          active() && e && now - e.t < 1500 ? "Recent scan" : "Unknown",
        ) +
        pair(
          "Ambient sensor",
          !active()
            ? "Unavailable"
            : r?.valid
              ? r.c + " °C / " + r.rh + "%"
              : "Invalid or absent",
        ),
    ) +
    "</div>" +
    infoBox(
      "How the reader works",
      '<div class="flow">' +
        [
          ["scan-line", "MFRC522", "Tag observation"],
          ["cpu", "ESP32", "RTC & sensor sample"],
          ["cable", "USB gateway", "Protected ingestion"],
          ["database", "SQLite", "Private event log"],
          ["monitor", "Dashboard", "Trends & alerts"],
        ]
          .map(
            ([ic, t, x]) =>
              "<div>" +
              i(ic, 24) +
              "<b>" +
              t +
              "</b><small>" +
              x +
              "</small></div>",
          )
          .join("") +
        "</div><p>The diagram shows the hardware path. Demo and replay run in your browser. The reader illustration is a concept render. A scan confirms an observation, never continuous presence, location or identity.</p>",
    )
  );
}
function reports() {
  return (
    '<div class="reportGrid">' +
    Object.entries({
      inventory: "Inventory",
      history: "Scan history",
      environment: "Environment",
      alerts: "Alert history",
      audit: "Change log",
      ...(isDemo()
        ? {
            moves: "Warehouse decisions",
            custody: "Assignment history",
            checks: "Inspection records",
            counts: "Zone stocktakes",
          }
        : {}),
    })
      .map(([key, k]) =>
        infoBox(
          k,
          `<div class="row">${i("file-spreadsheet", 26)} ${getRows(key).length - 1} ${getRows(key).length === 2 ? "record" : "records"}</div><br>${btn("export:" + key, "Download CSV", "download", "small")}`,
        ),
      )
      .join("") +
    "</div>" +
    infoBox(
      "Recent changes",
      db.audit
        .slice(0, 15)
        .map((a) => pair(esc(a.entry), day(a.t) + " · " + time(a.t)))
        .join("") ||
        blank(
          "Inventory and settings changes will appear here.",
          "clipboard-list",
        ),
    )
  );
}
const field = (name, label, v, attrs = "") =>
  `<label>${label}<input name="${name}" value="${esc(v)}" required ${attrs}></label>`;
function settings() {
  return `<div class="actions">${btn("go:install", "Mobile app", "tablet")}${btn("go:cameras", "Cameras", "camera")}</div><div class="split equal">${infoBox("Environmental limits", `<form id="limits">${field("temp", "Temperature limit (°C)", db.limits.temp, 'type="number" min="-40" max="80" step="0.1"')}${field("rh", "Humidity limit (%)", db.limits.rh, 'type="number" min="0" max="100" step="0.1"')}${field("duration", "Continuous time above limit (seconds)", db.limits.duration, 'type="number" min="0" max="3600"')}<small>Example limits only. Changes apply to future readings and restart the duration timer.</small><button class="primary">Save limits</button></form>`)}
 <div class="stack">${infoBox("Notifications", "<p>In-app alerts are always active. Desktop notifications require permission and an open tab.</p>" + (isDemo() ? btn("cloud", "Cloud & email", "cloud") + " " : "") + btn("notify", notify ? "Disable desktop alerts" : "Enable desktop alerts", "bell"))}
 ${infoBox("Data and appearance", '<p>Demo changes are saved in this browser. Replay is temporary. Hardware requires the private local gateway.</p><div class="actions">' + btn("controls", "Data source", "radio") + btn("theme", "Toggle theme", "moon") + btn("reset", "Reset demo", "rotate-ccw") + "</div>")}</div></div>`;
}
let zoneFilter = "",
  selected = facility ? db.assets[1]?.id : "AST-1002",
  destination = "Dispatch",
  operator = "E-104",
  motion = null,
  view = startView(),
  panel = "move";
function current() {
  return asset(selected) || db.assets[0];
}
function ensureFloor() {
  if (isDemo()) prepare(db, Date.now());
}
function fmtDate(t) {
  return new Date(t - 60000 * new Date(t).getTimezoneOffset())
    .toISOString()
    .slice(0, 10);
}
function staffList(b) {
  return (
    staffFor(db.facility)
      .map(
        (s) =>
          `<option value="${s.id}" ${s.id === b ? "selected" : ""}>${s.name} · ${s.id}</option>`,
      )
      .join("") +
    `<option value="Guest" ${b === "Guest" ? "selected" : ""}>Unknown badge</option>`
  );
}
function floorView() {
  if (!isDemo())
    return infoBox(
      "Warehouse simulator",
      "<p>Transfers and employee badges are available in the isolated demo. Hardware and replay data remain separate.</p>" +
        btn("demo", "Open demo", "flask-conical", "primary"),
    );
  ensureFloor();
  const a = current(),
    here = zone(a),
    out = a.state === "Checked out",
    holder = person(a.owner);
  if (here === destination)
    destination = here === "Dispatch" ? "Exit gate" : "Dispatch";
  const issueBtn = btn(
    "custody",
    out ? "Return asset" : held(a) ? "Review hold" : "Assign asset",
    out ? "log-in" : "user-round",
  );
  const flexInfo = a.flex || { pressure: 22, bend: 8 };
  const recent = db.floor.moves,
    blocked = recent.filter((m) => !m.ok).length;
  const right =
    panel === "move"
      ? `
 <div class="where"><div>Current zone<strong>${labelZone(here)}</strong></div><div>Assigned to<strong>${holder?.name || "Unassigned"}</strong></div></div>
 <div class="floorAssign">${btn("chooseWorker", view.selectWorkers ? "Cancel selection" : "Select worker in 3D", "user-round", "link")}${a.owner ? btn("hand:" + a.id, "Reassign", "", "link") + btn("renew:" + a.id, "Extend", "", "link") : ""}</div>
 <label>Employee badge<select id="badgePick">${staffList(operator)}</select></label>
 <label>Destination<select id="destination">${zones
   .filter((z) => z !== here)
   .map(
     (z) =>
       `<option value="${z}" ${z === destination ? "selected" : ""}>${labelZone(z)}</option>`,
   )
   .join("")}</select></label>
 <small class="hint">${i("info", 16)}${here === "Exit gate" ? "Check in the asset to bring it back." : destination === "Exit gate" ? "Exits require a matching, authorized badge and a valid assignment." : "Select a destination on the floor or use the list above."}</small>
 <div class="moveActions">${issueBtn}${btn("transfer", destination === "Exit gate" ? "Check exit" : "Move asset", "scan-line", "primary", !active() || here === "Exit gate" ? "disabled" : "")}</div>`
      : `
 <form id="flexTest">${[
   ["pressure", "Pressure", "%", 100, flexInfo.pressure],
   ["bend", "Bend angle", "°", 90, flexInfo.bend],
 ]
   .map(
     ([k, n, u, max, v]) =>
       `<label>${n}<output>${v}${u}</output><input type="range" name="${k}" data-unit="${u}" min="0" max="${max}" value="${v}"><small>Alert at ${db.floor[k]}${u}</small></label>`,
   )
   .join("")}
 <small>${a.stress ? "Inspection hold. Apply a normal reading to clear it." : "Simulated flex inputs only. Pressure is a relative load."}</small>
 <div class="moveActions">${a.stress ? btn("normalLoad", "Normal preset") : btn("load", "Overload preset")}<button class="primary">Apply reading</button></div></form>`;
  return `<label class="sitePicker">${facilities.length} locations<select id="floorSelect" aria-label="Choose city and industry">${facilities.map((f, j) => `<option value="${j}" ${facility === j ? "selected" : ""}>${f.city} · ${f.title}</option>`).join("")}</select></label><div class="facilities" aria-label="Choose a demonstration warehouse">${facilities.map((f, n) => `<button class="facility" data-action="site:${n}" aria-pressed="${n === facility}"><span>${f.city}</span><strong>${f.title}</strong></button>`).join("")}</div>
<div class="floorGrid">
 <section class="card scene"><div class="cardTitle"><h2>${i("layers", 19)} ${facilityInfo().city} <span class="simTag">3D demo</span></h2><div class="row">
${btn("pose", "Views", "camera", "small")}${iconBtn("enlarge", "Expand or restore view", "expand")}</div></div>
<div class="crewTools"><span>${i("user-round", 16)} ${shift(facility, 0).length} simulated workers</span><div>${btn("dockCam", "Device camera", "camera", "small")}${btn("crewPause", crewPaused() ? "Resume crew" : "Pause crew", "", "small")}${btn("crewFocus", "Crew close-up", "", "small")}${btn("crewWide", "Full floor", "", "small")}</div></div>
<div id="floor">
<canvas tabindex="0" aria-label="3D warehouse. Drag or use arrow keys to orbit, plus or minus to zoom. Home resets."></canvas>
<svg class="trace" aria-hidden="true"><defs><radialGradient id="pool"><stop stop-color="#fff6b7" stop-opacity=".4"/><stop offset="100%" stop-color="#fff1ae" stop-opacity="0"/></radialGradient></defs><g class="ambient"></g><polyline class="pathGlow"/><polyline class="pathLine"/></svg>
<div class="beacon"></div><div class="tagPins"></div><div class="workerPins"></div>
<div class="overlays">${iconBtn("heat", "Zone occupancy", "layers")}${iconBtn("tags", "Show individual tags", "tags")}${iconBtn("night", "Night lighting", "moon")}</div>
${zones.map((z, j) => `<button data-action="zone:${j}" class="place ${z === here ? "here" : z === destination ? "there" : ""}" aria-label="${labelZone(z)}, ${db.assets.filter((v) => zone(v) === z).length} assets">${labelZone(z)}<b>${db.assets.filter((v) => zone(v) === z).length}</b></button>`).join("")}
<div class="cameraDock">${iconBtn("plus", "Zoom in", "plus")}${iconBtn("minus", "Zoom out", "minus")}${iconBtn("pan", "Pan mode", "pan")}${iconBtn("turn", "Rotate 45 degrees", "rotate-ccw")}${iconBtn("markers", "Toggle zone labels", "tags")}${iconBtn("home", "Reset camera", "home")}</div>
<div class="dragHint">Drag to orbit</div>
</div>
<div class="floorKey"><span>Asset location</span><span>Destination</span><span>Planned route</span>${btn("stock", "Zone stock", "boxes", "link")}${btn("roster", "Employees", "user-round", "link")}</div>
</section>
<section class="card task"><div class="tabset">${btn("tab:move", "Transfer", "arrow-right-left", panel === "move" ? "picked" : "")}${btn("tab:flex", "Flex sensor", "activity", panel === "flex" ? "picked" : "")}</div>
 <div class="setupLine">${btn("edit:" + a.id, "Configure", "settings", "small")}${btn("register", "Add asset", "plus", "small")}${btn("detail:" + a.id, "Details", "", "small")}</div>
 <label>Tracked asset<select id="pick">${db.assets.map((v) => `<option value="${esc(v.id)}" ${a === v ? "selected" : ""}>${esc(v.name)} · ${esc(v.id)}</option>`).join("")}</select></label>
 ${right}</section></div>
 <div class="example"><strong>${i("play", 16)} Try a scenario</strong><span>${facilityInfo().prompt}</span>${btn("example", "Load example", "", "link")}</div>
 <section class="card"><div class="cardTitle"><h2>Movement log</h2><div class="row">${btn("gateDemo", "Test denied exit", "shield-check", "small")}${iconBtn("export:moves", "Export movements", "download")}</div></div>
 ${moveTable(recent.slice(0, 6))}<footer>${recent.length} recent decisions · ${blocked} denied ${btn("movement", "Full report", "", "link")}</footer></section>
 <div class="footnote"><span>${i("info", 16)} Simulation only · Employee badges and asset locations are fictional.</span>${btn("about", "Project & team", "info", "text")}</div>`;
}
function moveTable(rows) {
  return `<div class="tableWrap"><table class="moves"><thead><tr><th>Time</th><th>Asset</th><th>Route</th><th>Employee</th><th>Decision</th><th>Review</th></tr></thead><tbody>${rows.map((m) => `<tr data-action="movement:${db.floor.moves.indexOf(m)}"><td class="mono">${time(m.t)}</td><td><button class="text">${esc(asset(m.id)?.name || m.id)}</button></td><td>${labelZone(m.from)} <span class="sep">/</span> ${labelZone(m.to)}</td><td>${person(m.badge)?.name || esc(m.badge)}</td><td>${badge(m.ok ? "Allowed" : "Denied", m.ok ? "teal" : "orange", true)}</td><td>${m.score === null ? "Sample" : !m.ok ? "Access policy" : m.score < 0.05 ? "Unusual route" : "Typical route"}</td></tr>`).join("")}</tbody></table></div>`;
}
function scene() {
  const host = $("#floor");
  if (host && isDemo()) {
    const pickWorker = $('[data-action="chooseWorker"]');
    if (pickWorker)
      pickWorker.innerHTML =
        i("user-round", 16) +
        (view.selectWorkers ? "Cancel selection" : "Select worker in 3D");
    if (motion) {
      const pending = motion;
      setTimeout(
        () => {
          if (motion === pending) {
            motion = null;
            scene();
          }
        },
        Math.max(0, 1950 + pending.start - performance.now()),
      );
    }
    if ($("[data-action=crewPause]"))
      $("[data-action=crewPause]").textContent = crewPaused()
        ? "Resume crew"
        : "Pause crew";
    host.querySelector("canvas").classList.toggle("panning", !!view.pan);
    host.querySelector(".dragHint").textContent = view.pan
      ? "Drag to pan"
      : "Drag to orbit";
    for (const [control, state] of [
      ["pan", !!view.pan],
      ["markers", view.labels],
    ])
      host
        .querySelector('[data-action="' + control + '"]')
        .setAttribute("aria-pressed", state);
    renderFloor(
      host,
      view,
      zone(current()),
      destination,
      motion,
      facility,
      loadByZone(db),
      db.assets,
      current().id,
    );
    if (view.selectWorkers)
      host.querySelector(".dragHint").textContent = "Select a numbered worker";
    else if (view.tags)
      host.querySelector(".dragHint").textContent =
        "Select a tag · Illustrative positions";
    else if (view.heat)
      host.querySelector(".dragHint").textContent =
        "Zone occupancy · Sample capacity";
  }
}
function assetBlock(a) {
  return `<div class="handoverAsset"><span class="mini">${i(a.icon || "box")}</span><div><strong>${esc(a.name)}</strong><small>${esc(a.id)} · ${city(facility)} · ${labelZone(zone(a))}</small></div></div>`;
}
function conditionSelect(value) {
  return (
    '<label>Condition<select name="condition">' +
    ["Good", "Inspect", "Damaged"]
      .map(
        (k) =>
          `<option value="${k}" ${value === k ? "selected" : ""}>${k === "Inspect" ? "Needs inspection" : k}</option>`,
      )
      .join("") +
    "</select></label>"
  );
}
function showHold(a) {
  const reasons = [];
  if (a.stress)
    reasons.push(
      "The flex reading needs review. Inspect the asset and repeat the flex test on its warehouse floor.",
    );
  if (a.service && a.service <= now)
    reasons.push(
      "Inspection is due. Record the inspection and its next due date before assigning this item.",
    );
  if (a.condition && a.condition !== "Good")
    reasons.push(
      "The condition requires inspection. Record a passing inspection to release this item.",
    );
  if (ledger.some((m) => m.id === a.id && m.status === "Pending"))
    reasons.push(
      "A warehouse transfer is pending. Complete or cancel it in Network → Transfers.",
    );
  if (zone(a) === "Exit gate")
    reasons.push(
      "Return the item at Receiving before changing its assignment.",
    );
  pop(
    "Assignment on hold",
    assetBlock(a) +
      reasons.map((s) => "<p>" + s + "</p>").join("") +
      '<div class="actions">' +
      btn("visit:" + a.id, "Open in warehouse", "", "small") +
      (a.owner
        ? btn("bring:" + a.id, "Return", "", "small primary")
        : (needsCheck(a, now) || a.stress) &&
            !ledger.some((m) => m.status === "Pending" && m.id === a.id)
          ? btn("inspect:" + a.id, "Record inspection", "", "small primary")
          : btn("go:network", "Open network", "", "small primary")) +
      "</div>",
  );
}
function assignment(a, preferred = "", renew = false) {
  if (held(a) || zone(a) === "Exit gate") return showHold(a);
  const action = renew ? "Renew" : a.owner ? "Reassign" : "Assign";
  const candidates = staffFor(db.facility).filter((s) =>
    renew ? s.id === a.owner : s.id !== a.owner,
  );
  const selectedId =
    candidates.find((s) => s.id === preferred)?.id ||
    candidates.find((s) => s.id === operator)?.id ||
    candidates[0].id;
  const due = Math.max(Date.now(), renew ? a.due : 0) + 7 * period;
  const options = candidates
    .map(
      (s) =>
        `<option value="${s.id}" ${selectedId === s.id ? "selected" : ""}>${s.name} · ${s.id} · ${s.team}</option>`,
    )
    .join("");
  pop(
    renew ? "Extend return date" : action + " asset",
    `<form id="issue" data-id="${esc(a.id)}" data-mode="${action}">${assetBlock(a)}
 ${a.owner ? pair("Current holder", person(a.owner).name + " · " + a.owner) + pair("Return by", day(a.due)) : ""}
 <label>${a.owner && !renew ? "New employee" : "Employee"}<select name="employee" id="recipient" required>${options}</select></label>
 <small id="badgeRights"></small>
 <label>Return by<input required name="due" type="date" min="${fmtDate(Date.now())}" value="${fmtDate(due)}"></label>
 <small>${renew ? "Extend the current loan without moving the item." : a.owner ? "Confirm the handover after the current holder releases the asset. Its floor zone will stay the same." : "Choose a local worker or a shared employee. The assignment and due date are saved in this demo."}</small>
 <p role="alert" hidden></p><button class="primary">${renew ? "Confirm extension" : a.owner ? "Confirm handover" : "Confirm assignment"}</button></form>`,
  );
  const updateRights = () => {
    const p = person($("#recipient").value);
    $("#badgeRights").textContent =
      p.team +
      " · " +
      (p.exit ? "Exit authorized" : "Internal use only") +
      " · " +
      db.assets.filter((x) => x.owner === p.id).length +
      " currently assigned";
  };
  $("#recipient").onchange = updateRights;
  updateRights();
}
function returnForm(a) {
  pop(
    "Return asset",
    `<form id="issue" data-id="${esc(a.id)}" data-mode="Return">${assetBlock(a)}${pair("Returning employee", person(a.owner).name + " · " + a.owner)}${conditionSelect(a.condition || "Good")}<small>Check in at Receiving and clear the current assignment. Damaged items and items needing inspection stay on hold.</small><p role="alert" hidden></p><button class="primary">Confirm return</button></form>`,
  );
}
function custodyHistory(a) {
  return !a.custody?.length
    ? ""
    : "<h3>Custody history</h3>" +
        a.custody
          .map((m) =>
            pair(
              `<b>${m.action}</b><small>${[m.from, m.to]
                .filter(Boolean)
                .map((id) => person(id)?.name || id)
                .join(" → ")}${m.due ? " · due " + day(m.due) : ""}</small>`,
              day(m.t) + " · " + time(m.t),
            ),
          )
          .join("");
}
function roster() {
  const people = staffFor(db.facility);
  pop(
    "Employee assignments",
    `<p>${city(facility)} · ${people.length - 4} local workers and four shared employees. Select an asset to manage its loan.</p><div class="employeeList">${people
      .map((s) => {
        const items = db.assets.filter((a) => a.owner === s.id);
        return `<section><div class="rosterLine"><b>${s.name}</b><span>${items.length} assigned</span></div><small>${s.id} · ${s.team} · ${s.exit ? "Exit authorized" : "Internal only"}</small>${items.map((a) => pair(btn("detail:" + a.id, esc(a.name), "", "text"), (a.due < Date.now() ? "Overdue · " : "Due · ") + day(a.due))).join("")}</section>`;
      })
      .join("")}</div>`,
  );
}
function workStrip() {
  const due = db.assets.filter((a) => needsCheck(a, now) || a.stress).length;
  return `<div class="workStrip"><div><b>${esc(city(facility))} operations</b><small>${db.counts?.length ? "Last count · " + labelZone(db.counts[0].area) + " · " + day(db.counts[0].t) : "No stocktake recorded at this facility"}</small></div><div class="workBtns">${btn("count", "Stocktake", "scan-barcode", "small")}${btn("serviceDesk", "Inspections" + (due ? " · " + due : ""), "wrench", "small")}${btn("exportsDesk", "Reports", "file-down", "small")}</div></div>`;
}
function peopleOptions(quality = false) {
  return staffFor(db.facility)
    .filter(
      (p) => !quality || ["Quality checks", "Maintenance"].includes(p.team),
    )
    .map((p) => `<option value="${p.id}">${p.name} · ${p.id}</option>`)
    .join("");
}
function countPanel() {
  pop(
    "Zone stocktake",
    `<form id="countForm"><div class="configFields"><label>Zone<select name="area" id="countArea">${zones.map((z) => `<option value="${z}">${labelZone(z)}</option>`).join("")}</select></label><label>Counted by<select name="badge">${peopleOptions()}</select></label></div>
 <label>RFID aliases<textarea rows="3" name="reads" id="reads" placeholder="Enter or paste aliases separated by commas or new lines" maxlength="33000"></textarea></label>
 <div class="workBtns">${btn("exampleCount", "Simulate scan", "scan", "small")}${btn("cleanCount", "Simulate full match", "check-check", "small")}${btn("clearCount", "Clear", "", "small")}</div>
 <label id="zeroLabel"><input id="zeroCount" type="checkbox" name="empty">I checked this zone and found no tags</label>
 <div id="countResult" aria-live="polite"></div><p role="alert" hidden></p>
 <small>Demo only · Counts compare aliases with current zone records. Unseen items need a recheck. Saving never moves an asset or changes its holder.</small>
 <button class="primary" id="saveCount">Save stocktake</button></form>` +
      countHistory(),
  );
  previewCount();
}
function countHistory() {
  return db.counts?.length
    ? "<h3>Recent counts</h3>" +
        db.counts
          .map(
            (c, j) =>
              `<div class="deskLine"><div><b>${labelZone(c.area)} · ${c.matched}/${c.expected} matched</b><small>${day(c.t)} · ${time(c.t)} · ${c.badge} · ${c.exceptions} exceptions</small></div>${btn("reviewCount:" + j, "Review", "", "small")}</div>`,
          )
          .join("")
    : "";
}
function countSummary(c) {
  const rows = c.rows
    .slice()
    .sort(
      (a, b) => Number(a.status === "Matched") - Number(b.status === "Matched"),
    );
  return `<div class="countTiles">${[
    ["Matched", c.matched + "/" + c.expected],
    ["Exceptions", c.exceptions],
    ["Repeat reads", c.repeats],
  ]
    .map(
      ([label, value]) => `<div><small>${label}</small><b>${value}</b></div>`,
    )
    .join("")}</div>
 <div class="countRows">${rows.map((r) => `<div class="deskLine"><div><b>${esc(r.id)}${r.hits > 1 ? " × " + r.hits : ""}</b><small>${r.site ? esc(r.name) + " · " + r.site + " / " + esc(r.place) : "Unregistered alias"}</small></div>${badge(r.status, r.status === "Matched" ? "teal" : "orange")}</div>`).join("") || "<p>No expected assets in this zone.</p>"}</div>`;
}
function previewCount() {
  const field = $("#reads"),
    out = $("#countResult"),
    save = $("#saveCount");
  try {
    const count = reconcile(
      sites(),
      facility,
      $("#countArea").value,
      field.value,
    );
    out.innerHTML = countSummary(count);
    const blank = !field.value.trim();
    if (!blank) $("#zeroCount").checked = false;
    $("#zeroLabel").hidden = !blank || !count.expected;
    save.disabled =
      (!blank && !count.rows.some((r) => r.hits)) ||
      (blank && !$("#zeroCount").checked) ||
      !count.rows.length;
  } catch (e) {
    out.textContent = e.message;
    save.disabled = true;
  }
}
function countExample(action) {
  const z = $("#countArea").value,
    ids = db.assets.filter((a) => zone(a) === z).map((a) => a.id);
  if (action === "exampleCount") {
    ids.pop();
    const other = db.assets.find((a) => zone(a) !== z);
    if (other) ids.push(other.id);
    if (ids.length) ids.push(ids[0]);
    const known = new Set(
      sites().flatMap((s) => s.assets.map((a) => a.id.toUpperCase())),
    );
    let i = 0;
    while (known.has("DEMO-UNKNOWN-" + i)) i++;
    ids.push("DEMO-UNKNOWN-" + i);
  }
  $("#zeroCount").checked = false;
  $("#reads").value = action === "clearCount" ? "" : ids.join(", ");
  previewCount();
}
document.addEventListener("input", (e) => {
  if (e.target.id === "reads") previewCount();
});
document.addEventListener("change", (e) => {
  if (e.target.id === "countArea") {
    $("#zeroCount").checked = false;
    previewCount();
  }
  if (e.target.id === "zeroCount") previewCount();
});
function countReview(j) {
  const c = db.counts[j];
  pop(
    "Stocktake · " + labelZone(c.area),
    pair("Counted by", person(c.badge).name + " · " + c.badge) +
      pair("Saved", day(c.t) + " · " + time(c.t)) +
      countSummary(c) +
      '<p>Recheck unexpected tags against the recorded facility and zone. A repeat read counts once.</p><div class="actions">' +
      btn("count", "All counts") +
      btn("export:count-" + j, "Download CSV", "download", "primary") +
      "</div>",
  );
}
function servicePanel() {
  const open = db.assets.filter((a) => needsCheck(a, now) || a.stress),
    upcoming = db.assets
      .filter(
        (a) =>
          !open.includes(a) && a.service && a.service <= now + 7 * 86400000,
      )
      .sort((a, b) => a.service - b.service);
  const row = (a) =>
    `<div class="deskLine"><div><b>${esc(a.name)}</b><small>${esc(a.id)} · ${esc(flags(a, now).join(", ") || day(a.service))}</small></div>${a.owner ? btn("bring:" + a.id, "Return", "", "small") : btn("inspect:" + a.id, "Inspect", "", "small")}</div>`;
  pop(
    "Inspections · " + city(facility),
    `<div class="configSite">${i("wrench")} ${open.length} on hold · ${upcoming.length} due in the next 7 days</div>
 <h3>Needs attention</h3>${open.map(row).join("") || "<p>No pending checks. Select an asset below to record a routine inspection.</p>"}
 ${upcoming.length ? "<h3>Coming up</h3>" + upcoming.map(row).join("") : ""}
 <form id="selectCheck"><label>Equipment<select name="item">${db.assets.map((a) => `<option value="${esc(a.id)}">${esc(a.id)} · ${esc(a.name)}</option>`).join("")}</select></label><button class="primary">Review equipment</button></form>
 <h3>Recent inspections</h3>${
   allChecks()
     .slice(0, 8)
     .map(({ a, m }) =>
       pair(
         btn("detail:" + a.id, esc(a.id), "", "text"),
         m.outcome + " · " + m.badge + " · " + day(m.t),
       ),
     )
     .join("") || "<p>No saved inspections.</p>"
 }`,
  );
}
function allChecks() {
  return db.assets
    .flatMap((a) => (a.inspections || []).map((m) => ({ a, m })))
    .sort((x, y) => y.m.t - x.m.t);
}
function inspectionForm(a) {
  if (a.owner)
    return pop(
      "Return required",
      assetBlock(a) +
        "<p>Check this asset back in before inspection.</p>" +
        btn("bring:" + a.id, "Return", "", "primary"),
    );
  if (ledger.some((m) => m.status === "Pending" && m.id === a.id))
    return showHold(a);
  pop(
    "Record inspection",
    `<form id="recordCheck" data-id="${a.id}">${assetBlock(a)}
 ${a.stress ? "<div>Flex warning active. Repeat the test before release. " + btn("visit:" + a.id, "Open in warehouse", "", "small") + "</div>" : ""}
 <label>Inspector<select name="badge">${peopleOptions(true)}</select></label>
 <label>Check performed<select name="check"><option>Visual check</option><option>Function test</option><option>Repair and retest</option></select></label>
 <label>Outcome<select name="outcome" required><option value="">Choose a result</option><option value="Good">Passed · release for assignment</option><option value="Inspect">Needs follow-up · keep on hold</option><option value="Damaged">Damaged · keep on hold</option></select></label>
 <label>Next inspection<input required name="due" type="date" min="${fmtDate(now + 86400000)}" value="${fmtDate(now + 30 * 86400000)}"></label>
 <small>Demo badges represent quality and maintenance staff. Results stay with the asset through transfers.</small><p role="alert" hidden></p><button class="primary">Save inspection</button></form>`,
  );
}
function equipmentReports() {
  pop(
    "Operations reports",
    `<p>${city(facility)} · All assets at this site. CSV files include simulated data only.</p>` +
      Object.entries({
        custody: "Assignment history",
        checks: "Inspection records",
        counts: "Zone stocktakes",
        audit: "Change log",
      })
        .map(([key, name]) => {
          const n = getRows(key).length - 1;
          return `<div class="deskLine"><div><b>${name}</b><small>${n} ${n === 1 ? "record" : "records"}</small></div>${btn("export:" + key, "CSV", "download", "small", n ? "" : "disabled")}</div>`;
        })
        .join(""),
  );
}

function assetHeader() {
  const checked = db.assets.filter((a) => a.owner),
    holds = db.assets.filter((a) => held(a)),
    available = db.assets.filter((a) => !a.owner && !held(a));
  return `<section class="card inventorySummary"><div class="siteChoice"><label>Facility<select id="inventorySite">${facilities.map((f, j) => `<option value="${j}" ${j === facility ? "selected" : ""}>${f.city} · ${f.title}</option>`).join("")}</select></label>${btn("roster", "Employees", "user-round", "small")}</div>
 <div class="loanTotals">${[
   ["All", "Total assets", db.assets.length],
   ["Ready", "Ready to assign", available.length],
   ["Checked out", "Assigned", checked.length],
   ["Overdue", "Overdue", checked.filter((a) => a.due <= now).length],
   ["Hold", "On hold", holds.length],
 ]
   .map(
     ([key, title, n]) =>
       `<button data-action="loanFilter:${key}" aria-pressed="${filter === key}"><span>${title}</span><b>${n}</b></button>`,
   )
   .join("")}</div>${workStrip()}</section>`;
}
function held(a) {
  return !!(
    a.stress ||
    (a.service && a.service <= now) ||
    (a.condition && a.condition !== "Good") ||
    ledger.some((m) => m.id === a.id && m.status === "Pending")
  );
}
function assetRows(rows) {
  return `<div class="custodyList"><div class="custodyRow custodyHead"><span>Equipment / RFID</span><span>Zone</span><span>Assigned to</span><span>Return by</span><span>Status</span><span>Actions</span></div>${rows
    .map((a) => {
      const p = person(a.owner),
        late = p && a.due <= now,
        hold = held(a);
      return `<div class="custodyRow"><div class="assetIdentity"><span class="mini">${i(a.icon || "box")}</span><div>${btn("detail:" + a.id, esc(a.name), "", "text")}<small>${esc(a.id)} · ${esc(a.category)}</small></div></div>
 <div>${labelZone(zone(a))}</div><div>${p ? p.name + "<small>" + p.id + "</small>" : "Unassigned"}</div><div class="${late ? "lateDate" : ""}">${a.due ? day(a.due) : "—"}</div>
 <div>${badge(hold ? "On hold" : late ? "Overdue" : p ? "Assigned" : "Available", hold || late ? "orange" : p ? "purple" : "teal")}</div>
 <div class="loanActions">${btn("edit:" + a.id, "Configure", "", "small")}${hold ? btn("hand:" + a.id, "Review hold", "", "small") + (p ? btn("bring:" + a.id, "Return", "", "small") : "") : p ? btn("hand:" + a.id, "Reassign", "", "small") + btn("bring:" + a.id, "Return", "", "small") : btn("hand:" + a.id, "Assign", "", "primary small")}</div></div>`;
    })
    .join("")}</div>`;
}
function formError(f, e) {
  const el = f.querySelector("[role=alert]");
  el.hidden = false;
  el.textContent = e.message;
  el.scrollIntoView({ block: "nearest" });
}
function setupForm(a, code, id) {
  pop(
    a ? "Configure asset" : "Add asset",
    `<form id="configure" data-id="${esc(a?.id || "")}">
 <div class="configSite">${i("layers", 18)} ${city(facility)} · ${facilityInfo().title}</div>
 <div class="configFields">${field("name", "Asset name", a?.name || "", 'maxlength="60"')}${field("id", "RFID alias", code, 'maxlength="32" ' + (id ? "readonly" : ""))}
 ${field("category", "Category", a?.category || "Equipment", 'maxlength="32"')}
 ${
   a
     ? `<label>Current zone<input readonly value="${labelZone(zone(a))}"></label>`
     : `<label>Starting zone<select name="zone">${zones
         .slice(0, -1)
         .map((z) => `<option value="${z}">${labelZone(z)}</option>`)
         .join("")}</select></label>`
 }
 <label>Model (optional)<input name="model" maxlength="48" value="${esc(a?.model || "")}"></label>
 <label>Serial alias (optional)<input name="serial" maxlength="40" value="${esc(a?.serial || "")}"></label>
 ${conditionSelect(a?.condition || "Good")}
 <label>Next inspection<input type="date" name="service" value="${a?.service ? fmtDate(a.service) : ""}"></label></div>
 ${a && needsCheck(a, now) ? btn("inspect:" + a.id, "Record inspection", "wrench", "small") : ""}<small>Use fictional equipment aliases only. ${a ? "The RFID alias stays fixed. Move the asset from the warehouse floor." : "Choose an unused alias across all ten sites."}</small><p role="alert" hidden></p>
 <div class="configActions"><button>Save asset</button><button class="primary" value="assign">Save and ${a?.owner ? "reassign" : "assign"}</button></div></form>`,
  );
}
function moveAction(test = false) {
  const a = current(),
    seq = db.seq;
  if (!active()) return toast("Resume the simulated reader first.", true);
  if (ledger.some((m) => m.status === "Pending" && m.id === a.id))
    return toast(
      "Finish or cancel the pending transfer before moving this asset.",
      true,
    );
  if (test && zone(a) === "Exit gate")
    return toast("Return this asset first or select another one.", true);
  const m = transfer(
    db,
    a,
    test ? "Guest" : operator,
    test ? "Exit gate" : destination,
    now,
  );
  if (!m) return;
  audit(
    a.id +
      " · " +
      labelZone(m.from) +
      " / " +
      labelZone(m.to) +
      " · " +
      m.reason,
  );
  if (m.ok) view.tags = false;
  if (m.ok && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    motion = { from: m.from, to: m.to, start: performance.now() };
  else motion = null;
  if (!m.ok) destination = m.to;
  finish(
    m.ok ? "Transfer approved · " + labelZone(m.to) : "Transfer denied",
    seq,
  );
  if (!m.ok) movement("0");
}
function movement(arg) {
  if (arg === "") {
    dialog.classList.add("wide");
    pop(
      "Warehouse report",
      `<p>Demo movements · ${db.floor.moves.length} decisions · ${db.floor.moves.filter((x) => !x.ok).length} denied</p><div class="actions">${btn("export:moves", "Download CSV", "download")}${btn("print", "Print / PDF", "file-text")}</div><br>${moveTable(db.floor.moves)}`,
    );
    dialog.classList.add("wide");
    return;
  }
  const m = db.floor.moves[+arg];
  if (!m) return;
  pop(
    m.ok ? "Transfer allowed" : "Transfer denied",
    `<div class="decision">${badge(m.ok ? "Allowed" : "Denied", m.ok ? "teal" : "orange", true)} <strong>${esc(m.reason)}</strong></div><p>${m.ok ? "Recorded at " + labelZone(m.to) + "." : "Movement blocked. The asset remained in " + labelZone(m.from) + "."}</p>` +
      pair("Asset", m.id + " · " + asset(m.id)?.name) +
      pair("Employee badge", m.badge) +
      pair("Requested route", labelZone(m.from) + " / " + labelZone(m.to)) +
      pair("Decision time", day(m.t) + " · " + time(m.t)) +
      (m.score === null
        ? ""
        : pair(
            "Estimated route probability",
            (100 * m.score).toFixed(1) + "%",
          ) +
          "<p>The transition model starts with synthetic route counts and learns from up to 200 approved moves per origin. Routes below 5% are flagged for review. Access decisions use badge and custody rules.</p>") +
      `<div class="actions">${btn("close", "Done", "", "primary")}${btn("print", "Print / PDF", "file-text")}</div>`,
  );
}
function visitAsset(id) {
  selected = id;
  motion = null;
  panel = "move";
  operator = asset(id)?.owner || "E-104";
  dialog.close();
  location.hash = "warehouse";
  go("warehouse");
}
function zoneStock() {
  if (!zoneFilter) zoneFilter = zone(current());
  const list = db.assets.filter((a) => zone(a) === zoneFilter);
  pop(
    "Zone stock · " + facilityInfo().city,
    `<div class="actions">${zones.map((z, j) => btn("focus:" + j, labelZone(z), "", z === zoneFilter ? "small primary" : "small")).join("")}</div><h3>${labelZone(zoneFilter)} · ${list.length} assets</h3>` +
      (list
        .map((a) =>
          pair(btn("visit:" + a.id, esc(a.name), "", "text"), a.state),
        )
        .join("") || "<p>No assets in this zone.</p>"),
  );
}
function setupOperations() {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !dialog.open && view.selectWorkers) {
      view = startView();
      render();
      return;
    }
    if (e.key === "Escape" && !dialog.open && $(".enlarged")) {
      $(".scene").classList.remove("enlarged");
      scene();
    }
  });
  document.addEventListener("change", (e) => {
    const v = e.target.value;
    if (e.target.id === "pick") {
      if (view.selectWorkers) view = startView();
      selected = v;
      operator = current()?.owner || "E-104";
    } else if (e.target.id === "destination") destination = v;
    else if (e.target.id === "badgePick") operator = v;
    else return;
    motion = null;
    render();
  });
  document.addEventListener("input", (e) => {
    if (e.target.dataset.unit)
      e.target.previousElementSibling.textContent =
        e.target.value + e.target.dataset.unit;
  });
}

let rev = 0,
  mailEnabled = false,
  delivery = "No attempts this session";
async function remote(route, body) {
  const resp = await fetch(
    "/ops/" + route + "?facility=" + facilityInfo().code,
    {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        "X-RFID-Client": "station",
      },
      cache: "no-store",
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(9000),
    },
  );
  const out = await resp.json();
  if (!resp.ok) throw Error(out.error || "Service unavailable");
  return out;
}
async function teamPanel(action = "", version = 0) {
  if (!isDemo()) return;
  const source = db;
  try {
    if (action) {
      const body = { action, rev: version };
      if (action === "submit")
        Object.assign(body, {
          assets: db.assets.length,
          loan: db.assets.filter((a) => a.owner).length,
          service: db.assets.filter((a) => a.service && a.service <= Date.now())
            .length,
          holds: db.assets.filter((a) => a.stress).length,
        });
      await remote("team", body);
    }
    if (source !== db || !dialog.open) return;
    const { role, totals, rev: versionNow } = await remote("team");
    if (source !== db || !dialog.open) return;
    const allow = ["manager", "admin"].includes(role);
    pop(
      "Team review · " + city(facility),
      pair("Your role", role) +
        (totals
          ? pair("Review", totals.approved ? "Approved" : "Awaiting approval") +
            pair("Assets", totals.assets) +
            pair("Flex holds", totals.holds) +
            (role !== "security"
              ? pair("On loan", totals.loan) +
                pair("Service due", totals.service)
              : "")
          : "<p>No totals shared yet.</p>") +
        (role === "security"
          ? "<p>Read-only view of reported counts.</p>"
          : '<p>Share the current asset, loan, inspection and hold counts with this site’s configured team. This replaces the previous summary. No tag IDs or employee details are shared.</p><div class="actions">' +
            btn("teamSend:" + versionNow, "Share totals", "", "primary") +
            (allow && totals && !totals.approved
              ? btn("teamApprove:" + versionNow, "Approve")
              : "") +
            (role === "admin" && totals
              ? btn("teamClear:" + versionNow, "Clear summary")
              : "") +
            "</div>"),
    );
  } catch (e) {
    netError(e);
  }
}
async function cloudPanel() {
  if (!isDemo())
    return pop(
      "Cloud backup",
      "<p>Cloud backups are available for demo inventory only.</p>",
    );
  if (["localhost", "127.0.0.1"].includes(location.hostname))
    return pop(
      "Local workspace",
      "<p>This local copy stores data on your device. Sign-in and private demo backups are available on the published site.</p>",
    );
  pop("Cloud & email", "<p>Checking connection…</p>");
  try {
    const r = await remote("account");
    if (!dialog.open || !isDemo()) return;
    if (!r.member)
      return pop(
        "Cloud & email",
        '<p>Sign in to keep a private copy of your demo assignments, service dates, flex readings and movements. Anonymous demos stay in this browser.</p><a class="login" target="_top" href="/signin-with-chatgpt?return_to=%2F%23warehouse">Sign in with ChatGPT</a><p>Hardware records stay on the local gateway. Email requires a configured sender.</p>',
      );
    rev = r.rev;
    mailEnabled = r.enabled && r.ready;
    pop(
      "Cloud & email",
      pair("Private workspace", "Signed in") +
        (r.role
          ? btn("team", "Team review · " + esc(r.role), "layers", "small")
          : "") +
        pair(
          "Last backup",
          r.updated ? day(r.updated) + " · " + time(r.updated) : "None",
        ) +
        "<p>Save inventory, assignments, flex tests and up to 500 movements for " +
        facilityInfo().city +
        '. Saving replaces only this facility’s backup. Restore replaces this browser’s demo and resets its scan and alert history.</p><div class="actions">' +
        btn("backup", "Save backup", "cloud", "primary") +
        btn("restore", "Restore backup", "history", "", rev ? "" : "disabled") +
        "</div><h3>Automatic email</h3><p>" +
        (r.ready
          ? "Send alerts to your signed-in address while this demo is open. Limited to one message per five minutes."
          : "Sender not configured. In-app alerts remain active.") +
        "</p>" +
        (r.ready
          ? btn(
              "mail",
              mailEnabled ? "Disable email" : "Enable email",
              "bell",
            ) + pair("Last request", delivery)
          : "") +
        '<p><a class="link" href="/signout-with-chatgpt?return_to=%2F" target="_top">Sign out</a></p><small>Local demo records remain on this device after sign-out.</small>',
    );
  } catch {
    pop(
      "Cloud unavailable",
      "<p>Continue in this browser. No cloud changes have been made.</p>",
    );
  }
}
async function cloudSave() {
  if (!isDemo()) return;
  try {
    let data = snapshot({ assets: db.assets, moves: db.floor.moves });
    const backupTarget = db;
    let result = await remote("save", { rev, data });
    if (db !== backupTarget) return;
    rev = result.rev;
    dialog.close();
    toast("Private backup saved");
  } catch (e) {
    pop("Backup not saved", "<p>" + esc(e.message) + "</p>");
  }
}
async function cloudRestore() {
  if (!isDemo()) return;
  pop(
    "Replace local demo?",
    "<p>Local demo records will be replaced by your private inventory. Scan history and alerts will reset.</p>" +
      btn("confirmRestore", "Restore now", "history", "primary"),
  );
}
async function loadBackup() {
  const old = db;
  try {
    const r = await remote("restore"),
      data = snapshot(r.data);
    if (old !== db || !isDemo()) return;
    const next = createStore(Date.now(), false);
    calibrateDemo(next, facility);
    next.assets = data.assets;
    next.floor = { moves: data.moves, pressure: 70, bend: 35 };
    next.lastScan = Date.now();
    for (const a of next.assets)
      if (a.flex) flex(next, a, a.flex.pressure, a.flex.bend, a.flex.t);
    const checked = sites();
    checked[facility] = next;
    validateSites(checked);
    if (
      ledger.some(
        (m) =>
          m.status === "Pending" && (m.to === facility || m.from === facility),
      )
    )
      throw Error("Close pending transfers before restoring a backup.");
    if (
      ledger.some(
        (m) =>
          m.status === "Received" &&
          m.to === facility &&
          asset(m.id) &&
          !next.assets.some((a) => a.id === m.id),
      )
    )
      throw Error("This backup is missing a transferred item.");
    next.counts = old.counts || [];
    db = next;
    selected = db.assets[0].id;
    motion = null;
    demoStep(db, Date.now());
    reminders(db, Date.now());
    finish("Backup restored");
  } catch {
    pop(
      "Restore failed",
      "<p>Check your account, tag conflicts, pending transfers and incoming assets.</p>",
    );
  }
}
async function toggleMail() {
  try {
    const r = await remote("preference", { enabled: !mailEnabled });
    mailEnabled = r.enabled;
    await cloudPanel();
  } catch {
    pop("Email unavailable", "<p>Check the sender configuration.</p>");
  }
}
async function emailAlert(a) {
  if (!mailEnabled || !isDemo()) return;
  try {
    const r = await remote("notify", { kind: a.key });
    delivery = r.accepted ? "Accepted by email provider" : "Not sent";
  } catch (e) {
    delivery = e.message;
    toast("Email skipped · " + delivery, true);
  }
}
if (!["127.0.0.1", "localhost"].includes(location.hostname))
  remote("account")
    .then((r) => (mailEnabled = !!(r.ready && r.enabled)))
    .catch(() => {});

// Single-browser network. All transfers commit both facilities and their ledger in one write.
let netTab = "sites",
  netQuery = "",
  netFilter = "",
  netPage = 0,
  camStream,
  camFrame;
const city = (n) => facilities[n].city;
function sites() {
  if (!isDemo()) throw Error("Switch to Demo mode.");
  return facilities.map((f, n) => {
    const item =
      n === facility
        ? db
        : stores.get(n) || read(demoKey(n)) || createFacility(n);
    prepare(item, now);
    stores.set(n, item);
    return item;
  });
}
function commitNetwork(list, log) {
  const stamp = Date.now() + "-" + Math.random();
  try {
    if (
      (JSON.parse(localStorage.getItem("rfid-network"))?.stamp || null) !==
      netStamp
    )
      throw Error("Another tab changed this demo. Reload before continuing.");
    localStorage.setItem("rfid-network", JSON.stringify({ list, log, stamp }));
  } catch (e) {
    throw Error(
      e.message.startsWith("Another tab")
        ? e.message
        : "Storage full or unavailable. No transfer was saved.",
    );
  }
  netStamp = stamp;
  ledger = log;
  list.forEach((item, n) => stores.set(n, item));
  db = list[facility];
}
function changeLedger(change) {
  const list = structuredClone(sites()),
    log = structuredClone(ledger);
  change(list, log);
  validateSites(list);
  const kept = log.filter((x, j) => x.status === "Pending" || j < 200);
  commitNetwork(list, kept);
}
function netHead() {
  return (
    '<div class="headline"><h1>Warehouse network</h1><div class="row"><span class="clock"></span>' +
    btn("go:install", "Mobile app", "tablet", "small") +
    btn("netCsv", "Export", "download", "small") +
    btn("dispatch", "New transfer", "plus", "primary") +
    "</div></div>"
  );
}
function statusColor(status) {
  return status === "Within limits"
    ? "teal"
    : status === "Paused"
      ? "blue"
      : "orange";
}
function heatTone(p) {
  return p >= 100 ? "full" : p >= 75 ? "high" : p >= 50 ? "med" : "low";
}
function siteCard(s, n) {
  const f = facilities[n],
    m = summary(s, now),
    r = m.last;
  return `<button class="campus" data-action="campus:${n}" aria-label="Open ${f.city} warehouse"><span class="siteTitle"><b>${f.city}</b><small>${f.code}</small>${i("arrow-up-right", 16)}</span><span class="subsite">${f.title}</span>
 <span class="campusArt"><img src="${f.code}.webp" alt=""></span>
 <span class="siteData"><span><b>${s.assets.length}</b> assets</span><span><b>${m.utilization}%</b> on loan</span><span><b>${m.issues.length}</b> to review</span></span>
 <span class="climate">${badge(m.warning, statusColor(m.warning), true)}<span>${r?.valid ? r.c + " °C · " + r.rh + "% RH" : "—"}</span></span></button>`;
}
function network() {
  if (!isDemo())
    return infoBox(
      "Warehouse network",
      "<p>Open Demo mode to review the ten simulated facilities.</p>" +
        btn("demo", "Open demo", "", "primary"),
    );
  const list = sites(),
    all = list.flatMap((s) => s.assets),
    pending = ledger.filter((x) => x.status === "Pending").length;
  const metrics = [
    [all.length, "Total assets"],
    [all.filter((a) => a.state === "Available").length, "Available"],
    [all.filter((a) => a.owner).length, "On loan"],
    [all.filter((a) => flags(a, now).length).length, "Needs review"],
    [pending, "Pending transfers"],
  ];
  return `<div class="network"><div class="locationCount">${facilities.length} locations across India · Simulated facilities</div><div class="totals">${metrics.map(([v, label], j) => `<button data-action="metric:${j}"><span>${label}</span><strong>${v}</strong></button>`).join("")}</div>
 <div class="netTabs">${[
   ["sites", "Facilities"],
   ["stock", "Asset search"],
   ["moves", "Transfers" + (pending ? " (" + pending + ")" : "")],
   ["insights", "Insights"],
 ]
   .map(([k, l]) =>
     btn("netTab:" + k, l, "", "", `aria-pressed="${netTab === k}"`),
   )
   .join("")}</div>
 ${netTab === "sites" ? '<div class="campuses">' + list.map(siteCard).join("") + "</div>" : netTab === "stock" ? netStock() : netTab === "moves" ? transferList() : intelligence(list)}
 <p class="caption">Simulated network · Stored in this browser. Active simulations update every five seconds while open. Paused and offline sites show the last sample.</p></div>`;
}
function netStock() {
  return `<div class="card"><div class="netSearch"><input type="search" id="netSearch" aria-label="Search all warehouses" placeholder="Search tags, assets, employees or cities" value="${esc(netQuery)}"><select id="netFilter" aria-label="Filter network assets">${[
    ["", "All assets"],
    ["attention", "Needs review"],
    ["loan", "On loan"],
    ["available", "Available"],
  ]
    .map(
      ([v, name]) =>
        `<option value="${v}" ${v === netFilter ? "selected" : ""}>${name}</option>`,
    )
    .join(
      "",
    )}</select>${btn("scanCode", "Scan code", "scan-line")}</div><div id="netResults">${netResults()}</div></div>`;
}
function netResults() {
  const hits = findAll(sites(), netQuery, netFilter, now),
    start = netPage * 10;
  return `<div class="tableWrap"><table><thead><tr><th>Asset</th><th>Facility</th><th>Zone</th><th>Custody</th><th>Condition</th><th>Action</th></tr></thead><tbody>${hits
    .slice(start, start + 10)
    .map(
      ({ n, a, owner, place, warnings }) =>
        `<tr><td>${btn("locate:" + n + "_" + a.id, esc(a.name), "", "link")}<small class="tagAlias">${esc(a.id)}</small></td><td>${city(n)}</td><td>${esc(place)}</td><td>${esc(owner || a.state)}</td><td>${warnings.length ? badge(warnings.join(", "), "orange") : badge("Clear", "teal")}</td><td>${btn("inspectTag:" + n + "_" + a.id, "Review", "", "small")}</td></tr>`,
    )
    .join(
      "",
    )}</tbody></table></div>${hits.length ? "" : blank("No matching assets. Try another tag or facility.")}<footer>${hits.length ? start + 1 : 0}–${Math.min(start + 10, hits.length)} of ${hits.length}<div class="row">${btn("netBack", "Previous", "", "small", start ? "" : "disabled")}${btn("netNext", "Next", "", "small", start + 10 < hits.length ? "" : "disabled")}</div></footer>`;
}
function netUpdate() {
  if ($("#netResults")) $("#netResults").innerHTML = netResults();
}
function tagRef(v) {
  const j = v.indexOf("_");
  return [+v.slice(0, j), v.slice(j + 1)];
}
function inspectTag(ref) {
  const [n, id] = tagRef(ref),
    s = sites()[n],
    a = s.assets.find((x) => x.id === id),
    reasons = flags(a, now);
  const log = s.events.filter((e) => e.id === id).slice(0, 4);
  pop(
    a.name,
    pair("Tag", id) +
      pair("Facility", city(n) + " · " + displayZone(n, zone(a))) +
      pair("Custody", person(a.owner)?.name || a.state) +
      pair("Condition", esc(reasons.join(", ") || "Clear")) +
      `<form id="maintenance" data-ref="${esc(ref)}"><label>Next inspection<input type="date" name="due" required value="${fmtDate(a.service || now + 30 * period)}"></label><button>Save inspection date</button></form><h3>Recent observations</h3>` +
      (log
        .map((e) => pair(esc(e.reader), day(e.t) + " · " + time(e.t)))
        .join("") || "<p>No observations yet.</p>") +
      '<div class="actions">' +
      btn("locate:" + ref, "Locate in 3D", "layers", "primary") +
      btn(
        "dispatch:" + ref,
        "Transfer",
        "package",
        "",
        eligibility(s, a, now) ? "disabled" : "",
      ) +
      "</div>",
  );
}
function dispatchForm(ref = "") {
  const [n, id] = ref ? tagRef(ref) : [facility, current().id];
  const list = sites(),
    dest = (n + 1) % list.length;
  const optionsFor = (j) =>
    facilities
      .map(
        (f, k) =>
          `<option value="${k}" ${k === j ? "selected" : ""}>${f.city}</option>`,
      )
      .join("");
  pop(
    "New warehouse transfer",
    `<form id="dispatchForm"><label>From<select name="from" id="sourceSite">${optionsFor(n)}</select></label><label>To<select name="to" id="targetSite">${optionsFor(dest)}</select></label><label>Available asset<select name="tag" id="sendTag" required></select></label><label>Dispatch employee<select name="employee">${staff
      .filter((x) => x.exit)
      .map((x) => `<option value="${x.id}">${x.name} · ${x.id}</option>`)
      .join(
        "",
      )}</select></label><p>Only available assets without holds appear. The source retains the asset until another employee confirms receipt.</p><button class="primary">Request transfer</button></form>`,
  );
  fillTags(n, id);
}
function fillTags(n, id) {
  const s = sites()[n],
    opts = s.assets.filter(
      (a) =>
        !eligibility(s, a, now) &&
        !ledger.some((m) => m.id === a.id && m.status === "Pending"),
    );
  $("#sendTag").innerHTML =
    opts
      .map(
        (a) =>
          `<option value="${esc(a.id)}" ${a.id === id ? "selected" : ""}>${esc(a.name)} · ${esc(a.id)}</option>`,
      )
      .join("") ||
    '<option value="">No eligible items. Check the reader or holds.</option>';
  if (+$("#targetSite").value === n)
    $("#targetSite").value = (n + 1) % facilities.length;
}
function transferList() {
  return (
    '<section class="card"><div class="cardTitle"><h2>Transfer register</h2>' +
    btn("netHistory", "Export log", "download", "small") +
    "</div>" +
    (!ledger.length
      ? blank(
          "No transfers yet. Create a request and confirm receipt with a different employee.",
        )
      : ledger
          .map(
            (m, j) =>
              `<div class="shipment"><div><b>${esc(m.name)}</b><small class="tagAlias">${esc(m.id)} · ${day(m.t)} ${time(m.t)}</small></div><div>${city(m.from)} → ${city(m.to)}<small class="tagAlias">${esc(person(m.employee).name)}${m.receiver ? " → " + esc(person(m.receiver).name) : ""}</small></div>${badge(m.status, m.status === "Pending" ? "orange" : m.status === "Received" ? "teal" : "blue")}${btn("receipt:" + j, m.status === "Pending" ? "Review request" : "View record", "", "small")}</div>`,
          )
          .join("")) +
    "</section>"
  );
}
function reviewMove(j) {
  const m = ledger[j];
  pop(
    "Transfer · " + m.status,
    pair("Asset", m.name + " · " + m.id) +
      pair("Route", city(m.from) + " → " + city(m.to)) +
      pair("Requested by", esc(person(m.employee).name)) +
      pair("Requested", day(m.t) + " · " + time(m.t)) +
      (m.status === "Pending"
        ? `<form id="receiptForm" data-row="${j}"><label>Receiving employee<select name="receiver">${staffFor(
            facilities[m.to].code,
          )
            .filter((p) => p.id !== m.employee)
            .map(
              (p) => `<option value="${p.id}">${p.name} · ${p.team}</option>`,
            )
            .join(
              "",
            )}</select></label><p>Confirming transfers this item to Receiving in ${city(m.to)}. These badge identities are simulated.</p><div class="actions">${btn("cancelNet:" + j, "Cancel request")}<button class="primary">Confirm receipt</button></div></form>`
        : pair("Closed", day(m.closed) + " · " + time(m.closed)) +
          (m.receiver
            ? pair("Received by", person(m.receiver).name) +
              "<h3>Previous local movements</h3>" +
              (m.history
                .map((h) =>
                  pair(
                    displayZone(m.from, h.from) +
                      " → " +
                      displayZone(m.from, h.to),
                    h.ok ? "Approved" : "Denied",
                  ),
                )
                .join("") || "<p>No previous movements.</p>")
            : "")),
  );
}
function intelligence(list) {
  const seed = list.map((s) => summary(s, now));
  const fc = forecast(
    list.flatMap((s) => s.events),
    now,
  );
  return `<section class="card"><div class="cardTitle"><h2>Zone occupancy</h2>${btn("print", "Print / PDF", "file-text", "small")}</div><div class="heatGrid">${seed.map((m, n) => `<div class="heatRow"><strong>${city(n)}</strong>${m.load.map(({ count, limit, percent }, j) => `<button class="heatCell ${heatTone(percent)}" data-action="heatZone:${n}_${j}" title="${percent}% of example capacity"><small>${displayZone(n, zones[j])}</small><b>${count} / ${limit}</b></button>`).join("")}</div>`).join("")}</div><p class="caption">Assets / illustrative capacity · Amber starts at 75% and red at 100%. Select a zone to inspect its inventory.</p></section>
 <div class="netSplit"><section class="card"><div class="cardTitle"><h2>Environmental review</h2></div>${seed.map((m, n) => `<div class="climateLine">${btn("envSite:" + n, city(n), "", "link")}${badge(m.warning, statusColor(m.warning))}<small>${m.model ? "kNN " + m.model.value.toFixed(2) + " / " + m.model.limit.toFixed(2) : "Awaiting baseline"}</small></div>`).join("")}<p class="caption">Each pair is compared with its five nearest historical neighbours. Scores above the displayed baseline warrant review. Limit checks run separately.</p></section>
 <section class="card"><div class="cardTitle"><h2>Scan volume</h2></div><div class="forecast"><strong>${fc.enough ? fc.estimate : "—"}</strong> scans expected next hour<div class="bars">${fc.counts.map((c, j) => `<span style="height:${Math.max(2, (100 * c) / Math.max(1, ...fc.counts))}%" title="${12 - j}h ago · ${c} scans"><b>${c}</b></span>`).join("")}</div><small>Last 12 complete hours · All sites</small><p class="caption">Weighted average of the last three hourly counts. ${fc.enough ? "Mean absolute error over nine earlier predictions was " + fc.mae + " scans." : "Waiting for twelve hours of data."} Includes generated history. Inactive sites can lower the estimate.</p></div></section></div>`;
}
function netDownload(history) {
  const rows = history
    ? [
        [
          "Tag",
          "From",
          "To",
          "Requested",
          "Sender",
          "Status",
          "Receiver",
          "Closed",
        ],
        ...ledger.map((m) => [
          m.id,
          city(m.from),
          city(m.to),
          new Date(m.t).toISOString(),
          m.employee,
          m.status,
          m.receiver || "",
          m.closed ? new Date(m.closed).toISOString() : "",
        ]),
      ]
    : [
        [
          "Tag",
          "Name",
          "City",
          "Zone",
          "Owner",
          "State",
          "Review",
          "Inspection date",
          "Source",
        ],
        ...findAll(
          sites(),
          netTab === "stock" ? netQuery : "",
          netTab === "stock" ? netFilter : "",
          now,
        ).map(({ a, n, place, owner, warnings }) => [
          a.id,
          a.name,
          city(n),
          place,
          owner,
          a.state,
          warnings.join(" / "),
          a.service ? fmtDate(a.service) : "",
          "Simulation",
        ]),
      ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = history ? "rfid-demo-transfers.csv" : "rfid-demo-network.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function netError(err) {
  if (!dialog.open) return toast(err.message, true);
  let msg = dialog.querySelector(".netError");
  if (!msg) {
    msg = document.createElement("p");
    msg.setAttribute("role", "alert");
    msg.className = "netError";
    dialog.querySelector(".inside").prepend(msg);
  }
  msg.textContent = err.message;
}
function stopCamera() {
  cancelAnimationFrame(camFrame);
  camStream?.getTracks().forEach((t) => t.stop());
  camStream = null;
}
async function scanCode() {
  pop(
    "Scan an asset label",
    '<form id="manualCode"><label>Asset tag<input name="tag" autocomplete="off" required maxlength="64" placeholder="Type or scan a tag ID"></label><button class="primary">Find asset</button></form><p id="cameraNote">Requesting your camera for QR and barcode recognition. Video stays on this device.</p><video muted playsinline id="cameraFeed"></video>',
  );
  const video = $("#cameraFeed"),
    note = $("#cameraNote");
  try {
    if (!window.BarcodeDetector || !navigator.mediaDevices?.getUserMedia)
      throw Error();
    const detector = new BarcodeDetector();
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    if (!video.isConnected || !dialog.open) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    camStream = stream;
    video.srcObject = stream;
    await video.play();
    note.textContent = "Point the camera at a label containing the asset ID.";
    const frame = async () => {
      if (!dialog.open || !video.isConnected || camStream !== stream) return;
      try {
        const [hit] = await detector.detect(video);
        if (!dialog.open || camStream !== stream) return;
        if (hit?.rawValue) return useCode(hit.rawValue);
      } catch {
        stopCamera();
        note.textContent = "Camera decoding failed. Type the ID above.";
        return;
      }
      camFrame = requestAnimationFrame(frame);
    };
    frame();
  } catch {
    stopCamera();
    note.textContent =
      "Camera scanning is unavailable. Enter an ID or use a USB barcode reader.";
  }
}
function useCode(v) {
  stopCamera();
  dialog.close();
  netTab = "stock";
  netFilter = "";
  netQuery = v.trim().slice(0, 64);
  netPage = 0;
  render();
}
dialog.addEventListener("close", stopCamera);
window.addEventListener("pagehide", stopCamera);
document.addEventListener("input", (e) => {
  if (e.target.id === "netSearch") {
    netQuery = e.target.value;
    netPage = 0;
    netUpdate();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "netFilter") {
    netFilter = e.target.value;
    netPage = 0;
    netUpdate();
  }
  if (e.target.id === "sourceSite") fillTags(+e.target.value, "");
});

const pages = {
  cameras: cameraPage,
  install: appPage,
  network,
  warehouse: floorView,
  overview,
  inventory: list,
  history: list,
  alerts: list,
  environment,
  reader,
  reports,
  settings,
};
function render() {
  if ($("#camPanel")) closeMonitor();
  ensureFloor();
  top();
  $("#content").innerHTML = heading() + pages[page]();
  mobileBar(page, i);
  if (page === "cameras") {
    mountMonitor();
    monitorStats();
  }
  clock();
  draw();
  scene();
}
function pop(title, content) {
  dialog.classList.remove("wide");
  dialog.scrollTop = 0;
  dialog.innerHTML =
    '<div class="cardTitle"><h2>' +
    esc(title) +
    "</h2>" +
    iconBtn("close", "Close", "x") +
    '</div><div class="inside">' +
    content +
    "</div>";
  if (!dialog.open) dialog.showModal();
}
const scenarios = {
  normal: "Normal readings",
  hot: "High temperature",
  wet: "High humidity",
  critical: "Both limits exceeded",
  invalid: "Invalid sensor",
  offline: "Reader disconnected",
  paused: "Pause simulation",
};
function controls() {
  let local = ["localhost", "127.0.0.1"].includes(location.hostname);
  pop(
    "Data sources",
    `<div class="actions">${btn("demo", "Demo", "flask-conical", isDemo() ? "primary" : "")}${btn("replay", "Replay", "history", isReplay() ? "primary" : "")}${btn("live", "Hardware", "cable", isLive() ? "primary" : "")}</div>
 ${
   isDemo()
     ? `<h3>Demo controls</h3><p>Simulated scans approximately every 25 seconds. Readings update every 5 seconds. Sustained limits trigger after ${db.limits.duration} seconds.</p><div class="choice">${Object.entries(
         scenarios,
       )
         .map(([k, v]) =>
           btn("scenario:" + k, v, "", db.scenario === k ? "chosen" : ""),
         )
         .join(
           "",
         )}${btn("miss", "Miss a scheduled scan")}${btn("duplicate", "Repeat same scan")}${btn("unknown", "Scan unknown tag")}</div>`
     : isReplay()
       ? "<h3>Synthetic replay</h3><p>Step through seven saved events in replay.json. Replay time follows the file timestamps.</p>" +
         btn("step", "Next event", "play", "primary")
       : "<p>" + esc(connection) + "</p>"
 }
 <p>${local ? "Hardware connects only to the gateway on this computer." : "Hardware data stays private. Use the local gateway in the project ZIP to connect an ESP32."}</p>`,
  );
}
function scanForm() {
  if (!isDemo() || !active())
    return toast("Resume the demo reader from Demo controls first.", true);
  pop(
    "Simulate scan",
    `<form id="scan"><label>Asset<select name="assetId">${db.assets.map((a) => `<option value="${a.id}">${esc(a.name)} · ${a.id}</option>`).join("")}</select></label><label>Station<select name="reader">${options(db.readerNames || readers)}</select></label><p>A scan records an observation. Change inventory status separately from the asset details.</p><button class="primary">${i("scan-line")} Scan asset</button></form>`,
  );
}
function assetForm(id) {
  const a = asset(id);
  const regional = isDemo() && facility;
  const alias = (n) =>
    regional
      ? facilityInfo().code + "-" + String(n).padStart(4, "0")
      : fmtID(n);
  let num = (regional ? 1 : 1001) + db.assets.length;
  const used = isDemo()
    ? new Set(sites().flatMap((s) => s.assets.map((x) => x.id)))
    : new Set(db.assets.map((x) => x.id));
  while (used.has(alias(num))) num++;
  const code = a?.id || id || alias(num);
  if (isDemo()) return setupForm(a, code, id);
  pop(
    a ? "Edit asset" : "Add asset",
    `<form id="asset" data-id="${esc(a?.id || "")}">${field("name", "Asset name", a?.name || "", 'maxlength="60"')}${field("id", "Asset ID or private alias", code, 'pattern="[A-Za-z0-9_\\-]{3,32}" maxlength="32" ' + (id ? "readonly" : ""))}${field("category", "Category", a?.category || "Equipment", 'maxlength="32"')}${isDemo() ? '<label>Next service (optional)<input type="date" name="service" value="' + (a?.service ? fmtDate(a.service) : "") + '"></label>' : ""}<small>Use an alias only. Never enter a raw tag UID or personal information.</small><button class="primary">Save asset</button></form>`,
  );
}
function detail(id) {
  let a = asset(id),
    logs = db.events.filter((e) => e.id === id),
    e = logs.find((e) => e.kind === "Scan");
  pop(
    a?.name || "Unknown tag",
    pair("Asset ID", id) +
      pair("Category", a?.category || "Unregistered") +
      pair("Inventory", a?.state || "Unknown") +
      (a && isDemo()
        ? pair("Warehouse", facilityInfo().city + " · " + labelZone(zone(a))) +
          pair("Assigned to", person(a.owner)?.name || "Unassigned") +
          pair("Condition", a.condition || "Good") +
          (a.model ? pair("Model", a.model) : "") +
          (a.serial ? pair("Serial alias", a.serial) : "") +
          (a.owner
            ? `<div class="actions">${btn("hand:" + id, "Reassign", "", "small")}${btn("renew:" + id, "Extend date", "", "small")}</div>`
            : "") +
          (a.due ? pair("Due", day(a.due)) : "") +
          (a.flex
            ? pair(
                "Last flex test",
                a.flex.pressure + "% · " + a.flex.bend + "°",
              )
            : "") +
          (a.service ? pair("Service due", day(a.service)) : "") +
          btn("visit:" + id, "Open in warehouse", "layers", "small")
        : "") +
      pair("Last scan", e ? day(e.t) + " · " + time(e.t) : "Never") +
      pair(
        "Observation",
        e && active() && now - e.t < 1500 ? "Recent scan" : "Unknown",
      ) +
      (isReplay()
        ? ""
        : '<div class="actions">' +
          btn("edit:" + id, a ? "Edit asset" : "Register asset", "pencil") +
          (a
            ? btn(
                "change:" + id,
                a.state === "Available"
                  ? isDemo() && held(a)
                    ? "Review hold"
                    : "Check out"
                  : "Check in",
                "arrow-right-left",
                "primary",
              )
            : "") +
          "</div>") +
      (isDemo() && a
        ? '<div class="actions">' +
          btn("inspect:" + id, "Record inspection", "wrench", "small") +
          "</div>" +
          (a.inspections?.length
            ? "<h3>Inspection history</h3>" +
              a.inspections
                .map((m) =>
                  pair(
                    esc(m.check) + " · " + esc(m.outcome),
                    m.badge + " · " + day(m.t) + " · " + time(m.t),
                  ),
                )
                .join("")
            : "") +
          custodyHistory(a)
        : "") +
      "<h3>Event timeline</h3>" +
      (logs
        .slice(0, 40)
        .map((e) =>
          pair(
            e.kind + " · " + esc(isDemo() ? labelZone(e.reader) : e.reader),
            day(e.t) + " · " + time(e.t),
          ),
        )
        .join("") || blank("No observations yet")),
  );
}
function getRows(k) {
  let heading, rows;
  if (k === "checks" && isDemo()) {
    heading = [
      "UTC",
      "Asset",
      "Inspector",
      "Check",
      "Outcome",
      "Next inspection",
    ];
    rows = allChecks().map(({ a, m }) => [
      new Date(m.t).toISOString(),
      a.id,
      m.badge,
      m.check,
      m.outcome,
      fmtDate(m.due),
    ]);
  } else if (k === "custody" && isDemo()) {
    heading = [
      "UTC",
      "Asset",
      "Action",
      "Previous badge",
      "New badge",
      "Due UTC",
    ];
    rows = db.assets
      .flatMap((a) =>
        (a.custody || []).map((m) => [
          new Date(m.t).toISOString(),
          a.id,
          m.action,
          m.from,
          m.to,
          m.due ? new Date(m.due).toISOString() : "",
        ]),
      )
      .sort((a, b) => b[0].localeCompare(a[0]));
  } else if ((k === "counts" || k.startsWith("count-")) && isDemo()) {
    heading = [
      "UTC",
      "Counter",
      "Count zone",
      "RFID alias",
      "Item",
      "Registered site",
      "Registered zone",
      "Result",
      "Reads",
    ];
    rows = (
      k === "counts" ? db.counts || [] : [db.counts[+k.slice(6)]]
    ).flatMap((c) =>
      c.rows.map((r) => [
        new Date(c.t).toISOString(),
        c.badge,
        labelZone(c.area),
        r.id,
        r.name,
        r.site,
        r.place,
        r.status,
        r.hits,
      ]),
    );
  } else if (k === "moves" && isDemo()) {
    heading = [
      "UTC",
      "Asset",
      "From",
      "Requested",
      "Badge",
      "Allowed",
      "Reason",
      "Probability",
    ];
    rows = db.floor.moves.map((m) => [
      new Date(m.t).toISOString(),
      m.id,
      labelZone(m.from),
      labelZone(m.to),
      m.badge,
      m.ok,
      m.reason,
      m.score,
    ]);
  } else if (k === "inventory") {
    heading = [
      "ID",
      "Asset",
      "Category",
      "Status",
      ...(isDemo()
        ? [
            "Zone",
            "Assignee",
            "Due",
            "Service due",
            "Pressure %",
            "Bend °",
            "Model",
            "Serial alias",
            "Condition",
            "Employee",
          ]
        : []),
    ];
    rows = (page === k ? filtered() : db.assets).map((a) => [
      a.id,
      a.name,
      a.category,
      a.state,
      ...(isDemo()
        ? [
            labelZone(zone(a)),
            a.owner,
            a.due ? fmtDate(a.due) : "",
            a.service ? fmtDate(a.service) : "",
            a.flex?.pressure,
            a.flex?.bend,
            a.model,
            a.serial,
            a.condition || "Good",
            person(a.owner)?.name,
          ]
        : []),
    ]);
  } else if (k === "environment") {
    heading = ["Time UTC", "Celsius", "Humidity %", "Valid", "Robust score"];
    rows = db.readings
      .filter((x) => page !== k || now - x.t <= range * 3600000)
      .map((x) => [
        new Date(x.t).toISOString(),
        x.c,
        x.rh,
        x.valid,
        x.score?.score,
      ]);
  } else if (k === "alerts") {
    heading = ["Time UTC", "Alert", "Reason", "Acknowledged UTC", "End UTC"];
    rows = (page === k ? filtered() : db.alerts).map((x) => [
      new Date(x.t).toISOString(),
      titles[x.key],
      x.reason,
      x.ack ? new Date(x.ack).toISOString() : "",
      x.end ? new Date(x.end).toISOString() : "",
    ]);
  } else if (k === "audit") {
    heading = ["Time UTC", "Change"];
    rows = db.audit.map((x) => [new Date(x.t).toISOString(), x.entry]);
  } else {
    heading = ["Time UTC", "ID", "Asset", "Event", "Station", "Event ID"];
    rows = (page === "history" ? filtered() : db.events).map((e) => [
      new Date(e.t).toISOString(),
      e.id,
      asset(e.id)?.name || "Unknown tag",
      e.kind,
      isDemo() ? labelZone(e.reader) : e.reader,
      e.eventId,
    ]);
  }
  return [
    ["Source", ...heading],
    ...rows.map((r) => [
      isLive()
        ? "LOCAL GATEWAY"
        : mode.toUpperCase() +
          " SYNTHETIC" +
          (isDemo() ? " " + facilityInfo().code : ""),
      ...r,
    ]),
  ];
}
function download(key) {
  let a = document.createElement("a");
  let rows = getRows(key);
  a.download =
    "rfid-" +
    mode +
    "-" +
    (isDemo() ? facilityInfo().code + "-" : "") +
    key +
    ".csv";
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast("Exported " + (rows.length - 1) + " records");
}
let cursor = 0;
async function poll() {
  if (lock || !isLive()) return;
  lock = true;
  let key = token,
    seq = db.seq;
  try {
    let resp = await fetch("/api/v1/events?after=" + cursor, {
      headers: { Authorization: "Bearer " + key },
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok)
      throw Error(
        resp.status === 401
          ? "Access denied. Reconnect with the local viewer key."
          : "Gateway unavailable.",
      );
    let batch = await resp.json();
    if (!isLive() || key !== token) return;
    now = Date.now();
    for (let p of batch.events) {
      if (p.seq <= cursor) continue;
      cursor = p.seq;
      db.clock = p.clock;
      db.device = p.device;
      connection =
        p.device + " · " + (p.clock === "RTC" ? "RTC " + p.at : "server time");
      if (db.last && p.received - db.last > 20000) db.since = {};
      sample(db, { t: p.received, c: p.c, rh: p.rh, valid: p.valid });
      if (p.type === "scan")
        observe(db, p.alias, p.received, "Scan", p.device, p.event_id);
    }
    lastError = "";
    tick(db, now);
    announce(seq);
  } catch (err) {
    if (isLive() && key === token) {
      lastError = err.message.startsWith("Access")
        ? err.message
        : "Gateway unreachable. Check the local service.";
      addAlert(db, "offline", now, lastError);
      db.since = {};
      announce(seq);
    }
  } finally {
    lock = false;
    if (isLive()) refresh();
  }
}
function step() {
  if (idx === replay.length) {
    db = createStore(0, false);
    db.assets = createStore().assets.slice(0, 4);
    idx = 0;
  }
  let event = replay[idx++];
  now = Date.parse(event.t);
  sample(db, { ...event, t: now, valid: event.c !== null });
  if (event.id) observe(db, event.id, now);
}
async function changeMode(next) {
  if (next === "replay") {
    try {
      replay = await (await fetch("./replay.json")).json();
    } catch {
      return toast("Could not load replay.json", true);
    }
  }
  if (
    next === "live" &&
    !["localhost", "127.0.0.1"].includes(location.hostname)
  )
    return pop(
      "Connect private hardware",
      "<p>Run the local gateway in the project ZIP, open its dashboard on localhost and enter your viewer key there. Public sessions accept no hardware data.</p>" +
        btn("controls", "Data sources", "cable"),
    );
  if (next === "live" && (!token || lastError))
    return pop(
      "Local viewer sign-in",
      '<form id="login">' +
        field(
          "token",
          "Local viewer key",
          "",
          'type="password" minlength="32" autocomplete="off"',
        ) +
        '<button class="primary">Connect gateway</button></form>',
    );
  save();
  mode = next;
  cursor = 0;
  now = Date.now();
  lastError = "";
  if (!isLive()) token = "";
  if (isDemo()) {
    db = readDemo();
    if (!["paused", "offline"].includes(db.scenario)) demoStep(db, now);
  }
  if (isReplay()) {
    idx = replay.length;
    step();
  }
  if (isLive()) {
    db = createStore(0, false);
    db.assets = read("localAssets") || [];
    db.audit = read("localAudit") || [];
    db.limits = read("localLimits") || { ...defaults };
    connection = "Awaiting packets";
    poll();
  }
  dialog.close();
  go("overview");
  toast(
    isDemo()
      ? "Demo resumed"
      : isReplay()
        ? "Replay ready · use Next event"
        : "Local mode selected",
  );
}
function refresh() {
  if (page === "cameras" || page === "install") {
    if (!dialog.open && !document.body.classList.contains("menu")) top();
    return;
  }
  if (page === "network") {
    if (
      isDemo() &&
      netTab !== "stock" &&
      !dialog.open &&
      !document.body.classList.contains("menu") &&
      !document.activeElement.closest("button") &&
      !$(".heatGrid")?.scrollLeft
    )
      render();
    return;
  }
  if (page === "warehouse") {
    if (!dialog.open && !document.body.classList.contains("menu")) {
      const bell = $(".bell b");
      if (bell) bell.textContent = openAlerts().length;
      else if (openAlerts().length) top();
    }
    return;
  }
  if (
    dialog.open ||
    document.activeElement.matches("input,select,textarea") ||
    page === "settings"
  )
    return;
  if (["alerts", "history", "inventory"].includes(page)) {
    if (
      !offset &&
      !query &&
      !$(".tableWrap")?.scrollLeft &&
      !$("#results").contains(document.activeElement)
    )
      $("#results").innerHTML = results();

    top();
    return;
  }
  if (page !== "reports") {
    const scroll = $(".tableWrap")?.scrollLeft || 0;
    const focus = document.activeElement?.dataset.action;
    render();
    if (scroll && $(".tableWrap")) $(".tableWrap").scrollLeft = scroll;
    if (focus)
      document
        .querySelector('[data-action="' + CSS.escape(focus) + '"]')
        ?.focus({ preventScroll: true });
  }
}
function finish(msg, seq = db.seq) {
  save();
  dialog.close();
  render();
  if (msg) toast(msg);
  announce(seq);
}
document.addEventListener("click", async (e) => {
  let b = e.target.closest("[data-action]");
  if (!b) return;
  let [act, arg] = b.dataset.action.split(":");
  let seq = db.seq;
  if (!isReplay()) now = Date.now();
  switch (act) {
    case "showTag": {
      if (!isDemo())
        return toast("Switch to Demo mode to locate example tags.", true);
      const { id } = stations[+arg];
      const n = sites().findIndex((s) => s.assets.some((a) => a.id === id));
      if (n < 0)
        return toast("This demo asset is not in the current inventory.", true);
      switchFacility(n);
      view = startView();
      view.tags = true;
      visitAsset(id);
      break;
    }
    case "metric":
      netPage = 0;
      netQuery = "";
      netTab = arg === "4" ? "moves" : "stock";
      netFilter = ["", "available", "loan", "attention", ""][+arg] || "";
      render();
      break;
    case "netTab":
      netTab = arg;
      netPage = 0;
      netQuery = "";
      netFilter = "";
      render();
      break;
    case "netNext":
      netPage++;
      netUpdate();
      break;
    case "netBack":
      netPage = Math.max(0, netPage - 1);
      netUpdate();
      break;
    case "campus":
    case "envSite": {
      switchFacility(+arg);
      const next = act === "campus" ? "warehouse" : "environment";
      location.hash =
        next === "warehouse" ? "floor-" + facilityInfo().code : next;
      go(next);
      break;
    }
    case "inspectTag":
      inspectTag(arg);
      break;
    case "locate":
    case "heatZone": {
      const [n, id] = tagRef(arg);
      switchFacility(n);
      if (act === "locate") {
        view = startView();
        view.tags = true;
        visitAsset(id);
      } else {
        go("warehouse");
        history.replaceState(null, "", "#warehouse");
        zoneFilter = zones[+id];
        zoneStock();
      }
      break;
    }
    case "scanCode":
      scanCode();
      break;
    case "dispatch":
      dispatchForm(arg);
      break;
    case "receipt":
      reviewMove(+arg);
      break;
    case "cancelNet":
      try {
        changeLedger((l, r) => settle(l, r[+arg], null, now, true));
        dialog.close();
        render();
        toast("Request cancelled");
      } catch (e) {
        netError(e);
      }
      break;
    case "netCsv":
    case "netHistory":
      netDownload(act === "netHistory");
      break;
    case "tab":
      panel = arg;
      render();
      break;
    case "zone":
      if (zones[+arg] === zone(current()))
        return toast("This asset is already here.");
      panel = "move";
      motion = null;
      destination = zones[+arg];
      render();
      break;
    case "dockCam": {
      if ($(".enlarged")) $(".scene").classList.remove("enlarged");
      const task = $(".floorGrid .task");
      if (!$(".floorCam")) {
        task.hidden = true;
        task.insertAdjacentHTML("afterend", floorCamera());
        scene();
      }
      if (innerWidth < 1000) $(".floorCam").scrollIntoView({ block: "start" });
      break;
    }
    case "dismissCam":
      closeMonitor();
      $(".floorCam").remove();
      $(".floorGrid .task").hidden = false;
      scene();
      if (innerWidth < 1000) $(".crewTools").scrollIntoView({ block: "start" });
      break;
    case "crewPause":
      if (view.selectWorkers) {
        view = startView();
        render();
        break;
      }
      toggleCrew();
      b.textContent = crewPaused() ? "Resume crew" : "Pause crew";
      scene();
      break;
    case "crewWide":
      if (view.selectWorkers) {
        view = startView();
        render();
        break;
      }
      view = startView();
      scene();
      break;
    case "crewFocus": {
      const floor = $("#floor");
      view = crewView(floor.clientWidth, floor.clientHeight, facility, "work");
      scene();
      break;
    }
    case "site":
      history.replaceState(null, "", "#floor-" + facilities[+arg].code);
      switchFacility(+arg);
      break;
    case "example": {
      const target =
        db.assets.find(
          (v) =>
            v.id === (facility ? facilityInfo().code + "-0002" : "AST-1002"),
        ) || db.assets[0];
      panel = "move";
      selected = target.id;
      operator = target.owner || "E-104";
      destination =
        [
          "Dispatch",
          "Service",
          "Electronics",
          "Electronics",
          "Dispatch",
          "Electronics",
        ][facility] ||
        (facility === 6 ? "Service" : facility === 9 ? "Service" : "Dispatch");
      if (zone(target) === destination) destination = "Storage";
      view = startView();
      motion = null;
      render();
      toast(
        target.name +
          " selected · " +
          (zone(target) === "Exit gate"
            ? "Return this item to restart."
            : facilityInfo().prompt),
      );
      break;
    }
    case "stock":
      zoneStock();
      break;
    case "focus": {
      const z = zones[+arg];
      zoneFilter = z;
      zoneStock();
      break;
    }
    case "heat":
    case "tags":
    case "night":
      view[act] = !view[act];
      if (act === "tags" && view.tags) view.heat = false;
      if (act === "heat" && view.heat) {
        view.tags = false;
        view.labels = true;
      }
      scene();
      break;
    case "turn":
      view.angle += Math.PI / 4;
      scene();
      break;
    case "home":
      view = startView();
      scene();
      break;
    case "plus":
    case "minus":
      view.zoom = Math.min(
        3.5,
        Math.max(0.72, view.zoom * (act === "plus" ? 1.23 : 1 / 1.23)),
      );
      scene();
      break;
    case "pan":
      view.pan = !view.pan;
      scene();
      break;
    case "markers":
      view.labels = view.tags || !view.labels;
      view.tags = false;
      scene();
      break;
    case "enlarge":
      if ($(".floorCam")) {
        closeMonitor();
        $(".floorCam").remove();
        $(".floorGrid .task").hidden = false;
      }
      $(".scene").classList.toggle("enlarged");
      scene();
      break;
    case "pose":
      pop(
        "Camera views",
        '<div class="choice">' +
          [
            "Overview",
            "Top down",
            "Aisle view",
            "Reverse angle",
            "Selected asset",
            "Destination",
          ]
            .map((p, j) => btn("camera:" + j, p, "camera"))
            .join("") +
          "</div><p>Drag to orbit the scene. Select Pan mode to move the camera sideways. Double-click the floor to reset.</p>",
      );
      break;
    case "camera": {
      view = startView();
      if (arg === "1") {
        view.angle = 0;
        view.pitch = 1.51;
      }
      if (arg === "2") {
        view.pitch = 0.21;
        view.angle = 0.08;
        view.zoom = 1.03;
      }
      if (arg === "3") view.angle += Math.PI;
      if (+arg >= 4) {
        view.zoom = 2.23;
        view.pitch = 0.63;
        view.angle = 0.17;
        const loc =
          centers[zones.indexOf(arg === "4" ? zone(current()) : destination)];
        const el = $("#floor"),
          w = el.clientWidth,
          h = el.clientHeight;
        const [x, y] = perspective(w, h, view).project([...loc, 1.25]);
        view.x = 0.5 - x / w;
        view.y = 0.5 - y / h;
      }
      dialog.close();
      scene();
      break;
    }
    case "count":
      return countPanel();
    case "exampleCount":
    case "cleanCount":
    case "clearCount":
      return countExample(act);
    case "reviewCount":
      return countReview(+arg);
    case "serviceDesk":
      return servicePanel();
    case "inspect":
      return inspectionForm(asset(arg));
    case "exportsDesk":
      return equipmentReports();
    case "hand":
      assignment(asset(arg));
      break;
    case "renew":
      assignment(asset(arg), asset(arg).owner, true);
      break;
    case "bring":
      returnForm(asset(arg));
      break;
    case "chooseWorker": {
      const enable = !view.selectWorkers;
      view = startView();
      view.selectWorkers = enable;
      view.labels = !enable;
      if (enable) view.frozenAt = performance.now();
      render();
      if (enable && innerWidth < 1000)
        $("#floor").scrollIntoView({ block: "center" });
      break;
    }
    case "selectWorker": {
      const a = current();
      if (arg === a.owner) detail(a.id);
      else assignment(a, arg);
      break;
    }
    case "loanFilter":
      filter = arg;
      offset = 0;
      query = "";
      render();
      break;
    case "custody":
      if (current().state === "Available") assignment(current());
      else returnForm(current());
      break;
    case "transfer":
      moveAction();
      break;
    case "roster":
      roster();
      break;
    case "movement":
      movement(arg || "");
      break;
    case "print":
      window.print();
      break;
    case "gateDemo":
      moveAction(true);
      break;
    case "team":
      await teamPanel();
      break;
    case "teamSend":
      await teamPanel("submit", +arg);
      break;
    case "teamApprove":
      await teamPanel("approve", +arg);
      break;
    case "teamClear":
      pop(
        "Clear shared summary?",
        "<p>Only the aggregate counts for this facility will be removed.</p>" +
          btn("confirmClear:" + arg, "Clear summary"),
      );
      break;
    case "confirmClear":
      await teamPanel("clear", +arg);
      break;
    case "cloud":
      cloudPanel();
      break;
    case "backup":
      cloudSave();
      break;
    case "restore":
      cloudRestore();
      break;
    case "confirmRestore":
      loadBackup();
      break;
    case "mail":
      toggleMail();
      break;
    case "visit":
      visitAsset(arg);
      break;
    case "normalLoad":
    case "load":
      for (let el of document.querySelectorAll("#flexTest input")) {
        el.value =
          act === "normalLoad"
            ? el.name === "pressure"
              ? 22
              : 8
            : el.name === "pressure"
              ? 86
              : 48;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
      break;
    case "go":
      if (dialog.open) dialog.close();
      location.hash = arg;
      go(arg);
      break;
    case "menu":
      document.body.classList.toggle("menu");
      $("#veil").hidden = !document.body.classList.contains("menu");
      break;
    case "about":
      pop(
        "RFID Asset Monitor",
        "<h3>IoT-Enabled Real-Time Asset Monitoring System Using RFID and Flexible Sensors</h3><p>Electronics and Communication Engineering · JAIN (Deemed-to-be) University · 2025–2026</p><p>An academic team project by Jayanth K C and teammates. Full credits appear in the original project report.</p><h3>Software demonstration</h3><p>The reader illustration represents the MFRC522 module. The display highlights each tag for 1.5 seconds after a scan. Its alias stays visible until the next scan. A scan alone cannot establish authorization or custody.</p><p>Demo readings and inventory are synthetic. A compatible private gateway is required for hardware readings. Flexible pressure sensing remains future work.</p>",
      );
      break;
    case "close":
      dialog.close();
      break;
    case "controls":
      controls();
      break;
    case "theme": {
      let theme =
        document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      write("theme", theme);
      document.documentElement.dataset.theme = theme;
      top();
      draw();
      break;
    }
    case "simulate":
      scanForm();
      break;
    case "detail":
      detail(arg);
      break;
    case "edit":
      assetForm(arg);
      break;
    case "register":
      assetForm();
      break;
    case "change": {
      let a = asset(arg);
      let kind = a.state === "Available" ? "Check-out" : "Check-in";
      if (isDemo()) {
        if (kind === "Check-out") {
          assignment(a);
          break;
        }
        returnForm(a);
        break;
      } else observe(db, arg, now, kind, "Manual");
      audit(kind + " · " + arg);
      finish(kind + " recorded");
      break;
    }
    case "range":
      range = +arg;
      render();
      break;
    case "available":
    case "out":
      location.hash = "inventory";
      go("inventory");
      filter = act === "out" ? "Checked out" : "Available";
      render();
      break;
    case "prev":
    case "next":
      offset += act === "prev" ? -10 : 10;
      $("#results").innerHTML = results();
      break;
    case "ack":
    case "ackAll":
      for (const a of openAlerts())
        if (act === "ackAll" || +arg === a.id) {
          a.ack = now;
          audit("Acknowledged · " + titles[a.key]);
        }
      finish("Acknowledgement recorded");
      break;
    case "alert": {
      let a = db.alerts.find((a) => a.id === +arg);
      pop(
        titles[a.key],
        "<p>" +
          esc(a.reason) +
          "</p>" +
          pair("Observed", day(a.t) + " · " + time(a.t)) +
          pair(
            "Condition",
            a.end === a.t ? "Recorded event" : a.end ? "Recovered" : "Ongoing",
          ) +
          pair("Duration", elapsed(Math.round(((a.end || now) - a.t) / 1000))) +
          "<p>" +
          ({
            stock:
              "Review recent counts in Inventory → Stocktake. Recheck unexpected and unseen tags before moving any equipment.",
            gate: "Check the employee badge, assignment, inspection status and return date. Review the movement log before trying again.",
            route:
              "Compare the movement with the planned dispatch route. An unusual route alone does not indicate misuse.",
            late: "Check the assignment with the employee and record the return at Receiving.",
            strain:
              "Inspect the equipment and its packaging. In this simulation a normal pressure and bend reading clears the hold.",
            service:
              "Use Inventory → Inspections to record the result and next inspection date.",
            offline: "Check the USB cable and gateway heartbeat.",
            missing:
              "Check the scheduled scan with the operator. A missed scan does not prove a missing item.",
            invalid: "Check the sensor model and its wiring.",
          }[a.key] ||
            "Check the sensor against a reference and inspect the surrounding conditions. Ambient readings cannot establish asset damage.") +
          "</p>" +
          (a.ack
            ? badge("Acknowledged", "teal")
            : btn("ack:" + a.id, "Acknowledge", "check", "primary")),
      );
      break;
    }
    case "demo":
    case "replay":
    case "live":
      await changeMode(act);
      break;
    case "step":
      step();
      finish(
        idx === replay.length
          ? "Replay finished. Next event restarts it."
          : "Event " + idx + " of " + replay.length,
        seq,
      );
      break;
    case "scenario":
    case "normal":
      db.scenario = arg || "normal";
      db.miss = null;
      db.since = {};
      resolve(db, "missing", now);
      if (db.scenario === "offline")
        addAlert(db, "offline", now, "The demo reader was disconnected.");
      else if (db.scenario !== "paused") demoStep(db, now);
      finish(scenarios[db.scenario], seq);
      break;
    case "miss":
      db.scenario = "normal";
      db.miss = now;
      demoStep(db, now);
      finish("Missed scan recorded", seq);
      break;
    case "duplicate":
    case "unknown": {
      db.scenario = "normal";
      sample(db, {
        t: now,
        c: +(24.3 + (db.tempOffset || 0)).toFixed(1),
        rh: 51 + (db.humidityOffset || 0),
        valid: true,
      });
      const id =
        act === "unknown"
          ? "TAG-UNASSIGNED"
          : (db.assets[4] || db.assets[0]).id;
      observe(db, id, now);
      if (act === "duplicate") observe(db, id, now);
      finish(
        act === "duplicate"
          ? "Repeated scan suppressed within 1.5 s"
          : "Unregistered tag scanned",
      );
      break;
    }
    case "export":
      download(
        arg ||
          (["inventory", "environment", "alerts"].includes(page)
            ? page
            : "history"),
      );
      break;
    case "notify":
      try {
        let was = notify;
        notify =
          !notify && (await Notification.requestPermission()) === "granted";
        write("notify", notify);
        finish(
          notify
            ? "Desktop alerts enabled"
            : was
              ? "Desktop alerts disabled"
              : "Permission unavailable. In-app alerts remain active.",
        );
      } catch {
        toast("Use in-app alerts in this browser.", true);
      }
      break;
    case "reset":
      pop(
        "Reset demo data?",
        "<p>This resets the selected facility’s demo inventory, readings and alerts. Hardware records are unaffected.</p>" +
          btn("confirmReset", "Reset demo", "rotate-ccw", "primary"),
      );
      break;
    case "confirmReset":
      {
        if (!isDemo()) return;
        const fresh = createFacility(facility);
        prepare(fresh, now);
        const check = sites();
        check[facility] = fresh;
        try {
          validateSites(check);
        } catch (e) {
          return netError(
            Error("Return transferred assets before resetting the source."),
          );
        }
        const incoming = ledger.filter(
          (m) =>
            m.status === "Received" &&
            m.to === facility &&
            asset(m.id) &&
            !fresh.assets.some((a) => a.id === m.id),
        );
        if (
          incoming.length ||
          ledger.some(
            (m) => m.status === "Pending" && [m.from, m.to].includes(facility),
          )
        )
          return netError(
            Error(
              "Return incoming assets and close pending requests before reset.",
            ),
          );
        stores.set(facility, fresh);
        motion = null;
        panel = "move";
        zoneFilter = "";
        if (isDemo()) db = readDemo();
        finish("Demo data reset");
      }
      break;
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  let f = e.target,
    d = Object.fromEntries(new FormData(f));
  let seq = db.seq;
  if (!isReplay()) now = Date.now();
  if (isDemo() && ["countForm", "recordCheck", "selectCheck"].includes(f.id)) {
    if (f.id === "selectCheck") return inspectionForm(asset(d.item));
    try {
      if (f.id === "countForm") {
        if (!d.reads.trim() && !d.empty)
          throw Error("Enter aliases or confirm an empty count.");
        changeLedger((list) =>
          saveCount(list, facility, d.area, d.reads, d.badge, now),
        );
        render();
        countReview(0);
        return;
      }
      const id = f.dataset.id;
      changeLedger((list, log) =>
        inspect(
          list[facility],
          log,
          id,
          { ...d, due: Date.parse(d.due + "T00:00:00") },
          now,
        ),
      );
      render();
      detail(id);
    } catch (err) {
      formError(f, err);
    }
    return;
  }
  if (
    ["receiptForm", "dispatchForm", "manualCode", "maintenance"].includes(f.id)
  ) {
    if (!isDemo()) return;
    if (f.id === "manualCode") return useCode(d.tag);
    try {
      if (f.id === "maintenance") {
        const [n, id] = tagRef(f.dataset.ref);
        changeLedger((list) => {
          const s = list[n],
            a = s.assets.find((a) => a.id === id);
          schedule(s, ledger, a, Date.parse(d.due + "T00:00:00"), now);
          s.audit.unshift({
            t: now,
            entry: "Inspection date set · " + id + " · " + d.due,
          });
        });
        dialog.close();
        render();
        toast("Inspection scheduled");
        return;
      }
      if (f.id === "dispatchForm")
        changeLedger((l, r) =>
          r.unshift(requestMove(l, r, +d.from, +d.to, d.tag, d.employee, now)),
        );
      else
        changeLedger((l, r) => settle(l, r[+f.dataset.row], d.receiver, now));
      motion = null;
      selected = current().id;
      dialog.close();
      netTab = "moves";
      location.hash = "network";
      go("network");
      toast(
        f.id === "dispatchForm"
          ? "Transfer requested"
          : "Receipt confirmed · Inventory updated",
      );
    } catch (err) {
      netError(err);
    }
    return;
  }
  if (f.getAttribute("id") === "configure" && isDemo()) {
    try {
      const fields = {
        ...d,
        service: d.service ? Date.parse(d.service + "T00:00:00") : 0,
      };
      const id = d.id.trim();
      const follow = e.submitter?.value === "assign";
      changeLedger((list, log) => {
        const item = configureAsset(
          list,
          log,
          facility,
          f.dataset.id,
          fields,
          now,
        );
        if (
          follow &&
          (item.stress ||
            item.condition !== "Good" ||
            (item.service && item.service <= now) ||
            zone(item) === "Exit gate")
        )
          throw Error(
            "Save without assigning, then clear the hold or return the asset first.",
          );
      });
      selected = id;
      operator = asset(id).owner || "E-104";
      motion = null;
      query = "";
      offset = 0;
      filter = "All";
      dialog.close();
      render();
      if (follow) assignment(asset(id));
      else toast("Asset saved · " + id);
    } catch (err) {
      formError(f, err);
    }
    return;
  }
  if (f.id === "issue" && isDemo()) {
    const id = f.dataset.id,
      action = f.dataset.mode;
    try {
      changeLedger((list, log) =>
        changeCustody(
          list[facility],
          log,
          id,
          {
            action,
            badge: d.employee,
            due: Date.parse(d.due + "T23:59:59"),
            condition: d.condition,
          },
          now,
        ),
      );
    } catch (err) {
      formError(f, err);
      return;
    }
    selected = id;
    operator = asset(id).owner || "E-104";
    motion = null;
    if (view.selectWorkers) view = startView();
    dialog.close();
    render();
    toast(
      action === "Return"
        ? id + " returned to Receiving"
        : id + " · " + person(operator).name + " · due " + day(asset(id).due),
    );
    return;
  }
  if (f.id === "flexTest") {
    const a = current();
    if (flex(db, a, +d.pressure, +d.bend, now)) {
      audit("Simulated flex sample · " + a.id);
      finish(a.stress ? "Inspection required" : "Reading within limits", seq);
    }
    return;
  }
  if (f.getAttribute("id") === "login") {
    token = d.token;
    lastError = "";
    changeMode("live");
    return;
  }
  if (f.getAttribute("id") === "asset") {
    let id = d.id.trim(),
      a = asset(id);
    if (
      !d.name.trim() ||
      !d.category.trim() ||
      (!f.dataset.id &&
        (a ||
          (isDemo() && sites().some((s) => s.assets.some((x) => x.id === id)))))
    ) {
      let err = f.querySelector("[role=alert]");
      if (!err) {
        err = document.createElement("p");
        err.setAttribute("role", "alert");
        f.prepend(err);
      }
      err.textContent = "Enter a name, category and unused asset ID.";
      return;
    }
    let fields = { id, name: d.name.trim(), category: d.category.trim() };
    if (isDemo())
      fields.service = d.service ? Date.parse(d.service + "T00:00:00") : 0;
    if (a) Object.assign(a, fields);
    else db.assets.unshift({ ...fields, state: "Available", icon: "box" });
    if (isDemo()) reminders(db, now);
    audit((a ? "Edited " : "Added ") + id);
    query = "";
    offset = 0;
    filter = "All";
    finish("Asset saved");
  } else if (f.getAttribute("id") === "limits") {
    db.limits = {
      ...db.limits,
      temp: +d.temp,
      rh: +d.rh,
      duration: +d.duration,
    };
    db.since = {};
    audit("Monitoring limits updated");
    finish("Limits saved");
  } else if (f.getAttribute("id") === "scan") {
    if (!isDemo() || !active()) {
      finish("Reader unavailable. Resume the demo to scan.");
      return;
    }
    let result = observe(db, d.assetId, now, "Scan", d.reader);
    finish(
      result
        ? asset(d.assetId).name + " scanned"
        : "Duplicate suppressed · no new event",
      seq,
    );
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search" || e.target.id === "filter") {
    query = $("#search").value;
    filter = $("#filter").value;
    offset = 0;
    $("#results").innerHTML = results();
    document
      .querySelectorAll(".loanTotals button")
      .forEach((el) =>
        el.setAttribute(
          "aria-pressed",
          el.dataset.action === "loanFilter:" + filter,
        ),
      );
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "inventorySite") {
    switchFacility(Number(e.target.value));
    go("inventory");
    return;
  }
  if (e.target.id === "floorSelect") {
    const n = Number(e.target.value);
    history.replaceState(null, "", "#floor-" + facilities[n].code);
    switchFacility(n);
  }
});
window.onhashchange = () => {
  if (location.hash.slice(1) !== page) go(location.hash.slice(1));
};
$("#top").onclick = (e) => {
  if (e.target.closest("a,button:not([data-action=menu])")) {
    document.body.classList.remove("menu");
    $("#veil").hidden = true;
  }
};
$("#veil").onclick = () => {
  document.body.classList.remove("menu");
  $("#veil").hidden = true;
};
setupOperations();
window.onresize = () => {
  draw();
  scene();
};
document.documentElement.dataset.theme = read("theme") || "light";
if (now - db.last > 20000 && db.scenario !== "paused") {
  db.since = {};
  demoStep(db, now);
}
go(location.hash.slice(1));
save();
setInterval(() => {
  if (!isReplay()) now = Date.now();
  clock();
}, 1000);
setInterval(() => {
  if (!isReplay() && $(".workbench")) {
    now = Date.now();
    updateTap();
  }
}, 100);
setInterval(() => {
  if (isLive()) poll();
  else if (isDemo()) {
    let seq = db.seq;
    now = Date.now();
    for (const site of sites()) {
      if (site.scenario === "paused") continue;
      if (now - site.last > 20000) site.since = {};
      demoStep(site, now);
      reminders(site, now);
    }
    save();
    announce(seq);
    refresh();
  }
}, 5000);
