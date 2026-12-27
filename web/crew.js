// Coordinates use the floor renderer's metre scale. These are synthetic operators.
// Routes occupy separate lanes. Desk operators use the same seat offsets as desk().
import { facilities } from "./facilities.js";
import { centers } from "./geometry.js";
const tau = Math.PI * 2;
export function shift(index, t) {
  const actors = [],
    office = index === 9;
  function post(x, y, angle, job, phase = 0, pace = 0) {
    const id = actors.length;
    actors.push({
      x,
      y,
      angle,
      job,
      id,
      phase,
      pace,
      office,
      clock: t + id * 0.81,
      scale: [1.12, 1.18, 1.09, 1.14, 1.17][id % 5],
    });
  }
  function patrol(x, y, X, Y, job, offset, speed) {
    const len = Math.hypot(X - x, Y - y),
      duration = len / speed,
      period = duration + 1.6;
    const time = (t + offset) % (2 * period),
      returning = time >= period,
      s = time % period;
    const a = Math.min(1, s / duration),
      p = returning ? 1 - a : a;
    const turn = Math.min(1, Math.max(0, (s - duration - 0.3) / 1.1));
    const theta =
      Math.atan2(Y - y, X - x) +
      (returning ? Math.PI : 0) +
      Math.PI * turn * turn * (3 - 2 * turn);
    const pace = Math.min(1, s * 4, Math.max(0, duration - s) * 4);
    post(
      x + (X - x) * p,
      y + (Y - y) * p,
      theta,
      job,
      (tau * s * speed) / 1.38,
      pace,
    );
  }
  patrol(1.6, 9.87, 31.9, 9.87, "walk", 4, 1.26);
  patrol(32.3, 12.14, 2.3, 12.14, office ? "tablet" : "carry", 8, 1.14);
  patrol(11.46, 8.37, 11.46, 1.65, "tablet", 2, 1.04);
  patrol(23.5, 1.4, 23.5, 8.42, "walk", 4.4, 1.16);
  patrol(11.47, 13.6, 11.47, 21.1, "walk", 4.3, 1.23);
  patrol(23.48, 20.9, 23.48, 13.8, "tablet", 1.3, 1.02);
  post(27.08, 18.09, 0.08, "scan");
  post(31.16, 19.25, Math.PI, "tablet");
  post(8.68, 8.98, -1.68, "scan");
  post(19.68, 8.99, -1.75, "tablet");
  post(28.26, 8.65, -1.35, "scan");
  post(3.62, 16.75, -1.48, "scan");
  facilities[index].parts.forEach((type, j) => {
    const [cx, cy] = centers[j],
      x = cx - 4.45,
      y = cy - 3.54;
    const seats = (off, cols) =>
      cols.forEach((col) =>
        post(x + 1.28 + col * 3.18, y + off + 2.16, -Math.PI / 2, "type"),
      );
    if (type === "esd") seats(4.07, [0, 1, 2]);
    if (type === "repair") seats(0.34, [0, 2]);
    if (type === "office") {
      seats(0.08, [0, 2]);
      seats(3.63, [0, 1]);
    }
    if (type === "conveyor" || type === "pack") {
      post(x + 2, y + 2.31, -Math.PI / 2, "sort");
      post(x + 6.13, y + 2.34, -Math.PI / 2, "scan");
    }
    if (type === "vessels") post(x + 4.68, y + 6.19, -1.57, "scan");
    if (type === "assembly") post(x + 3.16, y + 6.93, -1.54, "tablet");
    if (type === "looms") post(x + 1.76, y + 6.95, -1.4, "sort");
  });
  return actors;
}
const navy = 0x1e334e,
  boot = 0x192332,
  white = 0xf5f6f0,
  orange = 0xff671b,
  lime = 0xe7fa27;
