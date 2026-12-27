/* The family, as puppets. A Person is told what to look at and what mood it is in; it works out the rest. */
(function (root) {
  const B = BABYLON, V = (x, y, z) => new B.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const D = Math.PI / 180;

  /* Shared surfaces */
  function materials(scene) {
    const pbr = (name, rough, o = {}) => { const m = new B.PBRMaterial(name, scene); m.metallic = 0; m.roughness = rough; m.albedoColor = B.Color3.White(); m.maxSimultaneousLights = 5; Object.assign(m, o); return m; };
    const pores = Paint.tex(scene, Paint.normal(Paint.pores(), 1.4), 26, 26), weave = Paint.tex(scene, Paint.normal(Paint.weave(), 2.2), 34, 34);
    const M = {
      skin: pbr('skin', .40), cloth: pbr('cloth', .92), hair: pbr('hair', .46), teeth: pbr('teeth', .22), china: pbr('china', .16), wet: pbr('wet', .13), wood: pbr('wood', .55),
      metal: pbr('metal', .24, { albedoColor: new B.Color3(.55, .52, .46) }), brass: pbr('brass', .32, { albedoColor: new B.Color3(.52, .33, .10) }), leather: pbr('leather', .62, { albedoColor: new B.Color3(.10, .045, .025) }),
      wax: pbr('wax', .42, { albedoColor: new B.Color3(.80, .72, .55), emissiveColor: new B.Color3(.10, .045, .012) }),
      void: new B.StandardMaterial('void', scene),
    };
    M.skin.bumpTexture = pores; M.skin.bumpTexture.level = .55; M.cloth.bumpTexture = weave; M.cloth.specularIntensity = .25; M.metal.specularIntensity = 2.2; M.brass.specularIntensity = 1.8;
    M.void.disableLighting = true; M.void.emissiveColor = B.Color3.Black(); M.void.fogEnabled = false;
    M.eye = (iris, vein) => { const m = pbr('eye', .06, { albedoTexture: Paint.tex(scene, Paint.eye(iris, vein)), specularIntensity: 1.6 }); return m; };
    return M;
  }

  function eyeball(scene, r, mat) {
    const e = B.MeshBuilder.CreateSphere('eyeball', { diameter: r * 2, segments: 20, updatable: true }, scene), p = e.getVerticesData('position'), uv = [];
    for (let i = 0; i < p.length; i += 3) uv.push(p[i + 2] > 0 ? .5 + p[i] / r * .5 : .02, p[i + 2] > 0 ? .5 + p[i + 1] / r * .5 : .02);
    e.setVerticesData('uv', uv); e.material = mat; return e;
  }

  /* Cutlery, built along +z from where it is held */
  function utensil(scene, kind, mat) {
    const parts = [], b = (w, h, d, x, y, z) => { const m = B.MeshBuilder.CreateBox('u', { width: w, height: h, depth: d }, scene); m.position.set(x, y, z); parts.push(m); return m; };
    const handle = B.MeshBuilder.CreateCapsule('u', { radius: .0045, height: .115, tessellation: 8, orientation: B.Vector3.Forward() }, scene); handle.scaling.y = .6; handle.position.z = -.02; parts.push(handle);
    if (kind === 'fork') { b(.006, .0025, .036, 0, 0, .052); b(.021, .0022, .014, 0, 0, .075); for (let i = 0; i < 4; i++) { const t = b(.0027, .002, .046, -.0092 + i * .0061, .0015, .103); t.rotation.x = -.06; } }
    else if (kind === 'knife') { b(.007, .003, .03, 0, 0, .046); const k = B.MeshBuilder.CreateCapsule('u', { radius: .0085, height: .13, tessellation: 8, orientation: B.Vector3.Forward() }, scene); k.scaling.set(1, .10, 1); k.position.z = .115; parts.push(k); }
    else { b(.006, .0025, .044, 0, 0, .054); const s = B.MeshBuilder.CreateSphere('u', { diameterX: .031, diameterY: .009, diameterZ: .046, segments: 10 }, scene); s.position.z = .095; parts.push(s); }
    const m = B.Mesh.MergeMeshes(parts, true); m.name = kind; m.material = mat; return m;
  }

  const UP = .27, FORE = .25;
  /* One arm. Left arms are the right arm in a mirror. */
  class Arm {
    constructor(S, who, side, pose, parent) {
      this.S = S; this.side = side; this.up = new B.TransformNode('up', S.scene); this.fore = new B.TransformNode('fore', S.scene);
      this.up.parent = this.fore.parent = parent; this.poses = {};
      this.upper = S.clay.mesh(who + '.upper', S.scene, S.mat[S.bare.has(who) ? 'skin' : 'cloth'], who === 'dog' ? [.50, .43, .39] : undefined); this.upper.parent = this.up; this.upper.scaling.x = side;
      for (const p of [].concat(pose)) { const m = S.clay.mesh(`${who}.${p}`, S.scene, S.mat.skin, who === 'dog' ? [.50, .43, .39] : undefined); m.parent = this.fore; m.scaling.x = side; this.poses[p] = m; }
      this.pose([].concat(pose)[0]); this.tool = new B.TransformNode('tool', S.scene); this.tool.parent = this.fore;
      this.up.rotationQuaternion = new B.Quaternion(); this.fore.rotationQuaternion = new B.Quaternion(); this.reach = 1;
    }
    pose(p) { for (const k in this.poses) this.poses[k].setEnabled(k === p); this.now = p; }
    set(shoulder, wrist, pole, palm = B.Axis.Y) {
      const k = this.reach, a = UP * k, b = FORE * k, d = wrist.subtract(shoulder), L = clamp(d.length(), .06, a + b - .002), n = d.normalizeToNew();
      const c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), q = pole.subtract(n.scale(B.Vector3.Dot(pole, n))).normalize();
      const elbow = shoulder.add(n.scale(a * c)).add(q.scale(a * Math.sqrt(1 - c * c))), end = shoulder.add(n.scale(L));
      const frame = (node, at, z, y) => { const X = B.Vector3.Cross(y, z).normalize(), Y = B.Vector3.Cross(z, X).normalize(); node.position.copyFrom(at); B.Quaternion.RotationQuaternionFromAxisToRef(X, Y, z, node.rotationQuaternion); };
      const down = elbow.subtract(shoulder).normalize().scale(-1), f = B.Vector3.Cross(B.Axis.X, down); if (f.lengthSquared() < .01) f.copyFrom(B.Axis.Z);
      frame(this.up, shoulder, f.normalize(), down); frame(this.fore, elbow, end.subtract(elbow).normalize(), palm);
      this.up.scaling.setAll(k); this.fore.scaling.setAll(k);
    }
    hold(mesh) { mesh.parent = this.tool; this.tool.position.set(-.030 * this.side, -.024, FORE + .088); }
    /* the same, but `dir` is in the space the shoulder lives in */
    point(dir) { this.aim(dir.applyRotationQuaternion(B.Quaternion.Inverse(this.fore.rotationQuaternion))); }
    /* where the wrist must go so that whatever is held, `len` long and pointing along dir, ends on `tip` */
    wristFor(tip, dir, len, shoulder, pole, palm) {
      const held = tip.subtract(dir.normalizeToNew().scale(len)), off = V(-.030 * this.side, -.024, .088); let w = held.subtract(V(0, 0, .088));
      for (let i = 0; i < 3; i++) { this.set(shoulder, w, pole, palm); w = held.subtract(off.applyRotationQuaternion(this.fore.rotationQuaternion).scale(this.reach)); }
      return w;
    }
    aim(dir) { const z = dir.normalizeToNew(), X = B.Vector3.Cross(B.Axis.Y, z).normalize(), Y = B.Vector3.Cross(z, X); this.tool.rotationQuaternion = B.Quaternion.RotationQuaternionFromAxis(X, Y, z); }
  }

  const BUILD = {   // neck height, shoulder point, eye spec, how far forward they sit
    mother: { neck: 1.105, sh: [.168, .965], iris: ['#9db0a0', '#4d6a5a'], vein: .35, r: .0158, wide: .97 },
    father: { neck: 1.18, sh: [.195, 1.035], iris: ['#8a7a5a', '#4a3a22'], vein: .8, r: .0158, wide: .93, long: 1.16 },
    gran: { neck: 1.00, sh: [.150, .885], wide: .93, long: 1.05 },
    sister: { neck: 1.045, sh: [.138, .920], iris: ['#8fb3c8', '#335a78'], vein: .15, r: .0185, wide: 1.06, long: .9 },
    guest: { neck: 1.42, sh: [.155, 1.27], wide: .86, long: 1.32 },
    plain: { neck: 1.100, sh: [.195, 1.035], torso: 'father', wide: 1 },
  };

  /* A head on a neck that can turn, with eyes that turn faster. */
  class Head {
    constructor(S, who, parent, y, z = -.012) {
      const b = BUILD[who] || { wide: 1 }; this.S = S; this.who = who; this.b = b;
      this.neck = new B.TransformNode(who + '.neck', S.scene); this.neck.parent = parent; this.neck.position.set(0, y, z);
      this.skull = new B.TransformNode(who + '.skull', S.scene); this.skull.parent = this.neck; this.skull.position.set(0, .115, .014);
      this.meshes = []; this.faces = [];
      for (const [p, mat] of [['head', 'skin'], ['hair', 'hair'], ['teeth', 'teeth']]) if (S.clay.pieces[`${who}.${p}`]) { const m = S.clay.mesh(`${who}.${p}`, S.scene, S.mat[mat]); m.parent = this.skull; this.meshes.push(m); if (m.face) this.faces.push(m.face); }
      this.eyes = [];
      if (b.iris || who === 'dog') { const mat = S.mat.eye(b.iris || ['#e8e0c0', '#a8a080'], b.vein ?? 1); for (const s of [-1, 1]) { const e = eyeball(S.scene, b.r || .0158, mat); e.parent = this.skull; e.position.set(s * .0325 * b.wide, 0, .063); this.eyes.push(e); this.meshes.push(e); } }
      if (who === 'gran') for (const s of [-1, 1]) { const e = B.MeshBuilder.CreateSphere('socket', { diameter: .0305, segments: 10 }, S.scene); e.material = S.mat.void; e.parent = this.skull; e.position.set(s * .0325 * b.wide, 0, .0605); this.meshes.push(e); }
      this.yaw = this.pitch = this.roll = 0; this.ey = this.ep = 0; this.tilt = 0; this.dials = { jaw: 0, smile: 0, melt: 0 }; this.want = { jaw: 0, smile: 0, melt: 0 };
    }
    get at() { return this.skull.getAbsolutePosition(); }
    dial(dt, rate = 6) { for (const k in this.dials) { this.dials[k] = toward(this.dials[k], this.want[k], rate, dt); for (const f of this.faces) if (f[k]) f[k].influence = this.dials[k]; } }
    /* look at a world point; `speed` is how quickly the neck follows */
    look(point, dt, speed = 5, eyeSpeed = 14, max = 82) {
      const inv = B.Matrix.Invert(this.neck.parent.computeWorldMatrix(true)), p = B.Vector3.TransformCoordinates(point, inv).subtract(this.neck.position); p.y -= .115;
      const y = clamp(Math.atan2(p.x, p.z), -max * D, max * D), x = clamp(-Math.atan2(p.y, Math.hypot(p.x, p.z)), -40 * D, 52 * D);
      this.yaw = toward(this.yaw, y, speed, dt); this.pitch = toward(this.pitch, x, speed, dt); this.roll = toward(this.roll, this.tilt, speed * .6, dt);
      this.neck.rotation.set(this.pitch, this.yaw, this.roll); return this.gaze(point, dt, eyeSpeed);
    }
    gaze(point, dt, speed = 14) {
      if (!this.eyes.length) return;
      const p = B.Vector3.TransformCoordinates(point, B.Matrix.Invert(this.skull.computeWorldMatrix(true)));
      const y = clamp(Math.atan2(p.x, p.z), -34 * D, 34 * D), x = clamp(-Math.atan2(p.y, Math.hypot(p.x, p.z)), -20 * D, 24 * D);
      this.ey = toward(this.ey, y, speed, dt); this.ep = toward(this.ep, x, speed, dt);
      const cross = Math.atan2(.03, Math.max(.3, p.length())); this.eyes.forEach((e, i) => e.rotation.set(this.ep, this.ey + (i ? -cross : cross), 0));
    }
  }

  /* Someone sitting at the table. */
  class Person {
    constructor(S, who, seat) {
      const b = BUILD[who]; this.S = S; this.who = who; this.b = b; this.seat = seat;
      this.root = new B.TransformNode(who, S.scene); this.spine = new B.TransformNode(who + '.spine', S.scene); this.spine.parent = this.root; this.spine.position.y = .55;
      const t = S.clay.mesh((b.torso || who) + '.torso', S.scene, S.mat.cloth); t.parent = this.spine; t.position.y = -.55; this.torso = t;
      this.legs = S.clay.mesh((b.torso || who) + '.legs', S.scene, S.mat.cloth); this.legs.parent = this.root;
      this.head = new Head(S, who, this.spine, b.neck + .038 - .55);
      const armOf = who === 'plain' ? 'father' : who, grip = who !== 'guest';
      this.R = new Arm(S, armOf, 1, grip ? ['grip', 'reach'] : 'reach', this.spine); this.L = new Arm(S, armOf, -1, grip ? ['grip', 'reach'] : 'reach', this.spine);
      if (grip) { this.fork = utensil(S.scene, 'fork', S.mat.metal); this.spoon = utensil(S.scene, 'spoon', S.mat.metal); this.R.hold(this.fork); this.R.hold(this.spoon); this.knife = utensil(S.scene, 'knife', S.mat.metal); this.L.hold(this.knife); this.cutlery(false); }
      this.phase = Math.random(); this.period = 3.6 + Math.random() * 1.6; this.mode = 'eat'; this.lean = 0; this.leanTo = 0; this.near = 0; this.nearTo = 0; this.shake = 0; this.glance = 0; this.nextGlance = 2 + Math.random() * 6;
      this.place(0);
    }
    cutlery(fork) { this.fork?.setEnabled(fork); this.spoon?.setEnabled(!fork); }
    place(near) { const s = this.seat; this.root.position.set(s.x + (s.nx || 0) * near, (s.y || 0) + (s.ny || 0) * near, s.z + (s.nz || 0) * near); this.root.rotation.y = s.ry + (s.nr || 0) * near; }
    show(v) { this.root.setEnabled(v); }
    /* mode: eat | freeze | watch | call | still.  eye: world point of the player's eyes */
    update(dt, eye) {
      this.near = toward(this.near, this.nearTo, 3, dt); this.place(this.near);
      const eating = this.mode === 'eat', H = this.head, M = this.root.getWorldMatrix(), plate = B.Vector3.TransformCoordinates(V(.02, .78, .56), M);
      if (eating) {
        const was = this.phase; this.phase = (this.phase + dt / this.period) % 1;
        if (was > this.phase) this.period = 3.2 + Math.random() * 2.2;
        for (const [at, ev] of [[.06, 'scrape'], [.19, 'clink'], [.30, 'scrape'], [.66, 'chew']]) if (was < at && this.phase >= at) this.S.onEat?.(this, ev);
      }
      const p = this.phase, lift = ease((p - .34) / .14) * (1 - ease((p - .64) / .14)), atMouth = ease((p - .46) / .05) * (1 - ease((p - .60) / .05));
      this.nextGlance -= dt; if (this.nextGlance < 0) { this.glance = this.glance ? 0 : 1; this.nextGlance = this.glance ? .5 + Math.random() * 1.1 : 3 + Math.random() * 9; }
      if (eating) { H.want.jaw = this.who === 'father' ? atMouth * .9 : atMouth * .32 + (p > .62 && p < .95 ? .06 + .06 * Math.sin(p * 90) : 0); H.tilt = 0; this.leanTo = .10 + lift * .03; H.look(plate, dt, 3.2, 1); if (this.glance) H.gaze(eye, dt, 26); }
      else if (this.mode === 'freeze') { H.want.jaw = 0; }
      else if (this.mode !== 'still') { H.look(this.target || eye, dt, this.mode === 'call' ? 9 : 5.5, 18); }
      else H.look(this.target || plate, dt, 1.2, 4);
      this.lean = toward(this.lean, this.leanTo, 4, dt); this.spine.rotation.x = this.lean;
      if (this.shake) { H.neck.rotation.z += (Math.random() - .5) * this.shake; H.neck.rotation.y += (Math.random() - .5) * this.shake; }
      H.dial(dt, this.mode === 'watch' ? 3 : 9);
      this.hands(p, eating || this.mode === 'freeze' ? lift : this.held ?? 0, eating); if (this.mode === 'freeze') this.held = lift; else if (!eating) this.held = toward(this.held ?? 0, 0, 1.2, dt);
    }
    hands(p, lift, eating) {
      const [sx, sy] = this.b.sh, back = q => { const s = Math.sin(-this.lean), c = Math.cos(-this.lean), y = q.y - .55, z = q.z; return V(q.x, y * c - z * s, y * s + z * c); };
      const stir = eating && p < .34 ? Math.sin(p * 74) * .012 : 0;
      const rest = V(.165 + stir, .845, .40 + stir * .6), sh = V(sx, sy - .55, 0), pole = V(.7, -.7, -.35);
      let w = back(rest), palm = V(-.12, 1, 0), dir = V(-.42, -.40, .80);
      if (lift > .001 && !this.grab) {   // bring the fork, not the fist, to the mouth, wherever the head has got to
        const n = this.head.neck, my = .115 - .072 * (this.b.long || 1), mz = .105, c = Math.cos(n.rotation.x), s = Math.sin(n.rotation.x), mouth = V(0, n.position.y + my * c - mz * s, n.position.z + my * s + mz * c), to = V(-.80, .30, -.52), up = V(.2, .55, -.8);
        const wm = this.R.wristFor(mouth, to, this.fork?.isEnabled() ? .118 : .108, sh, pole, up), local = to.applyRotationQuaternion(B.Quaternion.Inverse(this.R.fore.rotationQuaternion));
        w = B.Vector3.Lerp(w, wm, lift); palm = B.Vector3.Lerp(palm, up, lift); dir = B.Vector3.Lerp(dir, local, lift);
      }
      this.R.set(sh, this.grab ? back(this.grab) : w, pole, palm); this.R.aim(dir);
      const l = this.grabL || V(-.185, this.who === 'guest' ? .80 : .835, .385); this.L.set(V(-sx, sy - .55, 0), back(l), V(-.7, -.7, -.35), V(.12, 1, 0)); this.L.aim(V(.30, -.34, .88));
    }
  }

  /* Grandmother (or the guest) on their feet: a gown, a head, long arms, and feet that you hear first. */
  class Walker {
    constructor(S, who, tall, tint) {
      this.S = S; this.who = who; this.root = new B.TransformNode(who + '.walker', S.scene); this.body = new B.TransformNode(who + '.body', S.scene); this.body.parent = this.root; this.body.scaling.setAll(tall);
      const g = S.clay.mesh('gran.gown', S.scene, S.mat.cloth, tint); g.parent = this.body; g.position.y = .13; g.scaling.y = .925; this.gown = g;
      this.bend = new B.TransformNode(who + '.bend', S.scene); this.bend.parent = this.body; this.bend.position.y = 1.2;
      this.head = new Head(S, who, this.bend, 1.572 - 1.2); this.R = new Arm(S, who, 1, 'reach', this.bend); this.L = new Arm(S, who, -1, 'reach', this.bend); this.R.reach = this.L.reach = 1.22;
      this.feet = [-1, 1].map(s => { const f = S.clay.mesh('gran.foot', S.scene, S.mat.skin, tint && [.5, .45, .4]); f.parent = this.root; f.scaling.x = s; f.position.x = s * .085; return f; });
      this.step = 0; this.stoop = 0; this.last = null; this.sway = 0;
    }
    show(v) { this.root.setEnabled(v); this.last = null; }
    /* pos, facing (radians), dt; returns true on each footfall */
    update(pos, face, dt, lookAt) {
      const moved = this.last ? B.Vector3.Distance(pos, this.last) : 0; this.last = pos.clone(); this.root.position.copyFrom(pos); this.root.rotation.y = face;
      const was = Math.floor(this.step); this.step += moved / .33; const go = moved / Math.max(dt, .001) > .05, s = this.step * Math.PI;
      this.feet.forEach((f, i) => { const a = Math.sin(s + i * Math.PI); f.position.z = go ? a * .15 : toward(f.position.z, 0, 4, dt); f.position.y = go ? Math.max(0, Math.cos(s + i * Math.PI)) * .05 : 0; });
      this.sway = Math.sin(s) * .05; this.body.rotation.z = this.sway * .5; this.bend.rotation.x = this.stoop;
      if (lookAt) this.head.look(lookAt, dt, 3, 8, 95); this.head.dial(dt);
      const sw = Math.sin(s) * .05; this.R.set(V(.140, .27, 0), V(.215, -.20, .10 + sw), V(.5, 0, -1), V(1, .2, 0)); this.L.set(V(-.140, .27, 0), V(-.215, -.20, .10 - sw), V(-.5, 0, -1), V(-1, .2, 0));
      return Math.floor(this.step) !== was;
    }
  }

  /* He was a good boy too, once. */
  class Dog {
    constructor(S) {
      this.S = S; this.root = new B.TransformNode('dog', S.scene); this.body = S.clay.mesh('dog.body', S.scene, S.mat.skin); this.body.parent = this.root;
      this.head = new Head(S, 'dog', this.root, .335, .125); this.head.skull.position.set(0, .035, .055); this.R = new Arm(S, 'dog', 1, 'reach', this.root); this.L = new Arm(S, 'dog', -1, 'reach', this.root);
      this.t = 0; this.stepX = 0; this.jaw = 0; this.twitch = 0;
    }
    show(v) { this.root.setEnabled(v); }
    update(dt, pos, face, eye, moving) {
      this.t += dt * (moving ? 13 : 1.1); this.root.position.copyFrom(pos); this.root.rotation.y = face;
      const a = Math.sin(this.t), amp = moving ? .075 : .006; this.root.position.y = (moving ? Math.abs(a) * .012 : 0);
      if (Math.random() < dt * .8) this.twitch = (Math.random() - .5) * 1.3; this.twitch *= Math.exp(-dt * 5);
      this.head.tilt = this.twitch + Math.sin(this.t * .31) * .16; this.head.look(eye, dt, 7, 16, 100); this.head.want.jaw = this.jaw; this.head.dial(dt, 12);
      this.R.set(V(.105, .295, .05), V(.175, .030, .20 + a * amp), V(.75, .85, -.2), V(0, 1, .25)); this.L.set(V(-.105, .295, .05), V(-.175, .030, .20 - a * amp), V(-.75, .85, -.2), V(0, 1, .25));
    }
  }
  root.Figures = { materials, eyeball, utensil, Arm, Head, Person, Walker, Dog, V, clamp, mix, ease, toward, D };
})(globalThis);
