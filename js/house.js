/* The dining room, what is on the table, what is under it, and the hallway out. +z runs from your chair to Mother's. */
(function (root) {
  const B = BABYLON, { V, D, utensil } = Figures, MB = B.MeshBuilder;
  const SEATS = {
    mother: { x: 0, z: 1.56, ry: Math.PI, nz: -.10, ny: .16 },
    father: { x: -1.00, z: .40, ry: 100 * D, nz: -.36, nx: .06, nr: .14 },
    sister: { x: -.98, z: -.58, ry: 98 * D, nz: -.34, nx: .02, nr: .20 },
    gran: { x: .98, z: -.42, ry: -98 * D, nz: -.36, nx: -.02, nr: -.18 },
    guest: { x: 1.00, z: .54, ry: -100 * D, nz: -.36, nx: -.06, nr: -.14 },
  };
  const TOP = .762;

  function build(S) {
    const { scene, clay, mat } = S, H = { room: new B.TransformNode('room', scene), casters: [], table: null };
    const box = (w, h, d, x, y, z, m, parent = H.room) => { const b = MB.CreateBox('box', { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); b.material = m; b.parent = parent; return b; };
    const plane = (w, h, x, y, z, ry, m, parent = H.room) => { const p = MB.CreatePlane('plane', { width: w, height: h }, scene); p.position.set(x, y, z); p.rotation.y = ry; p.material = m; p.parent = parent; return p; };
    const lathe = (pts, m, x, y, z, parent = H.room, seg = 28) => { const l = MB.CreateLathe('lathe', { shape: pts.map(([r, h]) => V(r, h, 0)), tessellation: seg, sideOrientation: B.Mesh.DOUBLESIDE }, scene); l.position.set(x, y, z); l.material = m; l.parent = parent; return l; };
    const flat = (name, tex, rough = .8, o = {}) => { const m = new B.PBRMaterial(name, scene); m.metallic = 0; m.roughness = rough; m.albedoTexture = tex; m.maxSimultaneousLights = 5; Object.assign(m, o); return m; };
    const T = (c, u, v, a) => Paint.tex(scene, c, u, v, a), tone = (m, r, g, b) => { const k = Paint.copy(m, m.name + '2'); k.albedoColor = new B.Color3(r, g, b); return k; };

    // ---- surfaces
    const paperC = Paint.wallpaper(), wallTex = T(paperC, 3, 1), plankC = Paint.planks(), linenC = Paint.linen();
    const wall = flat('wall', wallTex, .86), floor = flat('floor', T(plankC, 2.4, 2.8), .50), dado = flat('dado', T(Paint.planks([62, 36, 22], 9, .6), 3, .6), .5), ceil = flat('ceil', T(Paint.linen(false), 2, 2), .95, { albedoColor: new B.Color3(.30, .26, .20) }); ceil.albedoTexture.wrapU = ceil.albedoTexture.wrapV = B.Texture.MIRROR_ADDRESSMODE;
    floor.bumpTexture = T(Paint.normal(plankC, 1.3), 2.4, 2.8); dado.bumpTexture = T(Paint.normal(Paint.planks([62, 36, 22], 9, .6), 1.4), 3, .6);
    const linen = flat('linen', T(linenC, 1.6, 2.6), .93, { backFaceCulling: false, twoSidedLighting: true }); linen.albedoTexture.wrapU = linen.albedoTexture.wrapV = B.Texture.MIRROR_ADDRESSMODE; linen.bumpTexture = T(Paint.normal(Paint.weave(), 1.6), 30, 60);
    const woodDark = tone(mat.wood, .115, .055, .030), woodMid = tone(mat.wood, .21, .105, .055);

    // ---- shell
    const W = 5.0, L = 7.2, HT = 2.85, z0 = -3.55, zc = z0 + L / 2;
    const f = MB.CreateGround('floor', { width: W, height: L }, scene); f.position.set(0, 0, zc); f.material = floor; f.parent = H.room;
    const c = MB.CreatePlane('ceiling', { width: W, height: L }, scene); c.rotation.x = -Math.PI / 2; c.position.set(0, HT, zc); c.material = ceil; c.parent = H.room;
    const back = plane(W, HT, 0, HT / 2, z0 + L, 0, wall), lw = plane(L, HT, -W / 2, HT / 2, zc, -Math.PI / 2, wall), rw = plane(L, HT, W / 2, HT / 2, zc, Math.PI / 2, wall), front = plane(W, HT, 0, HT / 2, z0, Math.PI, wall);
    for (const [w, x, z, ry] of [[W, 0, z0 + L - .03, 0], [L, -W / 2 + .03, zc, -Math.PI / 2], [L, W / 2 - .03, zc, Math.PI / 2], [W, 0, z0 + .03, Math.PI]]) {
      plane(w, .92, x, .46, z, ry, dado); const r = box(w, .055, .07, x, .94, z, woodDark); r.rotation.y = ry; const s = box(w, .13, .05, x, .065, z, woodDark); s.rotation.y = ry; const k = box(w, .09, .09, x, HT - .04, z, woodDark); k.rotation.y = ry;
    }
    const zb = z0 + L;   // back wall, behind Mother

    // window, with weather
    const night = new B.StandardMaterial('night', scene); night.disableLighting = true; night.emissiveColor = new B.Color3(.018, .028, .05); H.night = night;
    const wx = -1.52; plane(.86, 1.25, wx, 1.72, zb - .02, 0, night); for (const [w, h, x, y] of [[.98, .07, 0, .655], [.98, .10, 0, -.66], [.07, 1.3, -.46, 0], [.07, 1.3, .46, 0], [.035, 1.25, 0, 0], [.86, .035, 0, .18]]) box(w, h, .07, wx + x, 1.72 + y, zb - .045, woodDark);
    const curtain = flat('curtain', T(Paint.carpet(), .5, 1), .95, { albedoColor: new B.Color3(.55, .35, .33), backFaceCulling: false });
    for (const s of [-1, 1]) { const rows = [0, 1].map(j => Array.from({ length: 34 }, (_, i) => V(wx + s * (.36 + i / 33 * .34) + 0, 2.52 - j * 2.3, zb - .13 + Math.sin(i * .95) * .035))); const r = MB.CreateRibbon('curtain', { pathArray: rows, sideOrientation: B.Mesh.DOUBLESIDE }, scene); r.material = curtain; r.parent = H.room; }
    box(1.7, .035, .035, wx, 2.52, zb - .14, mat.brass);

    // the picture behind her
    H.portraitTex = T(blank(512, 640, '#0c0907')); H.portrait = flat('portrait', H.portraitTex, .42);
    const frame = (w, h, x, y, z, ry, m, parent = H.room) => {
      const n = new B.TransformNode('frame', scene); n.position.set(x, y, z); n.rotation.y = ry; n.parent = parent; const p = plane(w, h, 0, 0, -.018, 0, m, n);
      for (const [a, b2, px, py] of [[w + .11, .055, 0, h / 2 + .027], [w + .11, .055, 0, -h / 2 - .027], [.055, h, -w / 2 - .027, 0], [.055, h, w / 2 + .027, 0]]) box(a, b2, .05, px, py, -.02, H.gilt, n); return n;
    };
    H.gilt = tone(mat.brass, .30, .19, .07); H.gilt.roughness = .5;
    H.mainFrame = frame(.98, 1.22, .10, 1.80, zb - .01, 0, H.portrait);
    frame(.50, .38, 1.10, 2.06, zb - .01, 0, flat('sampler', T(Paint.sampler()), .95)).rotation.z = -.035;

    // grandfather clock
    const ck = new B.TransformNode('clock', scene); ck.position.set(1.85, 0, zb - .22); ck.parent = H.room; H.clockAt = V(1.85, 1.75, zb - .3);
    box(.46, .42, .30, 0, .21, 0, woodMid, ck); box(.34, 1.05, .24, 0, .94, 0, woodDark, ck); box(.48, .56, .30, 0, 1.72, 0, woodMid, ck); box(.56, .07, .36, 0, 2.03, 0, woodDark, ck); box(.18, .80, .01, 0, .95, -.125, mat.void, ck);
    H.clockTex = T(Paint.clock(8.25)); const dial = MB.CreateDisc('dial', { radius: .175, tessellation: 40 }, scene); dial.material = flat('dial', H.clockTex, .4); dial.position.set(0, 1.73, -.158); dial.parent = ck;
    H.pendulum = new B.TransformNode('pend', scene); H.pendulum.parent = ck; H.pendulum.position.set(0, 1.36, -.14); box(.012, .56, .006, 0, -.28, 0, mat.brass, H.pendulum); const bob = MB.CreateCylinder('bob', { diameter: .11, height: .015 }, scene); bob.rotation.x = Math.PI / 2; bob.position.y = -.58; bob.material = mat.brass; bob.parent = H.pendulum;

    // sideboard and gramophone, right-hand wall
    box(.46, .86, 1.5, W / 2 - .26, .43, 1.85, woodMid); box(.50, .04, 1.56, W / 2 - .27, .88, 1.85, woodDark); H.gramAt = V(W / 2 - .35, 1.15, 1.75);
    box(.34, .16, .34, W / 2 - .27, .98, 1.75, woodDark); H.record = MB.CreateCylinder('record', { diameter: .29, height: .008, tessellation: 40 }, scene); H.record.position.set(W / 2 - .27, 1.075, 1.75); H.record.material = tone(mat.wet, .012, .010, .010); H.record.parent = H.room; const lab = box(.05, .002, .085, 0, .0055, 0, tone(mat.china, .5, .06, .05), H.record);
    const horn = lathe([[.012, 0], [.018, .12], [.035, .22], [.075, .31], [.15, .37], [.20, .385]], mat.brass, W / 2 - .20, 1.10, 1.95, H.room, 30); horn.rotation.set(-.75, 0, .95); horn.material.backFaceCulling = false;
    // door out, left wall
    const dr = new B.TransformNode('door', scene); dr.position.set(-W / 2 + .03, 0, 1.75); dr.rotation.y = -Math.PI / 2; dr.parent = H.room; box(.92, 2.08, .05, 0, 1.04, 0, woodDark, dr); for (const [x, y, h] of [[-.2, 1.52, .72], [.2, 1.52, .72], [-.2, .58, .72], [.2, .58, .72]]) box(.30, h, .03, x, y, -.03, woodMid, dr); const knob = MB.CreateSphere('knob', { diameter: .055 }, scene); knob.position.set(.38, 1.02, -.07); knob.material = mat.brass; knob.parent = dr;

    // ---- table
    const tb = H.table = new B.TransformNode('table', scene); tb.parent = H.room; const TW = 1.24, TL = 2.70, TZ = -.16;
    H.underTex = T(Paint.underside('')); const under = flat('under', H.underTex, .7, { emissiveTexture: H.underTex, emissiveColor: new B.Color3(.30, .23, .17) });
    const slab = box(TW - .06, .035, TL - .06, 0, TOP - .024, TZ, woodDark, tb), up = MB.CreatePlane('underside', { width: 1.10, height: 1.10 }, scene); up.rotation.x = -Math.PI / 2; up.rotation.y = 0; up.position.set(0, TOP - .043, -.92); up.material = under; up.parent = tb;
    for (const x of [-1, 1]) for (const z of [-1, 1]) lathe([[.030, 0], [.042, .03], [.026, .09], [.040, .30], [.050, .52], [.034, .60], [.052, .64], [.052, .72]], woodDark, x * (TW / 2 - .10), 0, TZ + z * (TL / 2 - .13), tb, 16);
    for (const x of [-1, 1]) box(.03, .09, TL - .3, x * (TW / 2 - .09), TOP - .085, TZ, woodDark, tb);
    const cloth = MB.CreateGround('cloth', { width: TW, height: TL, subdivisions: 1 }, scene); cloth.position.set(0, TOP, TZ); cloth.material = linen; cloth.parent = tb;
    const edge = []; const corner = .05, hx = TW / 2, hz = TL / 2; const N = 420;   // the hanging skirt of the cloth
    for (let i = 0; i <= N; i++) { let s = i / N * (4 * hx + 4 * hz), x, z; if (s < 2 * hx) { x = -hx + s; z = -hz; } else if ((s -= 2 * hx) < 2 * hz) { x = hx; z = -hz + s; } else if ((s -= 2 * hz) < 2 * hx) { x = hx - s; z = hz; } else { s -= 2 * hx; x = -hx; z = hz - s; } edge.push([x, z, i / N]); }
    const rows = [0, .5, 1].map(k => edge.map(([x, z, u]) => { const a = Math.sin(u * 2 * Math.PI * 46) * .5 + Math.sin(u * 2 * Math.PI * 29 + 1) * .5, o = 1 + (.010 + a * .011) * k, n = Math.max(Math.abs(x) / hx, Math.abs(z) / hz); return V(x * (1 + (o - 1) * (Math.abs(x) >= hx - .001 ? 1.9 : 0)), TOP - .002 - k * (.225 + .02 * Math.sin(u * 40)), z * (1 + (o - 1) * (Math.abs(z) >= hz - .001 ? .8 : 0))); }));
    const skirt = MB.CreateRibbon('skirt', { pathArray: rows, sideOrientation: B.Mesh.DOUBLESIDE }, scene); skirt.position.z = TZ; skirt.material = linen; skirt.parent = tb; H.casters.push(slab, skirt);

    // ---- candles. they are also your lives
    H.candles = [[-.30, -.02, .185], [.31, .30, .225], [-.23, .70, .20]].map(([x, z, h], i) => {
      const n = new B.TransformNode('candle', scene); n.position.set(x, TOP, z); n.parent = tb;
      lathe([[.052, 0], [.054, .008], [.030, .016], [.012, .030], [.010, .06], [.018, .075], [.010, .09], [.009, h - .035], [.022, h - .015], [.026, h - .004], [.014, h]], mat.brass, 0, 0, 0, n, 22);
      const wax = lathe([[0, .10], [.0095, .10], [.0115, .096], [.0118, .06], [.0135, .02], [.0125, 0]], mat.wax, 0, h, 0, n, 16);
      for (let k = 0; k < 4; k++) { const d = MB.CreateCapsule('drip', { radius: .0032, height: .02 + k * .008, tessellation: 6 }, scene); d.position.set(Math.cos(k * 1.9 + i) * .012, h + .085 - k * .012, Math.sin(k * 1.9 + i) * .012); d.material = mat.wax; d.parent = n; }
      const wick = MB.CreateCylinder('wick', { diameter: .0022, height: .012 }, scene); wick.position.y = h + .105; wick.material = mat.void; wick.parent = n;
      const fl = MB.CreatePlane('flame', { width: .030, height: .062 }, scene); fl.setPivotPoint(V(0, -.024, 0)); fl.position.y = h + .131; fl.billboardMode = B.Mesh.BILLBOARDMODE_Y; fl.material = S.flame; fl.parent = n; fl.applyFog = false;
      return { node: n, flame: fl, wax, h, lit: true, glow: 1, at: V(x, TOP + h + .13, z) };
    });

    // ---- place settings
    const china = tone(mat.china, .66, .62, .53), glassy = tone(mat.china, .06, .07, .065); glassy.alpha = .32; glassy.specularIntensity = 1.6; const wine = tone(mat.wet, .10, .004, .008);
    H.places = {}; H.dishes = [[], [], [], []];
    const soupM = flat('soup', T(Paint.soup()), .06, { specularIntensity: 1.4 });
    const jelly = tone(mat.wet, .98, .66, .62); jelly.roughness = .22; jelly.emissiveColor = new B.Color3(.20, .085, .075); const headTint = [1.05, .90, .86];
    const spots = { you: [0, -1.22, 0], mother: [0, .90, Math.PI], father: [-.40, .32, Math.PI / 2], sister: [-.40, -.52, Math.PI / 2], gran: [.40, -.37, -Math.PI / 2], guest: [.40, .46, -Math.PI / 2] };
    let first = {}; const put = (key, make, n) => { let m; if (first[key]) m = first[key].createInstance(key); else m = first[key] = make(); m.parent = n; return m; };
    for (const [who, [x, z, ry]] of Object.entries(spots)) {
      const n = new B.TransformNode('place.' + who, scene); n.position.set(x, TOP, z); n.rotation.y = ry; n.parent = tb; H.places[who] = n;
      const mk = pts => () => { const l = MB.CreateLathe('dish', { shape: pts.map(([r, h]) => V(r, h, 0)), tessellation: 40, sideOrientation: B.Mesh.DOUBLESIDE }, scene); l.material = china; return l; };
      put('plate', mk([[0, .004], [.078, .004], [.088, .010], [.124, .018], [.126, .021], [.120, .021], [.086, .013], [.076, .008], [0, .008]]), n);
      const g = put('glass', () => { const l = MB.CreateLathe('glass', { shape: [[.030, 0], [.031, .003], [.005, .008], [.004, .065], [.016, .078], [.032, .11], [.034, .15], [.030, .175]].map(([r, h]) => V(r, h, 0)), tessellation: 24, sideOrientation: B.Mesh.DOUBLESIDE }, scene); l.material = glassy; return l; }, n); g.position.set(.17, 0, .10);
      const w2 = put('wine', () => { const l = MB.CreateLathe('wine', { shape: [[0, .080], [.015, .080], [.030, .108], [.0315, .126], [0, .126]].map(([r, h]) => V(r, h, 0)), tessellation: 24, sideOrientation: B.Mesh.DOUBLESIDE }, scene); l.material = wine; return l; }, n); w2.position.set(.17, 0, .10);
      // course 1: soup
      const bowl = put('bowl', mk([[0, .012], [.035, .012], [.040, .018], [.078, .050], [.084, .056], [.080, .057], [.040, .024], [0, .020]]), n); const so = put('soup', () => { const d = MB.CreateDisc('soup', { radius: .070, tessellation: 36 }, scene); d.rotation.x = Math.PI / 2; d.material = soupM; return d; }, n); so.position.y = .046; so.rotation.set(Math.PI / 2, 0, 0); H.dishes[0].push(bowl, so);
      if (who === 'you') { const t = MB.CreateSphere('tooth', { diameterX: .011, diameterY: .012, diameterZ: .009, segments: 8 }, scene); t.position.set(.018, .047, -.012); t.material = mat.teeth; t.parent = n; H.dishes[0].push(t); }
      // course 2: the meat. course 3: greens. course 4: pudding, which has a face
      const me = put('meat', () => clay.mesh('food.meat', scene, mat.wet), n); me.position.set(-.012, .012, 0); me.rotation.y = who.length; me.scaling.setAll(.86); H.dishes[1].push(me);
      const gr = put('greens', () => clay.mesh('food.greens', scene, mat.wet), n); gr.position.y = .010; gr.rotation.y = who.length * 2.1; H.dishes[2].push(gr);
      const pu = put('pudding', () => { const m = clay.mesh('plain.head', scene, jelly, headTint), p = m.getVerticesData('position'); for (let i = 1; i < p.length; i += 3) p[i] = Math.max(p[i], -.108); m.setVerticesData('position', p); H.pudding = m; return m; }, n); pu.position.set(0, .018, -.005); pu.rotation.set(-Math.PI / 2 + .12, Math.PI, 0); pu.scaling.setAll(.60); H.dishes[3].push(pu);
    }
    H.cardTex = T(Paint.card('Thomas')); const cm = flat('card', H.cardTex, .85, { backFaceCulling: false, emissiveTexture: H.cardTex, emissiveColor: new B.Color3(.16, .13, .10) }); const card = plane(.118, .059, -.0, .038, .165, 0, cm, H.places.you); card.rotation.x = .95; card.position.y = .030; H.card = card;
    const dull = tone(mat.metal, .17, .155, .13); dull.roughness = .40; dull.specularIntensity = 1.1;
    // serving dish: under the cloche is whatever the next course is
    const cl = lathe([[.155, 0], [.158, .012], [.150, .060], [.115, .105], [.050, .130], [.012, .134], [.010, .148], [.016, .158], [0, .164]], dull, .02, TOP + .012, .20, tb, 40); const tray = lathe([[0, .003], [.175, .003], [.20, .014], [.198, .018], [.17, .009], [0, .009]], mat.metal, .02, TOP, .20, tb, 40); H.cloche = cl; H.casters.push(cl);

    // ---- chairs
    const chair = (x, z, ry, parent = H.room) => {
      const n = new B.TransformNode('chair', scene); n.position.set(x, 0, z); n.rotation.y = ry; n.parent = parent;
      box(.46, .05, .44, 0, .43, 0, woodMid, n); for (const [a, b2] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) box(.042, .43, .042, a * .20, .215, b2 * .19, woodDark, n);
      for (const s of [-1, 1]) box(.040, .78, .036, s * .195, .80, -.215, woodDark, n); box(.44, .11, .032, 0, 1.13, -.215, woodMid, n); box(.40, .045, .026, 0, .62, -.215, woodDark, n); for (let i = -1; i < 2; i++) box(.045, .46, .016, i * .10, .87, -.215, woodDark, n); return n;
    };
    H.chairs = {}; for (const [w, s] of Object.entries(SEATS)) H.chairs[w] = chair(s.x, s.z, s.ry);

    // ---- your side of the underneath
    const U = H.you = new B.TransformNode('you', scene); U.position.set(0, 0, -1.72); U.parent = H.room; const legs = clay.mesh('player.legs', scene, mat.cloth); legs.parent = U; H.legs = legs;
    // seen from under the table your thighs would hide what is written there, so past a certain angle only the knees remain
    const knees = clay.mesh('player.legs', scene, mat.cloth), kp = knees.getVerticesData('position'); for (let i = 2; i < kp.length; i += 3) kp[i] = Math.max(kp[i], .315); knees.setVerticesData('position', kp); knees.parent = U; knees.setEnabled(false); H.knees = knees;
    box(.44, .045, .045, 0, .135, .475, woodMid, U); box(.44, .045, .045, 0, .345, .475, woodMid, U);
    const strapPart = (x, y, z, arc, m, w = .034) => { const p = Array.from({ length: 26 }, (_, i) => { const a = arc[0] + (arc[1] - arc[0]) * i / 25; return V(Math.sin(a) * .058, 0, Math.cos(a) * .062); }); const r = MB.CreateRibbon('strap', { pathArray: [p.map(q => q.add(V(0, w / 2, 0))), p.map(q => q.add(V(0, -w / 2, 0)))], sideOrientation: B.Mesh.DOUBLESIDE }, scene); r.material = m; r.position.set(x, y, z); r.parent = U; return r; };
    H.straps = [[-.097, .135], [.097, .135], [-.094, .345], [.094, .345]].map(([x, y]) => {
      const n = { x, y, whole: strapPart(x, y, .405, [0, Math.PI * 2], mat.leather), cutL: strapPart(x, y, .405, [.25, Math.PI * .86], mat.leather), cutR: strapPart(x, y, .405, [Math.PI * 1.14, Math.PI * 1.96], mat.leather), at: V(x, y, -1.40 + .341) };
      n.buckle = box(.030, .044, .008, x + .040, y, .358, mat.brass, U); n.cutL.rotation.z = -.22; n.cutR.rotation.z = .18; n.cutL.setEnabled(false); n.cutR.setEnabled(false);
      n.nick = box(.0035, .010, .006, x, y + .017, .3425, mat.void, U); return n;
    });
    H.under = new B.TransformNode('undernode', scene);
    H.strapState = (cut, progress) => H.straps.forEach((s, i) => { const done = i < cut; s.whole.setEnabled(!done); s.cutL.setEnabled(done); s.cutR.setEnabled(done); s.buckle.setEnabled(!done); const p = i === cut ? progress : 0; s.nick.setEnabled(p > .01 && !done); s.nick.scaling.y = 3.3 * p; s.nick.position.y = s.y + .017 - .0165 * p; });
    H.serve = n => H.dishes.forEach((d, i) => d.forEach(m => m.setEnabled(i === n)));
    H.serve(0); H.strapState(0, 0);
    hallway(S, H, { box, plane, lathe, flat, T, tone, wall, floor, dado, ceil, woodDark, woodMid, frame });
    return H;
  }
  function blank(w, h, col) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, w, h); return c; }

  /* The way out. It sits far off to the side of the dining room so neither can be seen from the other. */
  const HALL = { x: 60, len: 17, w: 1.7, start: 1.2 };
  function hallway(S, H, k) {
    const { scene, mat } = S, n = H.hall = new B.TransformNode('hall', scene); n.position.x = HALL.x; const { len: L, w: W } = HALL, HT = 2.6, z = L / 2 - 2;
    const re = (m, u, v) => Paint.copy(m, m.name + '.hall', u, v);
    const wall = re(k.wall, 7, 1), dado = re(k.dado, 9, .6), fl = MB.CreateGround('hallfloor', { width: W, height: L }, scene); fl.position.z = z; fl.material = re(k.floor, 1, 7); fl.parent = n;
    const ce = MB.CreatePlane('hallceil', { width: W, height: L }, scene); ce.rotation.x = -Math.PI / 2; ce.position.set(0, HT, z); ce.material = k.ceil; ce.parent = n;
    const cp = MB.CreateGround('runner', { width: .82, height: L - 1 }, scene); cp.position.set(0, .006, z); cp.material = k.flat('runner', k.T(Paint.carpet(), 1, 8), .95); cp.parent = n;
    for (const s of [-1, 1]) { k.plane(L, HT, s * W / 2, HT / 2, z, s * Math.PI / 2, wall, n); k.plane(L, .92, s * (W / 2 - .02), .46, z, s * Math.PI / 2, dado, n); k.box(.05, .05, L, s * (W / 2 - .02), .94, z, k.woodDark, n); k.box(.05, .10, L, s * (W / 2 - .02), .05, z, k.woodDark, n); k.box(.07, .08, L, s * (W / 2 - .02), HT - .04, z, k.woodDark, n); }
    const e = L - 2; k.plane(W, HT, 0, HT / 2, e, 0, k.wall, n); k.plane(W, HT, 0, HT / 2, -2, Math.PI, k.wall, n);
    const d = H.exit = new B.TransformNode('exit', scene); d.position.set(-.46, 0, e - .06); d.parent = n; const dd = new B.TransformNode('exit2', scene); dd.parent = d; dd.position.x = .46;
    k.box(.92, 2.05, .05, 0, 1.025, 0, k.woodDark, dd); for (const [x, y, h] of [[-.2, .48, .62], [.2, .48, .62]]) k.box(.30, h, .02, x, y, -.03, k.woodMid, dd); const kn = MB.CreateSphere('knob2', { diameter: .06 }, scene); kn.position.set(.38, 1.0, -.07); kn.material = mat.brass; kn.parent = dd;
    const pale = new B.StandardMaterial('pale', scene); pale.disableLighting = true; pale.emissiveColor = new B.Color3(.20, .26, .36); H.pale = pale; k.plane(.92, .24, 0, 2.23, e - .02, 0, pale, n); for (const x of [-.31, 0, .31]) k.box(.03, .26, .05, x, 2.23, e - .04, k.woodDark, n); for (const [w, h, x, y] of [[1.1, .08, 0, 2.39], [1.1, .06, 0, 2.09], [.08, 2.4, -.51, 1.2], [.08, 2.4, .51, 1.2]]) k.box(w, h, .09, x, y, e - .04, k.woodDark, n);
    const out = new B.StandardMaterial('outside', scene); out.disableLighting = true; out.emissiveColor = new B.Color3(.45, .55, .70); H.outside = out; k.plane(.92, 2.05, 0, 1.025, e - .012, 0, out, n);
    // a mirror on the door, so you can see how you look when you leave
    const mir = MB.CreateDisc('mirror', { radius: .5, tessellation: 48 }, scene); mir.scaling.set(.46, .66, 1); mir.position.set(0, 1.42, -.032); mir.parent = dd; H.mirror = mir;
    const rim = MB.CreateTorus('rim', { diameter: 1, thickness: .07, tessellation: 48 }, scene); rim.rotation.x = Math.PI / 2; rim.scaling.set(.47, 1, .67); rim.position.set(0, 1.42, -.032); rim.material = H.gilt; rim.parent = dd;
    // everyone who has been Thomas
    H.hallFrames = []; for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, m = k.flat('thomas' + i, null, .45); const fr = k.frame(.46, .58, s * (W / 2 - .015), 1.62, 1.1 + i * 1.62, s * Math.PI / 2, m, n); H.hallFrames.push(m); const pl = k.box(.17, .035, .008, 0, -.365, -.045, mat.brass, fr); }
    H.sconces = []; for (let i = 0; i < 6; i++) { const s = i % 2 ? -1 : 1, x = s * (W / 2 - .10), zz = .2 + i * 2.35; k.box(.03, .16, .05, s * (W / 2 - .03), 1.70, zz, mat.brass, n); k.lathe([[.026, 0], [.020, .012], [.010, .02], [.010, .10], [0, .10]], mat.wax, x, 1.72, zz, n, 14); const f = MB.CreatePlane('flame', { width: .030, height: .062 }, scene); f.position.set(x, 1.85, zz); f.billboardMode = B.Mesh.BILLBOARDMODE_Y; f.material = S.flame; f.parent = n; f.applyFog = false; H.sconces.push({ flame: f, at: V(HALL.x + x * .8, 1.88, zz), lit: true }); }
    n.setEnabled(false);
  }
  root.House = { build, SEATS, TOP, HALL };
})(globalThis);