const palette = [0x9a5938, 0xd9945e, 0x83462b, 0xb8704a, 0xc58958];
const rings = new Map();
function unit(n) {
  if (!rings.has(n))
    rings.set(
      n,
      Array.from({ length: n }, (_, i) => [
        Math.cos((tau * i) / n),
        Math.sin((tau * i) / n),
      ]),
    );
  return rings.get(n);
}
// Build a small articulated mesh in body coordinates. +X faces forward.
export function personMesh(actor) {
  const { x, y, angle, job, id, phase, pace, clock: t, scale, office } = actor;
  const ca = Math.cos(angle),
    sa = Math.sin(angle),
    faces = [];
  const point = ([a, b, c]) => [
    x + scale * (a * ca - b * sa),
    y + scale * (a * sa + b * ca),
    0.038 + scale * c,
  ];
  const skin = palette[id % 5],
    desk = job === "type",
    helmet = !office && !desk;
  const shirt = [0x26639e, 0x293c58, 0x8eb5cd, 0x306d75, 0xf0f4f8][id % 5];
  const vest = helmet ? (id % 3 === 0 ? orange : lime) : shirt;
  const wave = Math.sin(tau * t * 0.45),
    swing = Math.cos(phase) * pace;
  const hip = desk ? 0.91 : 0.884 + 0.035 * pace * Math.cos(phase * 2);
  const lean = desk
    ? 0.093 + 0.022 * wave
    : job === "sort"
      ? 0.13 + 0.09 * wave
      : job === "scan"
        ? 0.072 + 0.043 * wave
        : 0.014 + 0.03 * pace;
  const z = hip + 0.54,
    face = lean + 0.026;
  const ring = (x, y, z, a, b, n = 8) =>
    unit(n).map(([u, v]) => [x + a * u, y + b * v, z]);
  function join(a, b, col) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      faces.push([a[i], a[j], b[j], b[i], col]);
    }
  }
  function profile(rows, col, n = 8) {
    let last;
    for (const [x, y, z, w, d, fill] of rows) {
      const next = ring(x, y, z, w, d, n);
      if (last) join(last, next, fill || col);
      last = next;
    }
  }
  function link(a, b, r, R, col) {
    let dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      l = Math.hypot(dx, dy, dz) || 1;
    dx /= l;
    dy /= l;
    dz /= l;
    let u = Math.hypot(dx, dz) || 1;
    const loop = (p, size) =>
      unit(6).map(([k, j]) => [
        p[0] + (size * (k * dz + j * dx * dy)) / u,
        p[1] - size * j * u,
        p[2] + (size * (-k * dx + j * dy * dz)) / u,
      ]);
    join(loop(a, r), loop(b, R), col);
  }
  function box(x, y, z, w, d, h, col) {
    const layer = (b) => [
      [x, y, b],
      [x + w, y, b],
      [x + w, y + d, b],
      [x, y + d, b],
    ];
    const a = layer(z),
      b = layer(z + h);
    join(a, b, col);
    faces.push([...b, col], [...a.reverse(), col]);
  }
  // Alternating stance and swing. Knee position is solved from ankle and hip.
  for (const dir of [-1, 1]) {
    const lat = dir * 0.099;
    const cyc = (phase / tau + (dir > 0 ? 0.5 : 0)) % 1;
    const u = Math.max(0, (cyc - 0.5) * 2);
    const fx = desk
      ? 0.45
      : pace *
          (cyc < 0.5
            ? 0.305 - 1.22 * cyc
            : -0.305 + 0.61 * u * u * (3 - 2 * u)) +
        0.075 * dir * (1 - pace);
    const fz = desk ? 0.198 : 0.105 + 0.156 * Math.sin(Math.PI * u) * pace;
    let dz = hip - fz,
      d = Math.hypot(fx, dz),
      height = Math.sqrt(Math.max(0.001, 0.423 ** 2 - (d / 2) ** 2));
    let kx = desk ? 0.46 : fx / 2 + (height * dz) / d,
      kz = desk ? 0.87 : (hip + fz) / 2 + (height * fx) / d;
    let knee = [kx, lat, kz];
    link([0, lat, hip + 0.042], knee, 0.112, 0.084, navy);
    link([kx, lat, kz + 0.041], [fx, lat, fz], 0.087, 0.066, navy);
    if (helmet)
      link(
        [kx * 0.35 + fx * 0.65, lat, kz * 0.35 + fz * 0.65],
        [kx * 0.29 + fx * 0.71, lat, kz * 0.29 + fz * 0.71],
        0.083,
        0.081,
        white,
      );
    box(fx - 0.083, lat - 0.073, fz - 0.096, 0.26, 0.146, 0.111, boot);
  }
  profile(
    [
      [0, 0, hip - 0.075, 0.113, 0.17],
      [0, 0, hip + 0.01, 0.148, 0.2, navy],
      [0, 0, hip + 0.057, 0.147, 0.193, boot],
      [lean * 0.38, 0, hip + 0.159, 0.145, 0.187],
      [lean * 0.43, 0, hip + 0.204, 0.148, 0.19, helmet ? white : shirt],
      [lean * 0.63, 0, hip + 0.31, 0.155, 0.205],
      [lean * 0.72, 0, hip + 0.351, 0.161, 0.213, helmet ? white : shirt],
      [lean, 0, z - 0.055, 0.144, 0.24],
      [lean, 0, z + 0.011, 0.1, 0.17],
      [lean, 0, z + 0.037, 0.064, 0.075],
    ],
    vest,
  );
  for (const dir of [-1, 1]) {
    const lat = dir * 0.216,
      reach = job === "sort" ? 0.095 * Math.sin(t * 3 + dir) : 0;
    let elbow = [lean - dir * swing * 0.14, lat * 1.28, z - 0.282],
      hand = [0.108 - dir * swing * 0.28, lat * 1.19, z - 0.543];
    if (["carry", "sort", "type", "tablet", "scan"].includes(job)) {
      let h = desk
        ? 0.245 + 0.012 * Math.sin(t * 17 + dir)
        : job === "carry"
          ? 0.337
          : job === "sort"
            ? 0.197 - 0.055 * wave
            : job === "scan"
              ? 0.32 + 0.09 * wave
              : 0.409;
      elbow = [lean + 0.074 + reach * 0.6, lat * 1.32, z - 0.27];
      hand = [
        lean + (job === "sort" ? 0.521 : 0.407) + reach,
        lat *
          (desk
            ? 0.69
            : job === "carry"
              ? 1.22
              : job === "tablet"
                ? 0.69
                : 0.88),
        hip + h,
      ];
    }
    link([lean, lat * 0.81, z - 0.013], elbow, 0.1, 0.067, shirt);
    link(elbow, hand, 0.073, 0.047, desk || office ? skin : shirt);
    profile(
      [
        [hand[0], hand[1], hand[2] - 0.068, 0.012, 0.01],
        [...hand, 0.074, 0.053],
        [hand[0], hand[1], hand[2] + 0.055, 0.03, 0.022],
      ],
      skin,
      6,
    );
  }
  if (job === "carry") {
    box(0.198, -0.242, hip + 0.171, 0.43, 0.484, 0.34, 0xc5884a);
    box(0.198, -0.037, hip + 0.512, 0.43, 0.074, 0.008, 0xf3d2a8);
    box(0.629, 0.05, hip + 0.23, 0.01, 0.14, 0.093, white);
  }
  if (job === "tablet") {
    box(0.31, -0.154, hip + 0.418, 0.202, 0.308, 0.038, 0x142338);
    box(0.337, -0.129, hip + 0.458, 0.15, 0.26, 0.005, 0x63cfee);
  }
  if (job === "scan") {
    box(
      lean + 0.393,
      0.16,
      hip + 0.28 + 0.09 * wave,
      0.072,
      0.069,
      0.187,
      boot,
    );
    box(
      lean + 0.376,
      0.137,
      hip + 0.42 + 0.09 * wave,
      0.17,
      0.108,
      0.075,
      0xffb626,
    );
  }
  const hair = 0x282423;
  profile(
    [
      [lean, 0, z, 0.071, 0.07],
      [lean, 0, z + 0.112, 0.077, 0.073],
      [face + 0.036, 0, z + 0.116, 0.088, 0.088],
      [face, 0, z + 0.205, 0.124, 0.107],
      [face, 0, z + 0.286, 0.118, 0.113],
      [face, 0, z + 0.342, 0.094, 0.088, hair],
      [face, 0, z + 0.373, 0.001, 0.001, hair],
    ],
    skin,
  );
  box(face - 0.119, -0.083, z + 0.191, 0.068, 0.166, 0.107, hair);
  if (helmet) {
    const hat = id % 3 === 2 ? white : 0xffba08;
    profile(
      [
        [face + 0.025, 0, z + 0.264, 0.179, 0.139],
        [face + 0.026, 0, z + 0.292, 0.181, 0.143],
        [face, 0, z + 0.294, 0.144, 0.133],
        [face, 0, z + 0.372, 0.123, 0.115],
        [face, 0, z + 0.415, 0.074, 0.078],
        [face, 0, z + 0.424, 0.001, 0.001],
      ],
      hat,
      10,
    );
    box(face + 0.096, -0.095, z + 0.203, 0.032, 0.19, 0.04, 0x32414a);
  } else
    profile(
      [
        [face - 0.012, 0, z + 0.26, 0.126, 0.115],
        [face - 0.017, 0, z + 0.347, 0.107, 0.099],
        [face - 0.018, 0, z + 0.39, 0.001, 0.001],
      ],
      hair,
    );
  const world = new Map();
  const vertex = (p) => {
    if (!world.has(p)) world.set(p, point(p));
    return world.get(p);
  };
  for (const f of faces) {
    for (let j = 0; j < 4; j++) f[j] = vertex(f[j]);
  }
  return faces;
}
