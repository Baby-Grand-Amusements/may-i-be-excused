/* Reads assets/family.json: every sculpted piece in one file. Layout is written by tools/sculpt.mjs. */
(function (root) {
  const LIN = new Float32Array(256).map((_, i) => (i / 255) ** 2);      // undo the sqrt the sculptor stored

  class Clay {
    constructor(buffer) {
      const n = new DataView(buffer).getUint32(0, true);
      this.buffer = buffer;
      this.base = 4 + n;
      this.pieces = {};
      this.cache = {};
      for (const p of JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n)))) this.pieces[p.name] = p;
    }
    /* base64 lines, as written by tools/pack.mjs, back into one buffer */
    static unpack(lines) {
      const parts = lines.map(l => Uint8Array.from(atob(l), c => c.charCodeAt(0))), all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0;
      for (const p of parts) { all.set(p, at); at += p.length; }
      return all.buffer;
    }
    data(name) {
      if (this.cache[name]) return this.cache[name];
      const p = this.pieces[name];
      if (!p) throw new Error('no such piece: ' + name);
      const get = (k, T) => new T(this.buffer, this.base + p.parts[k][0], p.parts[k][1]);
      const q = get('p', Uint16Array), nq = get('n', Int8Array), cq = get('c', Uint8Array);
      const positions = new Float32Array(q.length), normals = new Float32Array(q.length), colors = new Float32Array(p.verts * 4), uvs = new Float32Array(p.verts * 2);
      for (let i = 0; i < q.length; i++) { positions[i] = p.lo[i % 3] + q[i] / 65535 * p.sz; normals[i] = nq[i] / 127; }
      for (let i = 0; i < p.verts; i++) {
        for (let k = 0; k < 3; k++) colors[i * 4 + k] = LIN[cq[i * 4 + k]];
        colors[i * 4 + 3] = 1;
        uvs[i * 2] = Math.atan2(positions[i * 3], positions[i * 3 + 2]) * .16; uvs[i * 2 + 1] = positions[i * 3 + 1];
      }
      const morphs = p.morphs.map(m => {
        const d = get('d' + m.name, Int16Array), e = get('e' + m.name, Int8Array);
        const mp = new Float32Array(d.length), mn = new Float32Array(d.length);
        for (let i = 0; i < d.length; i++) { mp[i] = positions[i] + d[i] / 32767 * m.scale; mn[i] = normals[i] + e[i] / 63; }
        return { name: m.name, positions: mp, normals: mn };
      });
      return this.cache[name] = { positions, normals, colors, uvs, indices: p.wide ? get('i', Uint32Array) : get('i', Uint16Array), morphs };
    }
    /* A Babylon mesh of the piece. Pieces with morphs get mesh.face = { jaw, smile, melt } dials. */
    mesh(name, scene, material, tint) {
      const d = this.data(name), m = new BABYLON.Mesh(name, scene), v = new BABYLON.VertexData();
      v.positions = d.positions; v.normals = d.normals; v.indices = d.indices; v.uvs = d.uvs;
      v.colors = tint ? d.colors.map((c, i) => i % 4 === 3 ? 1 : c * tint[i % 4]) : d.colors;
      v.applyToMesh(m);
      m.material = material;
      m.hasVertexAlpha = false;
      if (d.morphs.length) {
        const mgr = new BABYLON.MorphTargetManager(scene); m.face = {};
        for (const t of d.morphs) {
          const mt = new BABYLON.MorphTarget(t.name, 0, scene);
          mt.setPositions(t.positions); mt.setNormals(t.normals); mgr.addTarget(mt); m.face[t.name] = mt;
        }
        m.morphTargetManager = mgr;
      }
      return m;
    }
  }
  root.Clay = Clay;
})(globalThis);
