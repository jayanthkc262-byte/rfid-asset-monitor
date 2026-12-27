import { facilities } from "./facilities.js";
// Right-handed scene in metres. X follows the main aisle and Z is height.
export const centers = [
  [5, 16.8],
  [5, 5],
  [17, 5],
  [29, 5],
  [17, 16.8],
  [29, 16.8],
];
const iron = 0x435364,
  black = 0x27313b,
  steel = 0xb1c1ce,
  white = 0xe6e9e8,
  blue = 0x2564ad,
  orange = 0xf5791e,
  yellow = 0xfcb321,
  red = 0xce382e,
  teal = 0x0c898b,
  glass = 0x376788,
  alum = 0x8195a7,
  tire = 0x202832;
const palletColors = [
  0xc99b6b, 0xe1b983, 0xc69766, 0xbe8652, 0xd4ad7b, 0xd6ae7a,
];
export function makeModel(n) {
  const faces = [],
    f = facilities[n],
    accent = parseInt(f.color.slice(1), 16);
  let seed = 455 + n;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const quad = (a, b, c, d, col) => faces.push([a, b, c, d, col]);
  function box(x, y, z, w, d, h, col) {
    const X = x + w,
      Y = y + d,
      Z = z + h;
    const a = [x, y, z],
      b = [X, y, z],
      c = [X, Y, z],
      d0 = [x, Y, z],
      A = [x, y, Z],
      B = [X, y, Z],
      C = [X, Y, Z],
      D = [x, Y, Z];
    quad(A, B, C, D, col);
    quad(a, d0, c, b, col);
    quad(d0, D, C, c, col);
    quad(b, c, C, B, col);
    quad(a, b, B, A, col);
    quad(a, A, D, d0, col);
  }
  function panel(x, y, z, w, d, col) {
    quad([x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z], col);
  }
  function cyl(x, y, z, r, h, col, axis = 2, segments = 14) {
    const pt = (t, k) =>
      axis === 2
        ? [x + Math.cos(t) * r, y + Math.sin(t) * r, z + k]
        : axis === 1
          ? [x + Math.sin(t) * r, y + k, z + Math.cos(t) * r]
          : [x + k, y + Math.cos(t) * r, z + Math.sin(t) * r];
    for (let j = 0; j < segments; j++) {
      const t = (j * 2 * Math.PI) / segments,
        u = ((j + 1) * 2 * Math.PI) / segments,
        a = pt(t, 0),
        b = pt(u, 0),
        A = pt(t, h),
        B = pt(u, h);
      quad(a, b, B, A, col);
      const o = [x, y, z],
        p = [x, y, z];
      p[axis] += h;
      quad(o, b, a, a, col);
      quad(p, A, B, B, col);
    }
  }
  function beam(x, y, z, X, Y, Z, r, col) {
    const l = Math.hypot(X - x, Y - y, Z - z),
      dx = (X - x) / l,
      dy = (Y - y) / l,
      dz = (Z - z) / l,
      q = Math.hypot(dx, dy) || 1;
    if (!dx && !dy)
      return box(x - r, y - r, Math.min(z, Z), 2 * r, 2 * r, l, col);
    const vx = -dy / q,
      vy = dx / q;
    const ring = (a, b, c) =>
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([k, j]) => [
        a + r * (vx * k - dz * vy * j),
        b + r * (vy * k + dz * vx * j),
        c + r * q * j,
      ]);
    const s = ring(x, y, z),
      e = ring(X, Y, Z);
    s.forEach((a, j) => quad(a, s[(j + 1) % 4], e[(j + 1) % 4], e[j], col));
  }
  function bollard(x, y) {
    cyl(x, y, 0, 0.115, 1.04, yellow, 2, 8);
    cyl(x, y, 0.5, 0.121, 0.22, black, 2, 8);
  }
  function carton(x, y, z, w = 1.08, d = 0.93, h = 0.84, col = null) {
    const color = col || palletColors[Math.floor(rand() * 6)];
    box(x, y, z, w, d, h, color);
    panel(x + w * 0.46, y, z + h + 0.006, w * 0.105, d, col ? steel : 0xe9ce9e);
    box(x + w * 0.1, y + d, z + h * 0.4, w * 0.37, 0.018, h * 0.37, white);
    for (let k = 0; k < 4; k++)
      box(
        x + w * (0.14 + 0.065 * k),
        y + d + 0.019,
        z + h * 0.5,
        w * (k % 2 ? 0.028 : 0.042),
        0.009,
        h * 0.17,
        black,
      );
  }
  function pallet(x, y, layers = 1, col) {
    for (let i = 0; i < 3; i++)
      box(x + i * 1.07, y, 0.01, 0.17, 2.14, 0.18, 0x98734d);
    for (let i = 0; i < 6; i++)
      box(x, y + i * 0.36, 0.19, 2.32, 0.29, 0.075, 0xb49368);
    for (let k = 0; k < layers; k++)
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++)
          carton(
            x + 0.055 + i * 1.13,
            y + 0.07 + j * 1.02,
            0.27 + k * 0.86,
            1.085,
            0.96,
            0.85,
            col,
          );
  }
  function rack(x, y, levels = 3, cold = false) {
    for (let j = 0; j < 5; j++) {
      for (const h of [0, 1.6]) {
        box(x + j * 2.34, y + h, 0.02, 0.135, 0.15, 1.28 * levels + 0.36, blue);
        box(
          x + j * 2.34 - 0.045,
          y + h - 0.04,
          0.02,
          0.225,
          0.23,
          0.48,
          yellow,
        );
      }
      for (let k = 0; k < levels; k++)
        beam(
          x + j * 2.34 + 0.07,
          y + 0.07,
          k * 1.28 + 0.2,
          x + j * 2.34 + 0.07,
          y + 1.65,
          k * 1.28 + 1.43,
          0.036,
          iron,
        );
    }
    for (let k = 0; k < levels; k++) {
      const z = 0.21 + k * 1.28;
      box(x, y, z, 9.5, 1.75, 0.114, alum);
      for (let h of [-0.03, 1.66])
        box(x, y + h, z - 0.07, 9.5, 0.12, 0.18, orange);
      for (let j = 0; j < 4; j++) {
        box(x + j * 2.34 + 0.23, y + 1.79, z, 0.43, 0.025, 0.1, white);
        if (rand() < 0.09) continue;
        const col = cold
          ? [0x65bae0, white, blue][(j + k) % 3]
          : rand() < 0.19
            ? blue
            : null;
        for (let i = 0; i < 2; i++)
          carton(
            x + 0.19 + j * 2.34 + i * 1.065,
            y + 0.24,
            z + 0.12,
            1.03,
            1.33,
            0.72 + rand() * 0.33,
            col,
          );
      }
    }
  }
  function wheel(x, y, z, r = 0.49) {
    cyl(x, y, z, r, 0.33, tire, 1);
    for (const k of [-0.016, 0.32]) {
      cyl(x, y + k, z, r * 0.59, 0.04, alum, 1, 12);
      cyl(x, y + k - 0.01, z, r * 0.26, 0.06, iron, 1, 10);
    }
  }
  function truck(x, y, col, load = "box") {
    box(x, y + 0.17, 0.53, 8.8, 2.54, 0.45, black);
    for (let i of [0.81, 2.18, 7.62])
      for (let j of [0, 2.54]) wheel(x + i, y + j, 0.57, 0.57);
    box(x + 6.72, y, 0.95, 2.1, 2.86, 1.16, col);
    box(x + 6.85, y + 0.05, 2.11, 1.95, 2.76, 1.08, 0x21384a);
    box(x + 6.7, y, 3.18, 2.1, 2.86, 0.25, col);
    for (let v of [0, 2.73]) {
      box(x + 6.7, y + v, 2.04, 0.22, 0.13, 1.21, col);
      box(x + 8.55, y + v, 2.04, 0.18, 0.13, 1.21, col);
    }
    box(x + 8.83, y + 0.28, 0.92, 0.07, 2.3, 0.93, iron);
    for (let j = 0; j < 4; j++)
      box(x + 8.91, y + 0.32, 1 + j * 0.21, 0.04, 2.18, 0.045, steel);
    box(x + 8.83, y, 0.64, 0.18, 2.86, 0.27, alum);
    for (let k of [0.09, 2.22])
      box(x + 9.02, y + k, 0.77, 0.03, 0.52, 0.24, 0xffeeae);
    if (load === "flat") {
      box(x, y, 1.04, 6.65, 2.87, 0.19, iron);
      pallet(x + 0.31, y + 0.3, 1);
      return;
    }
    container(x, y, 1.03, 6.46, 2.84, 2.71, load === "cold" ? white : accent);
    if (load === "cold") box(x + 5.72, y + 0.55, 3.78, 0.8, 1.75, 0.48, steel);
  }
  function forklift(x, y) {
    for (const j of [0, 1.48])
      for (let k of [0.42, 2.17]) wheel(x + k, y + j, 0.405, 0.405);
    box(x, y + 0.09, 0.45, 2.65, 1.64, 0.64, yellow);
    box(x, y + 0.1, 1.09, 1, 1.62, 0.42, yellow);
    box(x + 0.81, y + 0.46, 1.09, 0.67, 0.87, 0.26, black);
    box(x + 0.81, y + 0.46, 1.34, 0.13, 0.87, 0.54, black);
    for (let j of [0.08, 1.64]) {
      for (let k of [0.61, 2.07])
        box(x + k, y + j, 0.99, 0.1, 0.095, 1.62, iron);
      box(x + 2.62, y + j, 0.03, 0.17, 0.13, 3.11, iron);
      box(x + 2.74, y + j, 0.15, 1.29, 0.12, 0.075, black);
    }
    box(x + 0.44, y, 2.57, 1.86, 1.82, 0.13, yellow);
    box(x + 2.63, y + 0.14, 2.88, 0.12, 1.53, 0.18, iron);
    box(x + 2.52, y + 0.15, 0.64, 0.1, 1.55, 0.24, iron);
    cyl(x + 0.74, y + 0.32, 2.71, 0.105, 0.2, orange);
  }
  function container(x, y, z, w, d, h, col) {
    box(x, y, z, w, d, h, col);
    for (let i = 0.16; i < w - 0.05; i += 0.28) {
      box(x + i, y - 0.035, z + 0.09, 0.102, d + 0.07, h - 0.18, col);
      panel(
        x + i,
        y,
        z + h + 0.006,
        0.048,
        d,
        0x000000 | ((col & 0xfefefe) * 0.5),
      );
    }
    for (let a of [0, w - 0.06])
      for (let b of [0, d - 0.08])
        box(x + a, y + b - 0.02, z, 0.098, 0.12, h, iron);
    for (let j of [0.18, d * 0.45, d * 0.59, d - 0.16])
      box(x + w + 0.02, y + j, z + 0.06, 0.04, 0.041, h - 0.12, steel);
    box(x + w * 0.69, y + d + 0.04, z + 0.72, 0.58, 0.014, 0.5, white);
  }
  function conveyor(x, y, l, parcel = true) {
    for (let j = 0; j < l; j += 1.6)
      for (let b of [0, 1.24]) box(x + j, y + b, 0, 0.1, 0.1, 0.92, iron);
    box(x, y, 0.89, l, 1.35, 0.22, iron);
    for (let j = 0.05; j < l - 0.08; j += 0.22)
      box(x + j, y + 0.05, 1.11, 0.158, 1.25, 0.08, steel);
    for (let j = 0.22; j < l - 1; j += 2.4)
      if (parcel) carton(x + j, y + 0.2, 1.19, 1.03, 0.91, 0.72);
  }
  function desk(x, y, rows, computers = true) {
    for (let k = 0; k < rows; k++) {
      const X = x + k * 3.18;
      for (let j of [0, 2.45]) {
        box(X + j, y, 0.01, 0.51, 1.42, 1.06, blue);
        for (let z of [0.4, 0.78])
          box(X + j + 0.1, y + 1.42, z, 0.33, 0.03, 0.06, white);
      }
      box(X - 0.05, y, 1.08, 3.07, 1.56, 0.16, white);
      if (computers) {
        box(X + 1.21, y + 0.39, 1.24, 0.13, 0.13, 0.41, black);
        box(X + 0.51, y + 0.42, 1.51, 1.56, 0.11, 1, black);
        box(X + 0.6, y + 0.54, 1.59, 1.39, 0.012, 0.84, glass);
        for (let j of [0, 1, 2, 3])
          box(
            X + 0.68,
            y + 0.56,
            1.8 + j * 0.13,
            0.49 + 0.37 * (j % 2),
            0.014,
            0.035,
            0x78ceef,
          );
        panel(X + 0.71, y + 0.96, 1.25, 1.18, 0.42, black);
        cyl(X + 1.28, y + 2.16, 0, 0.12, 0.73, iron);
        box(X + 0.84, y + 1.86, 0.64, 0.92, 0.82, 0.18, black);
        box(X + 0.84, y + 2.57, 0.77, 0.92, 0.11, 0.85, iron);
      } else carton(X + 0.42, y + 0.18, 1.25, 1.52, 1.1, 0.82);
    }
  }
  function cooler(x, y) {
    box(x, y, 0.03, 2.92, 2.26, 3.05, white);
    for (let j of [0.14, 1.55]) {
      box(x + j, y + 2.26, 0.32, 1.22, 0.07, 2.47, iron);
      box(x + j + 0.08, y + 2.35, 0.4, 1.06, 0.035, 2.25, glass);
      box(x + j + 0.93, y + 2.4, 1.32, 0.09, 0.06, 0.7, white);
    }
    for (let j = 0; j < 9; j++)
      box(x + 0.2, y + 0.18 + j * 0.218, 3.1, 2.52, 0.08, 0.04, alum);
  }
  function pump(x, y) {
    box(x, y, 0.12, 2.63, 1.73, 0.23, iron);
    cyl(x + 0.15, y + 0.88, 1, 0.68, 1.94, blue, 0);
    for (let d = 0.28; d < 1.92; d += 0.2)
      cyl(x + d, y + 0.88, 1, 0.743, 0.066, iron, 0);
    cyl(x + 2.09, y + 0.88, 1, 0.24, 0.53, steel, 0);
  }
  function uld(x, y) {
    box(x, y, 0, 2.68, 2.42, 0.17, iron);
    box(x + 0.13, y + 0.07, 0.17, 2.4, 2.27, 1.75, steel);
    for (let j = 0; j < 4; j++)
      box(
        x + 0.13 + j * 0.25,
        y + 0.07,
        1.92 + j * 0.21,
        2.4 - j * 0.25,
        2.27,
        0.21,
        steel,
      );
    for (let j of [0.55, 1.99])
      box(x + j, y + 0.03, 0.18, 0.093, 2.36, 2.57, blue);
    box(x + 1, y + 2.36, 0.86, 0.63, 0.034, 0.7, white);
  }
  function crane(x, y) {
    for (let k of [0, 8.45]) {
      box(x + k, y, 0, 0.71, 5.4, 0.46, black);
      for (let j of [0.3, 4.52])
        box(x + k + 0.15, y + j, 0.45, 0.42, 0.41, 5.5, orange);
      beam(
        x + k + 0.34,
        y + 0.49,
        1,
        x + k + 0.34,
        y + 4.75,
        5.48,
        0.098,
        iron,
      );
    }
    for (let j of [0.26, 4.48])
      box(x - 0.35, y + j, 5.84, 9.94, 0.55, 0.59, orange);
    box(x + 4, y + 0.06, 6.42, 1.4, 5.31, 0.48, iron);
    for (let j of [1.55, 3.78])
      box(x + 4.6, y + j, 3, 0.085, 0.075, 3.5, black);
    box(x + 2.1, y + 1.27, 2.88, 5.04, 2.8, 0.26, yellow);
    container(x + 1.8, y + 1.43, 0.36, 5.73, 2.5, 2.46, teal);
  }
  // Steel framing and dock doors
  const outdoor = n === 5;
  box(-0.42, -0.42, -0.62, 34.84, 22.84, 0.59, iron);
  box(-0.42, -0.42, -0.13, 34.84, 22.84, 0.13, outdoor ? 0x8a9197 : 0xbfc5c9);
  for (let k = 0; k <= 34; k += 2) panel(k, 0, 0.005, 0.019, 22, 0x929ea7);
  for (let k = 0; k <= 22; k += 2) panel(0, k, 0.006, 34, 0.023, 0x929ea7);
  if (!outdoor) {
    box(-0.3, -0.3, 0, 34.6, 0.32, 4.45, 0xb1c0ca);
    box(-0.3, 0, 0, 0.32, 22, 4.45, 0xb5c3cb);
    box(-0.35, -0.39, 4.45, 34.8, 0.51, 0.13, iron);
    box(-0.38, 0, 4.45, 0.51, 22, 0.13, iron);
    for (let k = 0; k < 34; k += 0.35)
      box(k, 0.024, 0.18, 0.034, 0.044, 4.24, steel);
    for (let k = 0; k < 22; k += 0.35)
      box(0.02, k, 0.18, 0.04, 0.035, 4.24, steel);
    for (let x = 0.32; x < 34; x += 3.78) {
      box(x, 0.05, 0, 0.18, 0.23, 4.5, iron);
      box(x + 0.29, 0.08, 2.7, 3.18, 0.1, 1.19, white);
      for (let j = 0; j < 4; j++)
        box(x + 0.35 + j * 0.78, 0.185, 2.79, 0.717, 0.03, 1, 0x80a3bc);
      box(x + 0.28, 0.23, 4.06, 2.93, 0.14, 0.09, 0xfff7ce);
    }
    box(0, 0.08, 0.4, 34, 0.1, 0.26, accent);
    box(0.14, 0, 3.98, 0.12, 22, 0.135, red);
    for (let y = 0.16; y < 22; y += 4.25) {
      box(0.09, y, 0, 0.22, 0.2, 4.5, iron);
      if (y < 11) continue;
      box(0.21, y + 0.27, 0.01, 0.12, 3.54, 3.46, black);
      for (let j = 0; j < 14; j++)
        box(0.34, y + 0.43, 0.13 + j * 0.22, 0.06, 3.19, 0.186, steel);
      bollard(0.64, y + 0.22);
      bollard(0.64, y + 3.86);
    }
  } else {
    for (let x = 0.4; x < 34; x += 2.5) box(x, 0, 0, 0.1, 0.1, 2.17, iron);
    for (let j = 0.3; j < 2.2; j += 0.4) box(0, 0, j, 34, 0.04, 0.03, iron);
  }
  for (const y of [9.37, 12.55]) panel(0.1, y, 0.019, 33.75, 0.132, yellow);
  for (let k = 0; k < 34; k += 2) panel(k, 10.98, 0.02, 0.91, 0.068, white);
  for (let j = 0; j < 2; j++) {
    let x = 10.92 + j * 12;
    for (let y of [0.2, 12.92]) {
      panel(x, y, 0.01, 1.12, 8.72, 0x607e82);
      for (let k = 0; k < 8; k++)
        panel(x + 0.095, y + 0.37 + k, 0.016, 0.93, 0.31, 0xeceae0);
    }
  }
  for (let [j, [cx, cy]] of centers.entries()) {
    const x = cx - 4.45,
      y = cy - 3.54,
      type = f.parts[j];
    for (let k of [0, 7.2]) panel(x - 0.28, y + k, 0.016, 9.64, 0.072, white);
    for (let k of [0, 9.59]) panel(x - 0.28 + k, y, 0.018, 0.06, 7.2, white);
    switch (type) {
      case "drums":
        for (let row of [0, 1])
          for (let i = 0; i < 5; i++) {
            const X = x + 1 + i * 1.75,
              Y = y + 1.3 + row * 3.2;
            box(X - 0.8, Y - 0.8, 0, 1.6, 1.6, 0.15, iron);
            cyl(X, Y, 0.15, 0.64, 1.84, (i + row) % 3 ? teal : blue);
            for (let z of [0.23, 1.02, 1.91]) cyl(X, Y, z, 0.66, 0.065, steel);
            cyl(X + 0.34, Y, 2, 0.09, 0.05, black);
            box(X - 0.245, Y + 0.635, 1.21, 0.49, 0.023, 0.39, white);
            box(X - 0.17, Y + 0.66, 1.31, 0.34, 0.012, 0.1, orange);
          }
        break;
      case "vessels":
        for (let i = 0; i < 3; i++) {
          const X = x + 1.55 + i * 3.12,
            Y = y + 2.75;
          for (const a of [-1, 1])
            for (const b of [-1, 1])
              cyl(X + a * 0.79, Y + b * 0.79, 0, 0.11, 1, iron);
          cyl(X, Y, 0.72, 1.36, 3.45, steel, 2, 28);
          for (const h of [0.78, 2.21, 4.1])
            cyl(X, Y, h, 1.395, 0.096, teal, 2, 28);
          for (let l = 0; l < 7; l++)
            cyl(
              X,
              Y,
              4.16 + 0.061 * l,
              1.33 - l * l * 0.029,
              0.076,
              white,
              2,
              24,
            );
          cyl(X, Y, 4.58, 0.34, 0.2, iron);
          cyl(X, Y, 4.76, 0.125, 0.64, orange);
          cyl(X, Y + 1.19, 0.55, 0.124, 1.68, teal, 1);
          cyl(X, Y + 2.7, 0.63, 0.115, 1.3, teal);
          cyl(X, Y + 2.7, 1.95, 0.31, 0.064, red);
          box(X - 0.42, Y + 1.37, 2.6, 0.84, 0.03, 0.45, white);
        }
        cyl(x + 1.43, y + 2.75, 5.35, 0.125, 6.53, orange, 0);
        cyl(x + 0.25, y + 5.45, 0.54, 0.14, 8.93, teal, 0);
        break;
      case "vehicles":
      case "assembly":
        for (let j of [0, 1]) {
          let X = x + 1.8,
            Y = y + 0.82 + j * 3.2;
          for (let k of [0, 1.91])
            box(x + 0.2, Y + k, 0.03, 8.8, 0.29, 0.12, steel);
          const col = type === "assembly" ? steel : j ? blue : red;
          box(X, Y + 0.15, 0.53, 5.34, 1.94, 0.82, col);
          box(X + 1.18, Y + 0.23, 1.32, 2.86, 1.78, 0.87, glass);
          box(X + 1.2, Y + 0.2, 2.19, 2.95, 1.84, 0.11, col);
          for (let k of [1.22, 2.62, 4])
            box(X + k, Y + 0.2, 1.34, 0.1, 1.85, 0.87, col);
          for (let k of [0.04, 1.89])
            for (let a of [1, 4.27]) wheel(X + a, Y + k, 0.63, 0.5);
          for (let a of [0.24, 1.58])
            box(X + 5.34, Y + a, 1, 0.04, 0.39, 0.21, white);
          if (type === "assembly")
            for (let k of [0, 1]) {
              const u = x + (k ? 8.16 : 0.85),
                v = Y + 1.12,
                d = k ? -1 : 1;
              cyl(u, v, 0.04, 0.61, 0.4, iron);
              cyl(u, v, 0.43, 0.38, 0.74, orange);
              beam(u, v, 1.16, u - d * 0.35, v, 3, 0.2, orange);
              beam(u - d * 0.35, v, 3, u + d * 1.53, v, 2.53, 0.15, orange);
              cyl(u - d * 0.35, v - 0.27, 3, 0.32, 0.54, black, 1);
              beam(u + d * 1.53, v, 2.53, u + d * 1.68, v, 1.61, 0.092, iron);
            }
        }
        break;
      case "looms":
      case "rolls":
        for (let i of [0, 1])
          for (let j of [0, 1]) {
            let X = x + 0.32 + 4.56 * i,
              Y = y + 0.6 + j * 3.46;
            for (let k of [0, 3.56])
              box(
                X + k,
                Y,
                0.03,
                0.32,
                2.28,
                1.94,
                type === "looms" ? teal : iron,
              );
            for (let k of [0, 1])
              cyl(
                X + 0.32,
                Y + 0.61 + 1.05 * k,
                1.06,
                0.51,
                3.24,
                [0xbb494d, 0xf5e9ce, 0x4b87a7, 0xdc9947][(i + j * 2 + k) % 4],
                0,
              );
            if (type === "looms") {
              box(X, Y, 2.18, 3.9, 0.22, 0.24, steel);
              for (let t = 0.45; t < 3.5; t += 0.16)
                beam(X + t, Y + 0.13, 2.21, X + t, Y + 1.8, 1.45, 0.025, white);
            } else
              cyl(
                X + 0.32,
                Y + 1.11,
                1.95,
                0.49,
                3.24,
                [blue, teal, red, steel][i + j * 2],
                0,
              );
          }
        break;
      case "office":
        desk(x, y + 0.08, 3);
        desk(x, y + 3.63, 3);
        break;
      case "meeting":
        box(x + 1, y + 2, 0.02, 7, 2.6, 1.05, iron);
        box(x + 0.9, y + 1.85, 1.07, 7.2, 2.9, 0.17, 0xd4a77e);
        for (let k of [0, 1, 2, 3])
          for (let d of [1.18, 5.46]) {
            let X = x + 1.89 + k * 1.72;
            cyl(X, y + d, 0.02, 0.14, 0.68, iron);
            box(X - 0.45, y + d - 0.43, 0.68, 0.9, 0.86, 0.18, blue);
            box(
              X - 0.45,
              y + d + (d < 2 ? -0.48 : 0.4),
              0.76,
              0.9,
              0.1,
              0.85,
              iron,
            );
          }
        break;
      case "cabinets":
        for (let k = 0; k < 6; k++)
          for (let j of [0, 1]) {
            const X = x + k * 1.52,
              Y = y + 0.47 + j * 3.5;
            box(X, Y, 0, 1.38, 1.82, 3.54, iron);
            for (let b = 0; b < 10; b++) {
              box(X + 0.1, Y + 1.82, 0.25 + b * 0.31, 1.18, 0.04, 0.25, black);
              box(
                X + 0.2,
                Y + 1.87,
                0.31 + b * 0.31,
                0.11,
                0.02,
                0.09,
                b % 3 ? 0x55dd9d : yellow,
              );
            }
          }
        break;
      case "pallets":
        pallet(x + 0.36, y + 0.22, 2);
        pallet(x + 3.23, y + 0.22, 1);
        pallet(x + 6.09, y + 0.22, 2);
        pallet(x + 0.36, y + 4.12, 1);
        forklift(x + 4.02, y + 4.41);
        break;
      case "racks":
      case "highbay":
        rack(x, y + 0.16, type === "racks" ? 4 : 5);
        rack(x, y + 4.41, type === "racks" ? 3 : 5);
        break;
      case "esd":
        rack(x, y + 0.12, 3);
        desk(x, y + 4.07, 3);
        break;
      case "repair":
        desk(x, y + 0.34, 3);
        for (let i = 0; i < 3; i++) {
          box(x + i * 1.1, y + 4, 0.02, 1, 1.4, 2.33, blue);
          box(x + 0.7 + i * 1.1, y + 5.4, 1.42, 0.11, 0.054, 0.19, white);
        }
        forklift(x + 4.8, y + 4.35);
        break;
      case "conveyor":
      case "pack":
        conveyor(x + 0.23, y + 0.46, 8.72);
        if (type === "pack") desk(x, y + 4, 3, false);
        else {
          pallet(x, y + 4, 1);
          pallet(x + 3.15, y + 4, 2);
          pallet(x + 6.3, y + 4, 1);
        }
        break;
      case "gate":
        for (let k of [1, 7.2]) {
          box(x + k, y + 1, 0.02, 0.43, 2.4, 3.71, iron);
          box(x + k + 0.05, y + 3.4, 1, 0.33, 0.16, 1.71, black);
          box(x + k + 0.07, y + 3.58, 2.45, 0.29, 0.09, 0.14, 0x54ff93);
          bollard(x + k + 0.18, y + 5.53);
          bollard(x + k + 0.18, y + 0.39);
        }
        box(x + 0.87, y + 1.12, 3.72, 6.94, 0.77, 0.48, iron);
        box(x + 1, y + 4.34, 0.94, 6.55, 0.19, 0.18, white);
        for (let k = 0; k < 6; k++)
          box(x + 1.1 + k * 1.09, y + 4.33, 0.934, 0.52, 0.21, 0.2, red);
        box(x + 0.91, y + 4.1, 0, 0.71, 0.57, 1.36, orange);
        for (let i = 0; i < 5; i++)
          panel(x + 2.23 + i * 0.87, y + 4.97, 0.04, 0.42, 1.54, white);
        break;
      case "lift":
        for (let k of [1.41, 6.4])
          box(x + k, y + 0.45, 0.04, 0.28, 5.44, 0.34, blue);
        for (let k of [1.6, 5.98])
          for (let b of [1, 4.31]) wheel(x + k, y + b, 0.98, 0.65);
        box(x + 0.27, y + 0.95, 0.93, 7.58, 3.83, 1.23, red);
        box(x + 1.85, y + 1.13, 2.16, 4.22, 3.45, 1.06, glass);
        box(x + 2.05, y + 1, 3.21, 3.92, 3.71, 0.14, red);
        for (let k of [2.03, 4.01, 5.8])
          box(x + k, y + 1.07, 2.12, 0.156, 3.58, 1.2, red);
        for (let k of [0, 8]) box(x + k, y + 2.83, 0, 0.55, 0.72, 4.2, blue);
        break;
      case "tyres":
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 3; j++)
            for (let k = 0; k < ((i + j) % 3) + 3; k++) {
              cyl(
                x + 1 + i * 1.76,
                y + 1.13 + j * 2.14,
                0.02 + k * 0.46,
                0.78,
                0.425,
                tire,
              );
              cyl(
                x + 1 + i * 1.76,
                y + 1.13 + j * 2.14,
                0.45 + k * 0.46,
                0.35,
                0.022,
                alum,
              );
            }
        break;
      case "motor":
      case "plant":
        for (let k of [0, 1, 2]) {
          pump(x + k * 3.25, y + 0.88);
          pump(x + k * 3.25, y + 4.01);
        }
        if (type === "plant")
          for (let k of [0, 1])
            cyl(x, y + 1.62 + k * 3.22, 2, 0.17, 9.54, k ? red : blue, 0);
        break;
      case "reefer":
      case "van":
      case "flatbed":
        truck(
          x + 0.09,
          y + 0.44,
          type === "reefer" ? white : yellow,
          type === "reefer" ? "cold" : type === "van" ? "box" : "flat",
        );
        forklift(x + 0.47, y + 4.41);
        pallet(x + 6.14, y + 4.08, 2);
        break;
      case "chiller":
        rack(x, y + 0.31, 4, true);
        rack(x, y + 4.28, 3, true);
        break;
      case "coolers":
        for (let k of [0, 1, 2])
          for (let l of [0, 1]) cooler(x + k * 3.16, y + 0.5 + l * 3.63);
        break;
      case "bluebins":
        for (let k of [0, 1, 2])
          for (let l of [0, 1])
            pallet(x + 0.26 + k * 3.16, y + 0.58 + l * 3.59, l + 1, blue);
        break;
      case "scanner":
      case "sort":
        for (let k of [0, 1]) {
          conveyor(x, y + 0.87 + k * 3.51, 9.24);
          box(
            x + 3.36,
            y + 0.55 + k * 3.51,
            0,
            2.23,
            2.04,
            3.04,
            k ? accent : steel,
          );
          box(x + 3.62, y + 2.65 + k * 3.51, 1.37, 1.7, 0.08, 1.36, black);
          box(x + 3.78, y + 2.75 + k * 3.51, 1.63, 0.91, 0.05, 0.75, glass);
        }
        break;
      case "uld":
      case "dollies":
        for (let k of [0, 1, 2])
          for (let l of [0, 1]) {
            let a = x + k * 3.16,
              b = y + 0.39 + l * 3.57;
            if (type === "uld") uld(a, b);
            else {
              box(a, b, 0.43, 2.98, 2.17, 0.24, blue);
              for (let m of [0.41, 2.44]) wheel(a + m, b + 1.97, 0.33, 0.32);
              carton(a + 0.13, b + 0.18, 0.7, 2.68, 1.77, 1.29, white);
            }
          }
        break;
      case "hangar":
        desk(x, y + 0.26, 3);
        forklift(x + 0.25, y + 4.21);
        uld(x + 6, y + 3.81);
        break;
      case "jet":
        // Tapered cargo aircraft with a raised tail cone, cockpit and landing gear.
        {
          const rings = [
            [0.16, 0.12, 2.36],
            [1.5, 0.64, 2.04],
            [2.9, 1.16, 1.83],
            [7.72, 1.16, 1.83],
            [8.42, 1.05, 1.76],
            [8.98, 0.79, 1.58],
            [9.45, 0.5, 1.5],
            [9.66, 0.08, 1.5],
          ];
          const point = ([u, r, z], k) => [
            x + u,
            y + 3.77 + r * Math.cos((k * Math.PI) / 12),
            z + r * Math.sin((k * Math.PI) / 12),
          ];
          for (let j = 1; j < rings.length; j++)
            for (let k = 0; k < 24; k++) {
              const a = rings[j - 1],
                b = rings[j],
                cockpit = (j === 5 || j === 6) && k >= 2 && k <= 9 && k !== 5;
              quad(
                point(a, k),
                point(a, k + 1),
                point(b, k + 1),
                point(b, k),
                cockpit ? glass : k > 13 && k < 22 ? steel : white,
              );
            }
          for (let side of [-1, 1]) {
            for (let k = 0; k < 8; k++)
              box(
                x + 3.06 + k * 0.56,
                y + 3.77 + side * 1.14 - 0.035,
                1.84,
                0.25,
                0.07,
                0.29,
                glass,
              );
            quad(
              [x + 0.23, y + 3.77, 2.4],
              [x + 1.81, y + 3.77, 2.4],
              [x + 1, y + 3.77 + side * 1.91, 2.46],
              [x + 0.22, y + 3.77 + side * 1.91, 2.46],
              accent,
            );
            for (let u of [4.3, 8.24]) {
              const v = y + 3.77 + side * (u === 4.3 ? 0.67 : 0.15);
              cyl(x + u, v, 0.24, 0.26, 0.16, tire, 1);
              cyl(x + u, v, 0.3, 0.08, 0.8, iron);
            }
          }
        }
        for (let k of [-1, 1]) {
          quad(
            [x + 4, y + 3.77, 1.33],
            [x + 6.37, y + 3.77, 1.33],
            [x + 3.61, y + 3.77 + k * 3.32, 1.63],
            [x + 2.4, y + 3.77 + k * 3.32, 1.63],
            steel,
          );
          cyl(x + 4, y + 3.77 + k * 2.58, 1, 0.49, 1.63, blue, 0);
          cyl(x + 5.64, y + 3.77 + k * 2.58, 1, 0.36, 0.04, black, 0);
        }
        quad(
          [x + 1, y + 3.77, 2.15],
          [x + 3.18, y + 3.77, 2.15],
          [x + 1.4, y + 3.77, 4.84],
          [x + 0.5, y + 3.77, 4.84],
          accent,
        );
        break;
      case "gantry":
      case "crane":
        crane(x, y + 0.95);
        break;
      case "containers":
        for (let k = 0; k < 3; k++)
          for (let l = 0; l < (k === 2 ? 1 : 2); l++)
            container(
              x + 0.21,
              y + 0.2 + k * 2.25,
              0.015 + l * 2.21,
              8.54,
              2.11,
              2.18,
              [blue, red, teal, orange][k + l],
            );
        break;
      case "ship":
        panel(x - 0.1, y, 0.021, 9.5, 7, 0x397488);
        box(x + 0.1, y + 0.89, 0.08, 9.17, 5.36, 0.74, iron);
        for (let k of [0, 1])
          container(
            x + 0.4,
            y + 1.16 + k * 2.49,
            0.84,
            6.05,
            2.27,
            1.95,
            k ? red : blue,
          );
        box(x + 6.59, y + 1.39, 0.85, 2.34, 4.3, 2.48, white);
        box(x + 6.4, y + 1.24, 3.38, 2.71, 4.7, 0.68, glass);
        box(x + 6.3, y + 1.21, 4.07, 2.9, 4.81, 0.18, white);
        break;
    }
    // RFID reader post at the aisle edge
    const u = cx + 4.14,
      v = cy < 10 ? 8.77 : 13.17;
    box(u, v, 0, 0.31, 0.34, 1.37, iron);
    box(u - 0.08, v - 0.063, 1.35, 0.46, 0.47, 0.56, black);
    box(u, v - 0.07, 1.93, 0.31, 0.46, 0.076, 0x36e7ad);
  }
  return faces;
}
