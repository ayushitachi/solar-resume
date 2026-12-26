// A small sculpting kit. A figure is a list of soft shapes, each one a distance field, that melt into one another. The
// surface is found with surface nets and pulled onto the exact shape, so a light mesh still carries fine normals.
export const V = (x = 0, y = 0, z = 0) => [x, y, z];
const { hypot, max, min, abs, exp, sin, cos, atan2, sqrt } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const step = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;

// Shapes. Each returns a function from a point to a distance, below zero inside.
export const ball = (c, r) => {
  const [a, b, d] = typeof r === 'number' ? [r, r, r] : r;
  return (x, y, z) => {
    const p = (x - c[0]) / a,
      q = (y - c[1]) / b,
      s = (z - c[2]) / d,
      k = hypot(p, q, s),
      g = hypot(p / a, q / b, s / d);
    return g < 1e-9 ? -min(a, b, d) : (k * (k - 1)) / g;
  };
};
/** A limb between two points, thicker at one end. ring: how far folds stand out, as a function of the way along, 0 to 1. */
export const limb = (a, b, ra, rb, ring) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  return (x, y, z) => {
    const px = x - a[0],
      py = y - a[1],
      pz = z - a[2],
      t = clamp((px * d[0] + py * d[1] + pz * d[2]) / l2);
    let r = ra + (rb - ra) * t;
    const qx = px - d[0] * t,
      qy = py - d[1] * t,
      qz = pz - d[2] * t;
    if (ring) r += ring(t, atan2(qx, qz));
    return hypot(qx, qy, qz) - r;
  };
};
export const slab = (c, h, r = 0.01, turn = 0, tip = 0) => {
  const cy = cos(turn),
    sy = sin(turn),
    cx = cos(tip),
    sx = sin(tip);
  return (x, y, z) => {
    x -= c[0];
    y -= c[1];
    z -= c[2];
    const u = x * cy - z * sy,
      w0 = x * sy + z * cy,
      v = y * cx - w0 * sx,
      w = y * sx + w0 * cx,
      a = abs(u) - h[0] + r,
      b = abs(v) - h[1] + r,
      d = abs(w) - h[2] + r;
    return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r;
  };
};
/** A ring lying flat, unless tipped forward. */
export const ring = (c, R, r, tip = 0, sq = 1) => {
  const cx = cos(tip),
    sx = sin(tip);
  return (x, y, z) => {
    x -= c[0];
    y -= c[1];
    z -= c[2];
    const v = y * cx - z * sx,
      w = (y * sx + z * cx) / sq;
    return (hypot(hypot(x, w) - R, v) - r) * min(1, sq);
  };
};
/** Cloth hanging round the middle: an oval whose size changes with height, gathered into folds. */
export const drape = ({ top, foot, wide, deep, fold, count = 9, mid = [0, 0], twist = 0, slack = 0.72 }) => {
  return (x, y, z) => {
    const h = clamp((y - foot) / (top - foot)),
      m = typeof mid === 'function' ? mid(h) : mid,
      px = x - m[0],
      pz = z - m[1],
      a = wide(h),
      b = deep(h),
      th = atan2(px / a, pz / b) + twist * h,
      f = fold(h),
      wave =
        sin(th * count + sin(h * 5) * 0.8) * 0.55 +
        sin(th * (count * 2 - 1) + 2 + h * 3) * 0.28 +
        sin(th * (count - 4) + 4.1 - h * 2) * 0.4,
      k = hypot(px / a, pz / b),
      side = (k - 1) * min(a, b) - f * wave,
      up = max(y - top, foot - y);
    return max(side * slack, up);
  };
};
export const cut =
  (a, b, k = 0.004) =>
  (x, y, z) => {
    const p = a(x, y, z),
      q = -b(x, y, z),
      h = max(k - abs(p - q), 0) / k;
    return max(p, q) + h * h * k * 0.25;
  };
