// Self-contained triangle renderer. The same orthographic light maps are reused
// across camera changes. The observer uses perspective-correct inverse depth.
import { makeModel } from "./geometry.js";
const D = 65,
  S = 768;
let cache;
function triangle(depth, colours, w, h, a, b, c, rgb) {
  const ax = a[0],
    ay = a[1],
    az = a[2],
    bx = b[0] - ax,
    by = b[1] - ay,
    cx = c[0] - ax,
    cy = c[1] - ay;
  const det = bx * cy - cx * by;
  if (Math.abs(det) < 0.00001) return;
  const x0 = Math.max(0, Math.ceil(Math.min(ax, b[0], c[0]))),
    x1 = Math.min(w - 1, Math.floor(Math.max(ax, b[0], c[0]))),
    y0 = Math.max(0, Math.ceil(Math.min(ay, b[1], c[1]))),
    y1 = Math.min(h - 1, Math.floor(Math.max(ay, b[1], c[1])));
  if (x1 < x0 || y1 < y0) return;
  const ux = cy / det,
    uy = -cx / det,
    vx = -by / det,
    vy = bx / det,
    bz = b[2] - az,
    cz = c[2] - az;
  for (let y = y0; y <= y1; y++) {
    let u = (x0 - ax) * ux + (y - ay) * uy,
      v = (x0 - ax) * vx + (y - ay) * vy;
    let p = y * w + x0;
    for (let x = x0; x <= x1; x++, p++, u += ux, v += vx) {
      if (u < -0.000001 || v < -0.000001 || u + v > 1.000001) continue;
      const z = az + u * bz + v * cz;
      if (z > depth[p]) {
        depth[p] = z;
        if (colours) colours[p] = rgb;
      }
    }
  }
}
function raster(faces, project, w, h, light) {
  const depth = new Float32Array(w * h).fill(-999),
    colors = light ? null : new Uint32Array(w * h);
  for (const f of faces) {
    const a = project(f[0]),
      b = project(f[1]),
      c = project(f[2]),
      d = project(f[3]);
    triangle(depth, colors, w, h, a, b, c, light ? 0 : f[4]);
    if (f[2] !== f[3]) triangle(depth, colors, w, h, a, c, d, light ? 0 : f[4]);
  }
  return { depth, colors };
}
function map(faces, dx, dy) {
  return raster(
    faces,
    ([x, y, z]) => [(x + 6 + dx * z) * 16, (y + 11 + dy * z) * 16, z],
    S,
    S,
    true,
  ).depth;
}
function model(index) {
  if (cache?.index === index) return cache;
  const faces = makeModel(index);
  for (const f of faces) {
    const [a, b, c] = f;
    const u = b.map((v, i) => v - a[i]),
      v = c.map((v, i) => v - a[i]);
    let x = u[1] * v[2] - u[2] * v[1],
      y = u[2] * v[0] - u[0] * v[2],
      z = u[0] * v[1] - u[1] * v[0];
    let norm = Math.hypot(x, y, z) || 1;
    let tone = 0.79 + (0.21 * z + 0.1 * y - 0.09 * x) / norm;
    const rgb = f[4];
    f[4] =
      Math.round((rgb >> 16) * tone) * 65536 +
      Math.round(((rgb >> 8) & 255) * tone) * 256 +
      Math.round((rgb & 255) * tone);
  }
  cache = {
    index,
    faces,
    key: map(faces, 0.61, -0.46),
    shade: map(faces, -0.4, -0.21),
    top: map(faces, 0, 0),
  };
  return cache;
}
export function perspective(w, h, view) {
  const sa = Math.sin(view.angle),
    ca = Math.cos(view.angle),
    st = Math.sin(view.pitch),
    ct = Math.cos(view.pitch);
  const coord = ([x, y, z]) => {
    x -= 17;
    y -= 11;
    z -= 1.65;
    const side = x * ca - y * sa,
      along = x * sa + y * ca,
      dep = along * ct + z * st,
      k = D / (D - dep);
    return [side * k, (along * st - z * ct) * k, dep * k];
  };
  const p = [];
  for (let x of [-0.5, 34.5])
    for (let y of [-0.5, 22.5])
      for (let z of [-0.65, 5.6]) p.push(coord([x, y, z]));
  let xs = p.map((a) => a[0]),
    ys = p.map((a) => a[1]),
    l = Math.min(...xs),
    r = Math.max(...xs),
    t = Math.min(...ys),
    b = Math.max(...ys);
  const scale =
    Math.min((w * 0.93) / (r - l), (h * 0.955) / (b - t)) * view.zoom;
  const ox = w * (0.5 + view.x) - ((l + r) * scale) / 2,
    oy = h * (0.5 + view.y) - ((t + b) * scale) / 2;
  const project = (v) => {
    const [x, y, z] = coord(v);
    return [ox + scale * x, oy + scale * y, z];
  };
  return { project, sa, ca, st, ct, scale, ox, oy };
}
export function renderModel(index, view, w, h, fast = false, frame = null) {
  const { faces, key, shade, top } = model(index);
  const { project, sa, ca, st, ct, scale, ox, oy } = perspective(w, h, view);
  const { depth, colors } = raster(faces, project, w, h, false);
  const pixels = new Uint8ClampedArray(w * h * 4);
  const nz = Math.max(1, Math.round(scale * 0.12)),
    stride = nz * w;
  for (let y = 0, p = 0; y < h; y++) {
    const v = (y - oy) / scale;
    for (let x = 0; x < w; x++, p++) {
      const q = depth[p];
      if (q === -999) continue;
      const c = colors[p],
        i = p * 4;
      let tint = 1,
        grain = 0;
      if (!fast) {
        const k = D / (D + q),
          side = ((x - ox) / scale) * k,
          along = (v * st + q * ct) * k;
        const X = side * ca + along * sa + 17,
          Y = -side * sa + along * ca + 11,
          Z = (q * st - v * ct) * k + 1.65;
        const a = (X + 6) * 16,
          b = (Y + 11) * 16,
          u = ((a + 9.76 * Z) | 0) + S * ((b - 7.36 * Z) | 0),
          lim = Z + 0.105;
        let shadow = 0;
        for (let j = -S; j <= S; j += S) {
          shadow +=
            Number(key[u + j - 1] > lim) +
            Number(key[u + j] > lim) +
            Number(key[u + j + 1] > lim);
        }
        const s2 = shade[((a - 6.4 * Z) | 0) + S * ((b - 3.36 * Z) | 0)] > lim;
        const s3 = top[(a | 0) + S * (b | 0)] > lim;
        const neighbours =
          Number(depth[p + nz] > q + 0.32) +
          Number(depth[p - nz] > q + 0.32) +
          Number(depth[p - stride] > q + 0.32) +
          Number(depth[p + stride] > q + 0.32);
        tint =
          1.105 - 0.026 * shadow - 0.111 * s2 - 0.08 * s3 - 0.042 * neighbours;
        if (Z < 0.06) {
          const ix = (a | 0) + S * (b | 0);
          let ao = 0;
          for (let j = -S * 3; j <= S * 3; j += S * 3) {
            ao +=
              Number(top[ix + j - 3] > 0.25) +
              Number(top[ix + j] > 0.25) +
              Number(top[ix + j + 3] > 0.25);
          }
          tint -= ao * 0.021;
        }
        const val = Math.imul(
          ((X * 157) | 0) ^
            Math.imul((Y * 151) | 0, 1829) ^
            Math.imul((Z * 149) | 0, 27839),
          2654435761,
        );
        grain = ((val >>> 24) - 128) * (Z < 0.07 ? 0.057 : 0.026);
      }
      pixels[i] = (c >> 16) * tint + grain;
      pixels[i + 1] = ((c >> 8) & 255) * tint + grain;
      pixels[i + 2] = (c & 255) * tint + grain + (1 - tint) * 14;
      pixels[i + 3] = 255;
    }
  }
  if (frame) frame.depth = depth;
  return pixels;
}
// Each moving mesh is composited against the retained floor depth. Only the
// rectangle around a person is rasterized, so racks can hide limbs correctly.
import { shift, personMesh } from "./crew.js";
export function renderCrew(
  base,
  depth,
  w,
  h,
  view,
  index,
  time,
  buffer = new Uint8ClampedArray(base.length),
) {
  buffer.set(base);
  const { project, scale } = perspective(w, h, view);
  const actors = shift(index, time)
    .map((actor) => ({ actor, p: project([actor.x, actor.y, 1]) }))
    .sort((a, b) => a.p[2] - b.p[2]);
  for (const { actor, p } of actors) {
    const s = scale * (1 + p[2] / D),
      r = Math.ceil(1.95 * s + 2);
    const x = Math.max(0, Math.floor(p[0] - r)),
      y = Math.max(0, Math.floor(p[1] - r));
    const W = Math.min(w - x, 2 * r),
      H = Math.min(h - y, 2 * r);
    if (W <= 0 || H <= 0 || p[0] + r < 0 || p[1] + r < 0) continue;
    const zbuf = new Float32Array(W * H),
      rgb = new Uint32Array(W * H);
    for (let j = 0; j < H; j++) {
      const row = (y + j) * w + x;
      zbuf.set(depth.subarray(row, row + W), j * W);
    }
    const local = (a) => {
      const q = project(a);
      q[0] -= x;
      q[1] -= y;
      return q;
    };
    const centre = local([actor.x - 0.19, actor.y + 0.13, 0.046]);
    for (let i = 0; i < 12; i++) {
      const at = (j) =>
        local([
          actor.x - 0.19 + 0.6 * Math.cos((j * Math.PI) / 6),
          actor.y + 0.13 + 0.36 * Math.sin((j * Math.PI) / 6),
          0.046,
        ]);
      triangle(zbuf, rgb, W, H, centre, at(i), at(i + 1), 1);
    }
    const faces = personMesh(actor),
      points = new Map();
    const get = (a) => {
      if (!points.has(a)) points.set(a, local(a));
      return points.get(a);
    };
    for (const [a, b, c, d, col] of faces) {
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2];
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      const k =
        0.83 +
        (0.14 * nx + 0.115 * ny + 0.19 * nz) /
          (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      const shade =
        (Math.min(255, k * (col >> 16)) << 16) |
        (Math.min(255, k * ((col >> 8) & 255)) << 8) |
        Math.min(255, k * (col & 255));
      const A = get(a),
        B = get(b),
        C = get(c);
      triangle(zbuf, rgb, W, H, A, B, C, shade);
      triangle(zbuf, rgb, W, H, A, C, get(d), shade);
    }
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const color = rgb[j * W + i];
        if (!color) continue;
        const b = ((j + y) * w + i + x) * 4;
        if (color === 1) {
          for (let k = 0; k < 3; k++) buffer[b + k] *= 0.72;
          continue;
        }
        buffer[b] = color >> 16;
        buffer[b + 1] = (color >> 8) & 255;
        buffer[b + 2] = color & 255;
        buffer[b + 3] = 255;
      }
  }
  return buffer;
}
