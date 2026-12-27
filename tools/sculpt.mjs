// Turns the clay into assets/family.bin.  usage: node tools/sculpt.mjs MESHOPTIMIZER_DIR [only,these] [out]
import { writeFileSync, mkdirSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mesh, normals, occlusion, triNormals } from './sdf.mjs';
import * as H from './heads.mjs';
import * as B from './bodies.mjs';

const jobs = {};
const add = (name, f, c, lo, hi, h, keep, morphs, aoR) => jobs[name] = { f, c, lo, hi, h, keep, morphs, aoR };
for (const [k, P] of Object.entries(H.HEADS)) {
  add(`${k}.head`, H.headField(P), H.headPaint(P), [-.105, -.25, -.125], [.105, .15 * P.long, .135], .0019, k === 'guest' ? 3500 : k === 'plain' ? 6000 : 9000, H.headMorphs(P), .03);
  if (H.HAIR[k]) { const c = H.HAIR[k].color; add(`${k}.hair`, H.HAIR[k].f(P), (x, y, z, a, b, d, ao) => c.map(q => q * (.35 + .75 * ao)), [-.125, -.15, -.145], [.125, .19, .125], .0021, 5000, null, .02); }
  if (H.TEETH[k]) add(`${k}.teeth`, H.teethField(P, H.TEETH[k]), (x, y, z, a, b, d, ao) => (k === 'sister' ? [.8, .76, .66] : k === 'mother' ? [.80, .74, .58] : [.55, .44, .26]).map((q, i) => q * (.25 + .75 * ao ** (1 + i * .3))), [-.05, -.10, .02], [.05, -.03, .10], .0011, 2600, H.teethMorphs(P), .012);
}
const wrap = o => [(x, y, z) => o.f(x, y, z), (x, y, z, a, b, c, ao) => o.c(x, y, z, [a, b, c], ao)];
for (const [k, o] of Object.entries(B.TORSO)) add(`${k}.torso`, ...wrap(o), [-.27, .44, -.19], [.27, k === 'guest' ? 1.45 : 1.18, .19], .0052, 4500, null, .05);
for (const [k, o] of Object.entries(B.LEGS)) add(`${k}.legs`, ...wrap(o), [-.24, -.01, -.13], [.24, .64, .60], .0062, 3200, null, .07);
for (const [k, A] of Object.entries(B.ARMS)) {
  add(`${k}.upper`, ...wrap(B.upperArm(A)), [-.07, -.34, -.07], [.07, .07, .07], .0060, 450, null, .03);
  for (const p of k === 'dog' || k === 'guest' ? ['reach'] : k === 'player' ? ['grip', 'flat'] : ['grip', 'reach'])
    add(`${k}.${p}`, ...wrap(B.foreArm(A, p)), [-.13, -.13, -.06], [.09, .06, p === 'grip' ? .42 : .50], .0025, 3400, null, .02);
}
add('gran.gown', ...wrap(B.GOWN), [-.32, .0, -.30], [.32, 1.62, .30], .0085, 6000, null, .07);
add('gran.foot', ...wrap(B.FOOT), [-.06, -.01, -.11], [.06, .37, .14], .0028, 2200, null, .02);
add('dog.body', ...wrap(B.DOG), [-.21, -.01, -.78], [.21, .42, .20], .0052, 7000, null, .05);
add('food.meat', ...wrap(B.MEAT), [-.11, -.01, -.075], [.14, .075, .075], .0023, 3500, null, .02);
add('food.greens', ...wrap(B.GREENS), [-.12, -.01, -.12], [.12, .06, .12], .0023, 4500, null, .02);