export const join =
  (k, ...l) =>
  (x, y, z) => {
    let d = l[0](x, y, z);
    for (let i = 1; i < l.length; i++) {
      const e = l[i](x, y, z),
        h = max(k - abs(d - e), 0) / k;
      d = min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
export const rough = (a, f) => (x, y, z) => {
  const d = a(x, y, z);
  return abs(d) < 0.05 ? d - f(x, y, z) : d;
};
const hash = (x, y, z) => {
  const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export const noise = (x, y, z) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    s = (t) => t * t * (3 - 2 * t),
    u = s(x - i),
    v = s(y - j),
    w = s(z - k);
  let r = 0;
  for (let c = 0; c < 8; c++) {
    const a = c & 1,
      b = (c >> 1) & 1,
      d = c >> 2;
    r += hash(i + a, j + b, k + d) * (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w);
  }
  return r * 2 - 1;
};

/** Materials, in the order the shader reads them. Anything left over is the main cloth. */
export const LOOKS = ['trim', 'dark', 'metal', 'skin', 'glass', 'light'];

/**
 * parts: { d, look, bone, sway, k }. bone: a number, or a function of a point giving [[bone, weight], ...].
 * sway: how freely the cloth moves in the wind here. k: how softly the part melts into the ones before it.
 */
export function sculpt(parts, { lo, hi, cell, soft = 0.022, edge = 0.0035, allow = () => 1, kin = () => true }) {
  const near = new Float64Array(parts.length);
  const at = (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < parts.length; i++) {
      const e = parts[i].d(x, y, z),
        k = parts[i].k ?? 0.006,
        h = max(k - abs(d - e), 0) / k;
      near[i] = e;
      d = min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1),
    [nx, ny, nz] = n,
    grid = new Float32Array(nx * ny * nz),
    id = (i, j, k) => (k * ny + j) * nx + i;
  // Look closely only where the surface can be.
  const coarse = 4;
  for (let k = 0; k < nz; k += coarse)
    for (let j = 0; j < ny; j += coarse)
      for (let i = 0; i < nx; i += coarse) {
        const c = coarse / 2,
          mid = at(lo[0] + (i + c) * cell, lo[1] + (j + c) * cell, lo[2] + (k + c) * cell),
          far = abs(mid) > cell * coarse * 2.4;
        for (let kk = k; kk < min(k + coarse, nz); kk++)
          for (let jj = j; jj < min(j + coarse, ny); jj++)
            for (let ii = i; ii < min(i + coarse, nx); ii++)
              grid[id(ii, jj, kk)] = far ? mid : at(lo[0] + ii * cell, lo[1] + jj * cell, lo[2] + kk * cell);
      }
  const which = new Int32Array(nx * ny * nz).fill(-1),
    pos = [],
    index = [];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let cx = 0,
          cy = 0,
          cz = 0,
          c = 0;
        const g = (a, b, d) => grid[id(i + a, j + b, k + d)];
        for (const [a, b] of EDGES) {
          const u = g(...a),
            v = g(...b);
          if (u < 0 === v < 0) continue;
          const t = u / (u - v);
          cx += mix(a[0], b[0], t);
          cy += mix(a[1], b[1], t);
          cz += mix(a[2], b[2], t);
          c++;
        }
        if (!c) continue;
        which[id(i, j, k)] = pos.length / 3;
        pos.push(lo[0] + (i + cx / c) * cell, lo[1] + (j + cy / c) * cell, lo[2] + (k + cz / c) * cell);
      }
  const quad = (a, b, c, d, flip) => {
    if (min(a, b, c, d) < 0) return;
    if (flip) index.push(a, c, b, b, c, d);
    else index.push(a, b, c, b, d, c);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = grid[id(i, j, k)] < 0,
          w = (a, b, c) => which[id(i - a, j - b, k - c)];
        if (s !== grid[id(i + 1, j, k)] < 0) quad(w(0, 1, 1), w(0, 0, 1), w(0, 1, 0), w(0, 0, 0), !s);
        if (s !== grid[id(i, j + 1, k)] < 0) quad(w(1, 0, 1), w(0, 0, 1), w(1, 0, 0), w(0, 0, 0), s);
        if (s !== grid[id(i, j, k + 1)] < 0) quad(w(1, 1, 0), w(0, 1, 0), w(1, 0, 0), w(0, 0, 0), !s);
      }
  const count = pos.length / 3,
    normal = new Float32Array(count * 3),
    look = new Float32Array(count * 6),
    bone = new Float32Array(count * 3),
    shade = new Float32Array(count),
    sway = new Float32Array(count);
  const slope = (x, y, z, e) => {
    const a = at(x + e, y, z) - at(x - e, y, z),
      b = at(x, y + e, z) - at(x, y - e, z),
      c = at(x, y, z + e) - at(x, y, z - e),
      l = hypot(a, b, c) || 1;
    return [a / l, b / l, c / l, l / (2 * e)];
  };
  for (let v = 0; v < count; v++) {
    let [x, y, z] = pos.slice(v * 3, v * 3 + 3);
    const x0 = x,
      y0 = y,
      z0 = z;
    for (let t = 0; t < 3; t++) {
      const [a, b, c, g] = slope(x, y, z, cell * 0.3),
        d = clamp(at(x, y, z) / max(g, 0.5), -cell * 0.35, cell * 0.35);
      x -= a * d;
      y -= b * d;
      z -= c * d;
    }
    if (hypot(x - x0, y - y0, z - z0) > cell) [x, y, z] = [x0, y0, z0];
    pos[v * 3] = x;
    pos[v * 3 + 1] = y;
    pos[v * 3 + 2] = z;
    const [a, b, c] = slope(x, y, z, 0.0022);
    normal.set([a, b, c], v * 3);
    // How much of the open air this point can see.
    let shut = 0;
    [0.008, 0.02, 0.045, 0.085].forEach((far, i) => {
      shut += max(far - at(x + a * far, y + b * far, z + c * far), 0) / far / (1.4 + i * 0.35);
    });
    shade[v] = clamp(1 - shut * 0.62);
    at(x, y, z);
    let sum = 0,
      least = 1e9;
    for (const d of near) least = min(least, d);
    const w = Array.from(near, (d) => {
      const k = exp(-(d - least) / edge);
      sum += k;
      return k;
    });
    const joints = new Map();
    parts.forEach((p, i) => {
      const l = LOOKS.indexOf(p.look);
      if (l >= 0) look[v * 6 + l] += w[i] / sum;
      sway[v] += ((typeof p.sway === 'function' ? p.sway(x, y, z) : (p.sway ?? 0)) * w[i]) / sum;
      const k = exp(-(near[i] - least) / soft);
      if (k < 0.02) return;
      for (const [b, m] of typeof p.bone === 'function' ? p.bone(x, y, z) : [[p.bone, 1]]) {
        joints.set(b, (joints.get(b) ?? 0) + k * m * allow(b, x));
      }
    });
    const sorted = [...joints].sort((p, q) => q[1] - p[1]),
      two = [sorted[0], sorted.slice(1).find((q) => kin(sorted[0][0], q[0])) ?? [sorted[0][0], 0]]; // only bones that meet share skin
    bone.set([two[0][0], two[1][0], two[0][1] / (two[0][1] + two[1][1])], v * 3);
  }
  return { count, pos, normal, look, bone, shade, sway, index };
}
/** Add a cord to a finished model. These are too thin for the grid that finds the other shapes. */
export function cord(m, a, b, r, look, { sag = 0, bone = 0, parts = 10 } = {}) {
  const start = m.count,
    d = b.map((v, i) => v - a[i]),
    l = hypot(...d),
    f = d.map((v) => v / l),
    s0 = abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
    cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
    unit = (p) => p.map((v) => v / hypot(...p)),
    u = unit(cross(s0, f)),
    v = cross(f, u),
    grow = (old, more) => {
      const x = new Float32Array(old.length + more.length);
      x.set(old);
      x.set(more, old.length);
      return x;
    },
    normal = [],
    mark = [],
    joint = [];
  for (let i = 0; i <= parts; i++)
    for (let k = 0; k < 5; k++) {
      const t = i / parts,
        c = cos(k * 1.2566),
        s = sin(k * 1.2566),
        n = u.map((q, j) => q * c + v[j] * s);
      m.pos.push(...n.map((q, j) => a[j] + d[j] * t + q * r - (j === 1 ? sag * sin(t * Math.PI) : 0)));
      normal.push(...n);
      mark.push(...LOOKS.map((q) => (q === look ? 1 : 0)));
      joint.push(bone, bone, 1);
      if (i < parts) {
        const p = start + i * 5 + k,
          q = start + i * 5 + ((k + 1) % 5);
        m.index.push(p, q, p + 5, q, q + 5, p + 5);
      }
    }
  const n = (parts + 1) * 5;
  m.normal = grow(m.normal, normal);
  m.look = grow(m.look, mark);
  m.bone = grow(m.bone, joint);
  m.shade = grow(m.shade, Array(n).fill(0.9));
  m.sway = grow(m.sway, Array(n).fill(0));
  m.count += n;
}
const EDGES = [];
for (let a = 0; a < 8; a++)
  for (const b of [1, 2, 4])
    if (!(a & b)) {
      const p = (c) => [c & 1, (c >> 1) & 1, c >> 2];
      EDGES.push([p(a), p(a | b)]);
    }

/** Put a model into as few bytes as it needs: 24 for each point. See src/engine/figure.ts for the reader. */
export function pack(m) {
  const big = m.count > 65535,
    span = m.pos.reduce((a, b) => max(a, abs(b)), 0) * 1.0001,
    head = 16,
    out = Buffer.alloc(head + m.count * 24 + m.index.length * (big ? 4 : 2)),
    byte = (x) => Math.round(clamp(x) * 255);
  out.writeUInt32LE(0x59414c43, 0);
  out.writeUInt32LE(m.count, 4);
  out.writeUInt32LE(m.index.length, 8);
  out.writeFloatLE(span, 12);
  // One kind of number after another, which squeezes better than point by point.
  let o = head;
  for (let v = 0; v < m.count; v++, o += 8)
    for (let i = 0; i < 3; i++) out.writeInt16LE(Math.round((m.pos[v * 3 + i] / span) * 32767), o + i * 2);
  for (let v = 0; v < m.count; v++, o += 4) {
    for (let i = 0; i < 3; i++) out.writeInt8(Math.round(m.normal[v * 3 + i] * 127), o + i);
    out.writeInt8(Math.round(clamp(m.shade[v]) * 127), o + 3);
  }
  for (let v = 0; v < m.count; v++, o += 4) {
    out[o] = m.bone[v * 3];
    out[o + 1] = m.bone[v * 3 + 1];
    out[o + 2] = byte(m.bone[v * 3 + 2]);
    out[o + 3] = byte(m.sway[v]);
  }
  for (let v = 0; v < m.count; v++, o += 8) for (let i = 0; i < 6; i++) out[o + i] = byte(m.look[v * 6 + i]);
  for (const i of m.index) {
    if (big) out.writeUInt32LE(i, o);
    else out.writeUInt16LE(i, o);
    o += big ? 4 : 2;
  }
  return out;
}
void sqrt;
