import { shift } from "./crew.js";
import { localCrew } from "./roster.js";
import { facilities } from "./facilities.js";
import { zones } from "./operations.js";
import { centers } from "./geometry.js";
import { perspective, renderModel, renderCrew } from "./render.js";
export const startView = () => ({
  angle: 0.34,
  pitch: 0.56,
  x: 0,
  y: 0,
  zoom: 1,
  labels: true,
});
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let raf,
  frame,
  finish,
  lastImage,
  crewFrame,
  frozen = null,
  offset = 0;
export const crewPaused = () => frozen !== null;
export function toggleCrew() {
  const time = performance.now();
  if (frozen === null) frozen = time;
  else {
    offset += time - frozen;
    frozen = null;
  }
}
export function crewView(w, h, index, point) {
  const view = {
    ...startView(),
    pitch: 0.35,
    angle: 0.09,
    zoom: 3.44,
    labels: false,
  };
  const focus =
    point === "gate"
      ? [29, 18.35, 1]
      : point === "aisle"
        ? [11.8, 10.1, 1]
        : [17, 7.4, 1.58];
  const [x, y] = perspective(w, h, view).project(focus);
  view.x = 0.5 - x / w;
  view.y = 0.5 - y / h;
  return view;
}
// The animated pallet is a projected overlay. Its path describes an approved
// transfer through the main aisle, not a measured indoor position.
export function pallet(project, x, y) {
  const point = ([u, v, z]) => project([x + u, y + v, z]);
  function polygon(points, fill) {
    const coords = points
      .map((pt) =>
        pt
          .slice(0, 2)
          .map((c) => c.toFixed(2))
          .join(","),
      )
      .join(" ");
    return '<polygon fill="' + fill + '" points="' + coords + '"/>';
  }
  function block(r, b, t, top, front, side) {
    const row = (z) =>
      [
        [-r, -r, z],
        [r, -r, z],
        [r, r, z],
        [-r, r, z],
      ].map(point);
    const base = row(b),
      lid = row(t);
    const walls = base.map((a, i) => {
      const j = (i + 1) % 4;
      return {
        depth: a[2] + base[j][2],
        svg: polygon([a, base[j], lid[j], lid[i]], i % 2 ? side : front),
      };
    });
    return (
      walls
        .sort((a, b) => a.depth - b.depth)
        .map((o) => o.svg)
        .join("") + polygon(lid, top)
    );
  }
  return (
    polygon(
      [
        [-0.69, -0.68, 0],
        [0.93, -0.68, 0],
        [0.93, 0.92, 0],
        [-0.69, 0.92, 0],
      ].map(point),
      "#19242d66",
    ) +
    block(0.79, 0.06, 0.38, "#2987fe", "#0943b3", "#102f70") +
    block(0.63, 0.38, 1.41, "#ffce86", "#d08a3d", "#985423") +
    polygon(
      [
        [-0.1, -0.63, 1.42],
        [0.1, -0.63, 1.42],
        [0.1, 0.63, 1.42],
        [-0.1, 0.63, 1.42],
      ].map(point),
      "#fff1cb",
    )
  );
}
// Compact lift truck in aisle coordinates, drawn in the same perspective as the floor.
export function truck(project, x, y, angle) {
  const ca = Math.cos(angle),
    sa = Math.sin(angle),
    parts = [];
  const pt = (u, v, z) =>
    project([x + ca * u - sa * v, y + sa * u + ca * v, z]);
  function face(points, fill) {
    const depth = points.reduce((s, p) => s + p[2], 0) / points.length;
    parts.push({
      depth,
      svg:
        '<polygon fill="' +
        fill +
        '" points="' +
        points.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ") +
        '"/>',
    });
  }
  function cube(u, v, z, l, w, h, top, front, side) {
    const row = (a) => [
      pt(u, v, a),
      pt(u + l, v, a),
      pt(u + l, v + w, a),
      pt(u, v + w, a),
    ];
    const b = row(z),
      r = row(z + h);
    face(r, top);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      face([b[j], b[k], r[k], r[j]], j % 2 ? side : front);
    }
  }
  const steel = ["#6b8190", "#253347", "#172433"],
    paint = ["#ffd33a", "#ffae0b", "#c57c0e"];
  cube(-1.52, -0.56, 0.2, 1.8, 1.12, 0.53, ...paint);
  cube(-1.48, -0.53, 0.7, 0.65, 1.06, 0.42, ...paint);
  for (const v of [-0.53, 0.46]) {
    for (const u of [-1.18, 0.14])
      cube(u, v, 0.75, 0.085, 0.085, 1.38, ...steel);
    cube(0.32, v, 0.11, 0.14, 0.11, 2.28, ...steel);
    cube(0.34, v, 0.26, 1.22, 0.12, 0.08, ...steel);
  }
  for (const u of [-1.1, 0.01])
    for (const v of [-0.58, 0.58]) {
      const ring = Array.from({ length: 14 }, (_, j) =>
        pt(
          u + 0.315 * Math.sin((j * Math.PI) / 7),
          v,
          0.33 + 0.315 * Math.cos((j * Math.PI) / 7),
        ),
      );
      face(ring, "#101721");
    }
  cube(-1.34, -0.63, 2.03, 1.78, 1.26, 0.15, ...paint);
  cube(-0.91, -0.39, 0.84, 0.27, 0.78, 0.62, ...steel);
  cube(0.49, -0.52, 0.36, 1.03, 1.04, 1.02, "#f9cf94", "#d69454", "#a96b36");
  cube(0.92, -0.53, 0.37, 0.12, 1.06, 1.02, "#ffe6b4", "#f2bb72", "#f2bb72");
  return parts
    .sort((a, b) => a.depth - b.depth)
    .map((o) => o.svg)
    .join("");
}
export function renderFloor(
  host,
  view,
  from,
  to,
  motion,
  index,
  occupancy,
  assets,
  focused,
) {
  cancelAnimationFrame(raf);
  cancelAnimationFrame(frame);
  cancelAnimationFrame(crewFrame);
  clearTimeout(finish);
  const cv = host.querySelector("canvas"),
    c = cv.getContext("2d");
  const w = host.clientWidth,
    h = host.clientHeight;
  if (!w || !h) return;
  const pins = [...host.querySelectorAll(".place")],
    marker = host.querySelector(".beacon");
  const path = host.querySelector(".pathLine"),
    ground = host.querySelector(".pathGlow");
  function paint(fast = false) {
    if (!host.isConnected) return;
    const ratio = fast
      ? Math.min(1, 670 / w)
      : Math.min(2.25, Math.sqrt(2250000 / (w * h)));
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    const key = [
      index,
      view.angle,
      view.pitch,
      view.zoom,
      view.x,
      view.y,
      width,
      height,
    ].join(",");
    const capture = {};
    const pixels =
      !fast && lastImage?.key === key
        ? lastImage.pixels
        : renderModel(index, view, width, height, fast, capture);
    if (!fast)
      lastImage = { key, pixels, depth: capture.depth || lastImage.depth };
    cv.width = width;
    cv.height = height;
    cancelAnimationFrame(crewFrame);
    const workerPins = host.querySelector(".workerPins");
    const stillTime =
      ((frozen ?? view.frozenAt ?? performance.now()) - offset) / 1000;
    workerPins.replaceChildren();
    if (view.selectWorkers && !fast) {
      const workers = localCrew[facilities[index].code],
        projectPin = perspective(w, h, view).project;
      const occupied = [];
      for (const actor of shift(index, stillTime)) {
        const p = workers[actor.id],
          [x, y] = projectPin([
            actor.x,
            actor.y,
            actor.job === "type" ? 2.1 : 2.37,
          ]);
        if (x < 0 || x > w || y < 0 || y > h) continue;
        const pin = document.createElement("button");
        pin.dataset.action = "selectWorker:" + p.id;
        pin.className = "workerPin";
        pin.title = p.name + " · " + p.id + " · " + p.team;
        pin.setAttribute("aria-label", "Choose " + pin.title);
        pin.textContent = String(actor.id + 1).padStart(2, "0");
        const px = clamp(x, 17, w - 17);
        let py = clamp(y - 10, 18, h - 18);
        while (
          py > 40 &&
          occupied.some(
            ([u, v]) => Math.abs(u - px) < 28 && Math.abs(v - py) < 27,
          )
        )
          py -= 28;
        occupied.push([px, py]);
        pin.style.left = px + "px";
        pin.style.top = py + "px";
        workerPins.append(pin);
      }
    }
    if (fast) c.putImageData(new ImageData(pixels, width, height), 0, 0);
    else {
      const depth = lastImage.depth,
        image = c.createImageData(width, height),
        pose = { ...view };
      let previous = -Infinity;
      function drawCrew(ts) {
        if (!host.isConnected) return;
        if (ts - previous >= 49 && !document.hidden) {
          renderCrew(
            pixels,
            depth,
            width,
            height,
            pose,
            index,
            pose.selectWorkers ? stillTime : ((frozen ?? ts) - offset) / 1000,
            image.data,
          );
          c.putImageData(image, 0, 0);
          previous = ts;
        }
        if (!crewPaused() && !pose.selectWorkers)
          crewFrame = requestAnimationFrame(drawCrew);
      }
      drawCrew(performance.now());
    }
    const { project } = perspective(w, h, view);
    host.classList.toggle("night", !!view.night);
    for (const key of ["heat", "night", "tags"])
      host
        .querySelector('[data-action="' + key + '"]')
        .setAttribute("aria-pressed", !!view[key]);
    const layer = host.querySelector(".ambient");
    layer.innerHTML = centers
      .map(([x, y], j) => {
        const poly = [
          [x - 4.88, y - 3.95],
          [x + 4.88, y - 3.95],
          [x + 4.88, y + 3.95],
          [x - 4.88, y + 3.95],
        ]
          .map(([u, v]) => project([u, v, 0.15]).slice(0, 2).join(","))
          .join(" ");
        const pct = occupancy[j].percent,
          fill =
            pct >= 100
              ? "#dc3533"
              : pct >= 75
                ? "#f0a000"
                : pct >= 50
                  ? "#08979d"
                  : "#2680df";
        const [a, b] = project([x, y, 2.4]);
        return (
          (view.heat
            ? '<polygon fill="' +
              fill +
              '" fill-opacity=".38" stroke="' +
              fill +
              '" stroke-width="1.5" points="' +
              poly +
              '"/>'
            : "") +
          (view.night
            ? '<ellipse cx="' +
              a +
              '" cy="' +
              b +
              '" rx="' +
              w * 0.14 +
              '" ry="' +
              h * 0.24 +
              '" fill="url(#pool)"/>'
            : "")
        );
      })
      .join("");
    const stock = host.querySelector(".tagPins");
    stock.replaceChildren();
    if (view.tags) {
      const count = Array(6).fill(0);
      for (const a of assets) {
        const j = Math.max(0, zones.indexOf(a.zone)),
          [x, y] = centers[j],
          k = count[j]++;
        const [u, v] = project([
          x - 3.55 + 1.77 * (k % 5),
          y -
            2.5 +
            (Math.floor(k / 5) * 5.3) /
              Math.max(3, Math.ceil(occupancy[j].count / 5) - 1),
          2.1,
        ]);
        if (u < 8 || u > w - 8 || v < 8 || v > h - 8) continue;
        const pin = document.createElement("button");
        pin.className = "tagPin" + (a.id === focused ? " picked" : "");
        pin.style.left = u + "px";
        pin.style.top = v + "px";
        pin.dataset.action = "inspectTag:" + index + "_" + a.id;
        pin.title = a.name + " · " + a.id;
        pin.setAttribute("aria-label", "Review " + pin.title);
        stock.append(pin);
      }
    }
    const slots = [];
    pins.forEach((el, j) => {
      const [x, y] = centers[j],
        [a, b] = project([x, y, y < 10 ? 5 : 3.4]);
      el.classList.toggle("capacity", !!view.heat);
      el.querySelector("b").textContent = view.heat
        ? occupancy[j].percent + "%"
        : occupancy[j].count;
      el.hidden = view.tags || !view.labels || a < 0 || a > w || b < 0 || b > h;
      if (el.hidden) return;
      const px = clamp(a, el.offsetWidth / 2 + 4, w - el.offsetWidth / 2 - 4);
      let py = clamp(b, 18, h - 18);
      for (
        let i = 0;
        i < 5 &&
        slots.some(
          ([x, y, half]) =>
            Math.abs(x - px) < half + el.offsetWidth / 2 + 2 &&
            Math.abs(y - py) < 31,
        );
        i++
      )
        py += 32;
      el.style.left = px + "px";
      el.style.top = Math.min(h - 16, py) + "px";
      slots.push([px, py, el.offsetWidth / 2]);
    });
    const loc = (z) => {
      let [x, y] = centers[zones.indexOf(z)];
      return [x, y < 10 ? 9.16 : 12.86];
    };
    const a = loc(motion?.from || from),
      b = loc(motion?.to || to);
    const raw = [a, [a[0], 11], [b[0], 11], b],
      points = raw.map((v) => project([...v, 0.18]));
    const route = points.map(([x, y]) => x + "," + y).join(" ");
    for (let el of [path, ground]) el.setAttribute("points", route);
    cancelAnimationFrame(raf);
    const lengths = raw
      .slice(1)
      .map(([x, y], i) => Math.hypot(x - raw[i][0], y - raw[i][1]));
    let cart = host.querySelector(".pallet");
    if (!cart) {
      cart = document.createElementNS("http://www.w3.org/2000/svg", "g");
      cart.classList.add("pallet");
      path.parentNode.append(cart);
    }
    function animate() {
      if (!host.isConnected) return;
      const f = motion
        ? clamp((performance.now() - motion.start) / 1900, 0, 1)
        : 0;
      let distance = f * f * (3 - 2 * f) * lengths.reduce((a, b) => a + b, 0),
        j = 0;
      while (j < 2 && distance >= lengths[j]) distance -= lengths[j++];
      const r = distance / (lengths[j] || 1);
      const pos = raw[j].map((v, i) => v + (raw[j + 1][i] - v) * r);
      const [x, y] = project([...pos, 0.38]);
      marker.style.display = motion && f < 1 ? "none" : "";
      const heading = Math.atan2(
        raw[j + 1][1] - raw[j][1],
        raw[j + 1][0] - raw[j][0],
      );
      cart.innerHTML = motion && f < 1 ? truck(project, ...pos, heading) : "";
      marker.style.left = x + "px";
      marker.style.top = y + "px";
      if (motion && f < 1) raf = requestAnimationFrame(animate);
    }
    animate();
  }
  function update() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => paint(true));
    clearTimeout(finish);
    finish = setTimeout(() => paint(false), 155);
  }
  let drag = null;
  cv.onpointerdown = (e) => {
    if (e.button !== 0) return;
    cv.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      u: e.clientX,
      v: e.clientY,
      pan: e.shiftKey || view.pan,
      ...view,
    };
    drag.pan = e.shiftKey || view.pan;
  };
  cv.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.u,
      dy = e.clientY - drag.v;
    if (drag.pan) {
      view.x = clamp(drag.x + dx / w, -1.25, 1.25);
      view.y = clamp(drag.y + dy / h, -1.25, 1.25);
    } else {
      view.angle = drag.angle - dx * 0.008;
      view.pitch = clamp(drag.pitch + dy * 0.006, 0.17, 1.51);
    }
    update();
  };
  cv.onlostpointercapture =
    cv.onpointerup =
    cv.onpointercancel =
      () => {
        drag = null;
      };
  cv.ondblclick = () => {
    Object.assign(view, startView(), { pan: false });
    paint();
  };
  cv.onwheel = (e) => {
    if (!(e.ctrlKey || e.shiftKey)) return;
    e.preventDefault();
    view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.002), 0.72, 3.5);
    update();
  };
  cv.onkeydown = (e) => {
    const k = e.key;
    if (
      ![
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "=",
        "+",
        "-",
        "Home",
      ].includes(k)
    )
      return;
    e.preventDefault();
    if (k === "Home") Object.assign(view, startView());
    if (k === "ArrowLeft" || k === "ArrowRight")
      view.angle += k === "ArrowRight" ? 0.16 : -0.16;
    if (k === "ArrowUp" || k === "ArrowDown")
      view.pitch = clamp(
        view.pitch + (k === "ArrowUp" ? 0.12 : -0.12),
        0.17,
        1.51,
      );
    if (["=", "+", "-"].includes(k))
      view.zoom = clamp(view.zoom * (k === "-" ? 0.8 : 1.25), 0.72, 3.5);
    update();
  };
  paint();
}