async function build(name, moDir) {
  const { MeshoptSimplifier: S, MeshoptEncoder: E } = await import(pathToFileURL(join(moDir, 'index.js')).href);
  await S.ready; await E.ready;
  const j = jobs[name], raw = mesh(j.f, j.lo, j.hi, j.h);
  const N0 = normals(j.f, raw.pos, j.h * .6), A0 = occlusion(j.f, raw.pos, N0, j.aoR), n = raw.pos.length / 3;
  const attr = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const c = j.c(raw.pos[i * 3], raw.pos[i * 3 + 1], raw.pos[i * 3 + 2], N0[i * 3], N0[i * 3 + 1], N0[i * 3 + 2], A0[i]);
    attr.set([N0[i * 3], N0[i * 3 + 1], N0[i * 3 + 2], ...c], i * 6);
  }
  const want = Math.min(raw.tri.length, j.keep * 3 * 2);
  let [tri] = S.simplifyWithAttributes(raw.tri, raw.pos, 3, attr, 6, [.35, .35, .35, .9, .9, .9], null, want, .02, []);
  tri = new Uint32Array(tri);
  const [remap, unique] = E.reorderMesh(tri, true, true);
  const pos = new Float32Array(unique * 3), nor = new Float32Array(unique * 3), col = new Uint8Array(unique * 4);
  for (let i = 0; i < n; i++) {
    const r = remap[i]; if (r === 0xffffffff) continue;
    pos.set(raw.pos.subarray(i * 3, i * 3 + 3), r * 3); nor.set(N0.subarray(i * 3, i * 3 + 3), r * 3);
    for (let q = 0; q < 3; q++) col[r * 4 + q] = Math.max(0, Math.min(255, Math.sqrt(Math.max(0, attr[i * 6 + 3 + q])) * 255));   // sqrt = cheap gamma
    col[r * 4 + 3] = 255;
  }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  const sz = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const P16 = new Uint16Array(pos.length), N8 = new Int8Array(nor.length);
  for (let i = 0; i < pos.length; i++) { P16[i] = Math.round((pos[i] - lo[i % 3]) / sz * 65535); N8[i] = Math.round(nor[i] * 127); }
  const out = { name, lo, sz, verts: unique, tris: tri.length / 3, parts: { p: P16, n: N8, c: col, i: unique < 65536 ? new Uint16Array(tri) : tri }, morphs: [] };
  if (j.morphs) for (const [m, g] of Object.entries(j.morphs)) {
    const D = new Float32Array(pos.length), Q = new Float32Array(pos.length); let big = 1e-6;
    for (let i = 0; i < pos.length; i += 3) { const d = g(pos[i], pos[i + 1], pos[i + 2]); for (let q = 0; q < 3; q++) { D[i + q] = d[q]; Q[i + q] = pos[i + q] + d[q]; big = Math.max(big, Math.abs(d[q])); } }
    const a = triNormals(pos, tri), b = triNormals(Q, tri), dn = new Int8Array(pos.length), dp = new Int16Array(pos.length);
    for (let i = 0; i < pos.length; i++) { dp[i] = Math.round(D[i] / big * 32767); dn[i] = Math.max(-127, Math.min(127, Math.round((b[i] - a[i]) * 63))); }
    out.morphs.push({ name: m, scale: big }); out.parts['d' + m] = dp; out.parts['e' + m] = dn;
  }
  return out;
}

if (isMainThread) {
  const [moDir, only = '', dest = 'assets/family.bin'] = process.argv.slice(2);
  const pick = Object.keys(jobs).filter(n => !only || only.split(',').some(o => n.startsWith(o)));
  const order = Object.keys(jobs).filter(n => pick.includes(n)), todo = [...order], done = {};
  const t0 = Date.now();
  await Promise.all(Array.from({ length: 4 }, () => new Promise((ok, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { moDir } });
    const next = () => { const n = todo.shift(); n ? w.postMessage(n) : (w.terminate(), ok()); };
    w.on('message', m => { if (m.name) { done[m.name] = m; } next(); });
    w.on('error', bad);
  })));
  const head = [], bufs = []; let off = 0, tris = 0, verts = 0;
  for (const n of order) {
    const m = done[n], parts = {};
    for (const [k, a] of Object.entries(m.parts)) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; parts[k] = [off, a.length]; bufs.push(b, Buffer.alloc(pad)); off += b.length + pad; }
    head.push({ name: n, lo: m.lo, sz: m.sz, verts: m.verts, wide: m.verts >= 65536, parts, morphs: m.morphs }); tris += m.tris; verts += m.verts;
  }
  let H = Buffer.from(JSON.stringify(head)); H = Buffer.concat([H, Buffer.alloc((4 - H.length % 4) % 4, 32)]);
  const L = Buffer.alloc(4); L.writeUInt32LE(H.length);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, Buffer.concat([L, H, ...bufs]));
  console.log(`${order.length} pieces, ${verts} verts, ${tris} tris, ${((off + H.length) / 1e6).toFixed(2)} MB in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
} else {
  parentPort.on('message', async n => parentPort.postMessage(await build(n, workerData.moDir)));
  parentPort.postMessage({});
}
