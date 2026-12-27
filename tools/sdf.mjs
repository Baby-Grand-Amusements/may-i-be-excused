// A small digital-clay kit: distance fields in, tidy triangle meshes out.
export const { abs, min, max, sqrt, sin, cos, PI, hypot, exp, floor, atan2, pow, sign } = Math;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const sst = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sphere = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
export const ell = (x, y, z, a, b, c) => {
  const k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2);
  const k1 = sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2);
  return k1 < 1e-9 ? -min(a, b, c) : k0 * (k0 - 1) / k1;
};
// Capsule from A to B whose radius goes ra -> rb.
export const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz));
  return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - mix(ra, rb, t);
};
export const box = (x, y, z, a, b, c, r = 0) => {
  const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
export const torus = (x, y, z, R, r) => hypot(hypot(x, z) - R, y) - r;

const H = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export const noise = (x, y, z) => {
  const X = floor(x), Y = floor(y), Z = floor(z), f = t => t * t * (3 - 2 * t);
  const u = f(x - X), v = f(y - Y), w = f(z - Z);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(H(X, Y, Z), H(X + 1, Y, Z), u), L(H(X, Y + 1, Z), H(X + 1, Y + 1, Z), u), v),
    L(L(H(X, Y, Z + 1), H(X + 1, Y, Z + 1), u), L(H(X, Y + 1, Z + 1), H(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
};
export const fbm = (x, y, z, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.01; z *= 2.02; a *= .5; } return s; };

/* Naive surface nets with block skipping. Returns positions + triangles. */
export function mesh(f, lo, hi, h) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n;
  const g = new Float32Array(nx * ny * nz).fill(1), B = 6, id = (i, j, k) => i + nx * (j + ny * k);
  const reach = B * h * .5 * 1.7321 * 1.7 + h * 2;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h);
    const skip = abs(d) > reach;
    for (let c = k; c < min(k + B, nz); c++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++)
      g[id(a, b, c)] = skip ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h);
  }
  const at = new Int32Array(nx * ny * nz).fill(-1), P = [], T = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = [];
    for (let c = 0; c < 8; c++) { v[c] = g[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, e = 0;
    for (let a = 0; a < 8; a++) for (let s = 1; s < 8; s <<= 1) {
      const b = a | s; if (b === a || (v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + (s === 1 ? t : 0); y += (a >> 1 & 1) + (s === 2 ? t : 0); z += (a >> 2) + (s === 4 ? t : 0); e++;
    }
    at[id(i, j, k)] = P.length / 3;
    P.push(lo[0] + (i + x / e) * h, lo[1] + (j + y / e) * h, lo[2] + (k + z / e) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? T.push(a, c, b, a, d, c) : T.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== g[id(i + 1, j, k)] < 0) quad(at[id(i, j, k)], at[id(i, j - 1, k)], at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], s);
    if (s !== g[id(i, j + 1, k)] < 0) quad(at[id(i, j, k)], at[id(i, j, k - 1)], at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], s);
    if (s !== g[id(i, j, k + 1)] < 0) quad(at[id(i, j, k)], at[id(i - 1, j, k)], at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], s);
  }
  return { pos: new Float32Array(P), tri: new Uint32Array(T) };
}

export function normals(f, pos, e = .0012) {
  const N = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1;
    N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l;
  }
  return N;
}
// How boxed-in each point is, measured by walking out along the normal.
export function occlusion(f, pos, N, R = .03) {
  const A = new Float32Array(pos.length / 3);
  for (let i = 0; i < A.length; i++) {
    let o = 0, w = 1;
    for (let s = 1; s <= 5; s++) { const h = R * s / 5; o += w * max(0, h - f(pos[i * 3] + N[i * 3] * h, pos[i * 3 + 1] + N[i * 3 + 1] * h, pos[i * 3 + 2] + N[i * 3 + 2] * h)) / R; w *= .8; }
    A[i] = clamp(1 - o * .9);
  }
  return A;
}
// Area-weighted normals straight from triangles, for the deformed (morphed) shapes.
export function triNormals(pos, tri) {
  const N = new Float32Array(pos.length);
  for (let t = 0; t < tri.length; t += 3) {
    const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const i of [a, b, c]) { N[i] += nx; N[i + 1] += ny; N[i + 2] += nz; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
