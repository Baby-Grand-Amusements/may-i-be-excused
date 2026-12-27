/* May I Be Excused?  The evening, start to finish. Rules live in supper.js; this file shows them to you. */
(async function () {
  const B = BABYLON, { V, clamp, mix, ease, toward, D } = Figures, { Supper, Hall } = Rules;
  const $ = id => document.getElementById(id), LOW = matchMedia('(pointer: coarse)').matches;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('excused.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('excused.' + k, JSON.stringify(v)); } catch {} } };
  const opt = Object.assign({ volume: .9, captions: true, soft: false }, store.get('opt', {}));
  const rand = a => a[Math.floor(Math.random() * a.length)];

  // ---------------------------------------------------------------- engine
  const canvas = $('view'), engine = new B.Engine(canvas, !LOW, { stencil: false, powerPreference: 'high-performance', audioEngine: false }, true);
  const scene = new B.Scene(engine); scene.clearColor = new B.Color4(0, 0, 0, 1); scene.skipPointerMovePicking = true; scene.autoClear = true;
  scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = .045; scene.fogColor = new B.Color3(.004, .004, .006);
  const cam = new B.FreeCamera('eyes', V(0, 1.2, -1.92), scene); cam.minZ = .03; cam.maxZ = 40; cam.fov = .84; cam.rotation.set(0, 0, 0);
  const sound = new Sound(); sound.setVolume(opt.volume);

  const progress = {}; const bar = (k, v) => { progress[k] = v; $('loadbar').style.transform = `scaleX(${(progress.mesh || 0) * .4 + (progress.snd || 0) * .5 + (progress.art || 0) * .1})`; };
  const image = url => fetch(url).then(r => r.ok ? r.blob() : Promise.reject()).then(b => createImageBitmap(b)).catch(() => null);   // fetched, not <img>: in a sandboxed frame an <img> would lock the canvas it is drawn on
  const [buf, , portraitImg, thomasImg] = await Promise.all([
    fetch('assets/family.json').then(r => r.json()).then(j => (bar('mesh', 1), Clay.unpack(j))), sound.load(v => bar('snd', v)),
    image('assets/portrait.jpg'), image('assets/thomases.jpg'), document.fonts.load('40px "Pinyon Script"'), document.fonts.load('40px "Fell SC"'),
  ]); bar('art', 1);

  const S = { scene, clay: new Clay(buf), bare: new Set(['mother', 'sister', 'dog']) };
  S.mat = Figures.materials(scene);
  S.flame = new B.StandardMaterial('flame', scene); S.flame.disableLighting = true; S.flame.emissiveTexture = S.flame.opacityTexture = Paint.tex(scene, Paint.flame(), 1, 1, true); S.flame.emissiveColor = new B.Color3(1, .86, .62); S.flame.alphaMode = B.Engine.ALPHA_ADD; S.flame.disableDepthWrite = true; S.flame.backFaceCulling = false;
  const house = House.build(S);
  if (portraitImg) Paint.redraw(house.portraitTex, portraitImg);
  if (thomasImg) house.hallFrames.forEach((m, i) => { const c = document.createElement('canvas'); c.width = 256; c.height = 320; c.getContext('2d').drawImage(thomasImg, (i % 4) * 256, (i >> 2) * 320, 256, 320, 0, 0, 256, 320); m.albedoTexture = Paint.tex(scene, c); });

  // ---------------------------------------------------------------- light
  const candle = new B.PointLight('candle', V(0, 1.24, .3), scene); candle.diffuse = new B.Color3(1, .60, .29); candle.specular = new B.Color3(1, .72, .42); candle.shadowMinZ = .06; candle.shadowMaxZ = 7;
  const moon = new B.PointLight('moon', V(-1.5, 2.15, 3.15), scene); moon.diffuse = new B.Color3(.42, .58, 1); moon.specular = moon.diffuse;
  const low = new B.PointLight('low', V(.22, .40, -1.52), scene); low.diffuse = new B.Color3(1, .74, .50); low.range = 2.6; low.falloffType = B.Light.FALLOFF_STANDARD;
  const fill = new B.HemisphericLight('fill', V(0, 1, 0), scene); fill.diffuse = new B.Color3(.62, .52, .50); fill.groundColor = new B.Color3(.34, .20, .14); fill.specular = B.Color3.Black();
  const scareLight = new B.PointLight('scare', V(0, 0, 0), scene); scareLight.parent = cam; scareLight.position.set(.10, -.30, .02); scareLight.diffuse = new B.Color3(1, .82, .62); scareLight.intensity = 0; scareLight.range = 3;
  const shadows = new B.ShadowGenerator(LOW ? 512 : 1024, candle); shadows.usePoissonSampling = true; shadows.bias = .012; shadows.normalBias = .010; shadows.setDarkness(.02); shadows.getShadowMap().refreshRate = 2;

  // ---------------------------------------------------------------- cast
  const people = {}; for (const k of ['mother', 'father', 'sister', 'gran', 'guest', 'plain']) people[k] = new Figures.Person(S, k, House.SEATS[k] || { x: 0, z: -1.90, ry: 0 });
  const family = ['mother', 'father', 'sister', 'gran'].map(k => people[k]);
  const granny = new Figures.Walker(S, 'gran', 1.10), visitor = new Figures.Walker(S, 'guest', 1.20, [.22, .20, .22]), dog = new Figures.Dog(S);
  for (const w of [granny, visitor, dog, people.guest, people.plain]) w.show(false);
  const cast = o => o.root.getChildMeshes().forEach(m => { if (!/eyeball|teeth|socket|legs|fork|spoon|knife/.test(m.name)) shadows.addShadowCaster(m, false); m.receiveShadows = !/eyeball|teeth|socket/.test(m.name); });
  Object.values(people).forEach(cast); [granny, visitor].forEach(cast); Object.values(house.chairs).forEach(c => c.getChildMeshes().forEach(m => shadows.addShadowCaster(m, false))); house.casters.forEach(m => shadows.addShadowCaster(m, false));
  house.room.getChildMeshes().forEach(m => m.receiveShadows = !/flame|lathe|dial/.test(m.name));

  // your own hands
  const mine = Paint.copy(S.mat.skin, 'mine'); const you = new B.TransformNode('hands', scene);
  const handR = new Figures.Arm(S, 'player', 1, 'grip', you), handL = new Figures.Arm(S, 'player', -1, 'flat', you), handU = new Figures.Arm(S, 'player', 1, 'grip', house.under); handU.reach = 1.18;
  for (const a of [handR, handL, handU]) for (const m of Object.values(a.poses)) m.material = mine;
  const myFork = Figures.utensil(scene, 'fork', S.mat.metal), mySpoon = Figures.utensil(scene, 'spoon', S.mat.metal), myKnife = Figures.utensil(scene, 'knife', S.mat.metal); handR.hold(myFork); handR.hold(mySpoon); handU.hold(myKnife); myKnife.material = Paint.copy(S.mat.metal, 'blade'); myKnife.material.albedoColor.set(.30, .29, .27);

  // what shiny things see
  const probe = new B.ReflectionProbe('probe', 128, scene, true, true); probe.position = V(0, 1.12, .1); house.room.getChildMeshes().forEach(m => /plane|ceiling|flame|ribbon|curtain|cloth/.test(m.name) && probe.renderList.push(m)); probe.refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  for (const m of scene.materials) if (/^(eye|metal|china|wet|brass|china2|wet2|metal2|soup)/.test(m.name) && 'reflectionTexture' in m) { m.reflectionTexture = probe.cubeTexture; m.environmentIntensity = /eye/.test(m.name) ? 1.3 : .7; }

  // ---------------------------------------------------------------- lens
  const lens = new B.DefaultRenderingPipeline('lens', true, scene, [cam]); lens.samples = LOW ? 1 : 4; lens.fxaaEnabled = LOW;
  lens.bloomEnabled = true; lens.bloomThreshold = .72; lens.bloomWeight = .30; lens.bloomKernel = 56; lens.bloomScale = .5;
  lens.chromaticAberrationEnabled = !LOW; lens.chromaticAberration.aberrationAmount = 14; lens.chromaticAberration.radialIntensity = 1.4;
  lens.grainEnabled = true; lens.grain.intensity = 11; lens.grain.animated = true;
  const ip = lens.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.35; ip.contrast = 1.18; ip.vignetteEnabled = true; ip.vignetteWeight = 2.6; ip.vignetteStretch = .3; ip.vignetteColor = new B.Color4(0, 0, 0, 0); ip.vignetteBlendMode = B.ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;

  // ---------------------------------------------------------------- state
  const G = { mode: 'title', t: 0, paused: false, course: 0, candles: 3, sim: null, hall: null, name: store.get('name', ''), swallowed: 0, cut: 0, near: 0, lights: 1, flash: 0, freeView: 1, busy: false, told: {}, fade: 1, strikes: 0 };
  const input = { nx: 0, ny: 0, duck: false, act: false, moved: 0, keyX: 0 };
  let yaw = 0, pitch = 0, speed = 0, lean = 0, shakeCam = 0, eyeY = 1.2;

  // time that stops when the game does
  const timers = new Set();
  const wait = s => new Promise(ok => timers.add({ left: s, ok }));
  const until = f => new Promise(ok => timers.add({ f, ok }));
  const cancelAll = () => timers.clear();      // whatever was waiting simply never happens
  function runTimers(dt) { for (const t of [...timers]) { if (t.f ? t.f() : (t.left -= dt) <= 0) { timers.delete(t); t.ok(); } } }
  const quiet = e => console.error(e);

  // ---------------------------------------------------------------- words on screen
  const NAMES = { mother: 'Mother', father: 'Father', gran: 'Grandmother', sister: 'Sister, whispering', guest: '?', home: '', you: 'You' };
  let capTimer = 0;
  function caption(who, text, secs = 3) { if (!opt.captions && who !== 'you') return; $('who').textContent = NAMES[who] ?? ''; $('who').hidden = !NAMES[who]; $('line').textContent = text; $('cap').className = 'on' + (who ? '' : ' note'); capTimer = secs; }
  const note = (text, secs = 2.2) => caption('', text, secs);
  function hint(text, key) { if (key) { if (G.told[key]) return; G.told[key] = 1; } $('hint').textContent = text || ''; $('hint').classList.toggle('on', !!text); G.hintT = text ? 6 : 0; G.hintKey = text ? key : ''; }
  const done = (...keys) => keys.includes(G.hintKey) && hint('');      // they have worked it out
  const fade = (to, secs = .6) => { const f = $('black'); f.style.transition = `opacity ${secs}s`; f.style.opacity = to; return wait(secs); };
  const cut = to => { const f = $('black'); f.style.transition = 'none'; f.style.opacity = to; };

  let talking = null;
  function headOf(who) { if (who === 'gran' && G.granWalk) return granny.head.at; if (who === 'guest') return visitor.root.isEnabled() ? visitor.head.at : people.guest.head.at; return people[who]?.head.at || cam.globalPosition; }
  /* Says a line, waits for it to end. Whispers go straight in the ear. */
  async function speak(key, o = {}) {
    const [who, text, sub] = LINES[key], line = (sub || text).replace('{name}', G.name || '(Your name)');
    talking?.stop(.12);
    const near = who === 'sister' || who === 'home' || o.close, gain = o.gain ?? ({ mother: 1.5, gran: 1.7, father: 1.6, guest: 1.5, sister: .95, home: 1 }[who]);
    const h = talking = sound.play('v:' + key, { gain, close: near, at: near && who === 'home' ? undefined : near ? () => { const r = cam.getDirection(B.Axis.X), b = cam.getDirection(B.Axis.Z), s = o.side ?? (who === 'sister' ? -1 : 1); return cam.globalPosition.add(r.scale(.30 * s)).add(b.scale(-.08)); } : o.at || (() => headOf(who)), ref: near ? .4 : 1.3, delay: o.delay });
    const secs = h.dur || 2.4; caption(who, line, secs + .5);
    const p = people[who]; if (p && who !== 'sister') { p.talk = secs - .5; }
    await wait(secs * (o.wait ?? 1));
  }

  // ---------------------------------------------------------------- sounds of eating
  const loops = {};
  S.onEat = (p, ev) => {
    if (G.mode !== 'course' && G.mode !== 'title') return; const at = B.Vector3.TransformCoordinates(V(.05, .8, .5), p.root.getWorldMatrix());
    const g = G.mode === 'title' ? .3 : 1;
    if (ev === 'scrape') sound.any('scrape', 6, { at, gain: .62 * g, rate: .85 + Math.random() * .3 }); else if (ev === 'clink') sound.any('clink', 5, { at, gain: .40 * g, rate: .9 + Math.random() * .3 }); else if (p.who !== 'father') sound.any('chew', 3, { at: p.head.at.clone(), gain: .5 * g, rate: .8 + Math.random() * .3 });
  };
  function ambience() {
    if (loops.drone) return;
    loops.drone = sound.play('drone', { loop: true, gain: .55, fade: 4, close: true }); loops.rain = sound.play('rain', { loop: true, gain: .30, fade: 3, at: V(-1.5, 1.7, 3.4), ref: 1.4 });
    loops.waltz = sound.play('waltz', { loop: true, gain: .5, fade: 3, at: house.gramAt, ref: 1.1 });
    loops.saw = sound.play('saw', { loop: true, gain: 0, close: true }); loops.strain = sound.play('strain', { loop: true, gain: 0, close: true }); loops.dog = sound.play('dog', { loop: true, gain: 0, at: () => dog.head.at, ref: .5 }); loops.breath = null;
  }
  const waltzRate = () => [1, .93, .84, .72][G.course] || 1;

  // ---------------------------------------------------------------- moods
  const mood = (m, who = family) => who.forEach(p => { p.mode = m; p.target = null; p.head.want.smile = m === 'watch' ? .75 : 0; if (m !== 'eat') p.head.want.jaw = 0; });
  function melt() { const k = Math.min(.95, G.course * .17 + G.strikes * .10); family.forEach((p, i) => p.head.want.melt = k * [.8, 1, 1.15, .75][i]); granny.head.want.melt = k * 1.15; }
  function seatCloser() { family.forEach(p => p.nearTo = clamp(G.near, 0, 1)); people.guest.nearTo = G.near; Object.entries(house.chairs).forEach(([k, c]) => { const s = House.SEATS[k], n = G.near; if (k !== 'mother') { c.position.x = s.x + (s.nx || 0) * n; c.position.z = s.z + (s.nz || 0) * n; c.rotation.y = s.ry + (s.nr || 0) * n; } }); }
  function setCandles(n, silent) { house.candles.forEach((c, i) => { const lit = i < n; if (c.lit && !lit && !silent) sound.play('snuff', { at: c.at, gain: .9 }); if (!c.lit && lit && !silent) sound.play('match', { at: c.at, gain: .5 }); c.lit = lit; c.wax.scaling.y = 1 - G.course * .13; }); G.candles = n; }

  // ---------------------------------------------------------------- the scares
  const jumped = { mother: () => people.mother.head, father: () => people.father.head, sister: () => people.sister.head, gran: () => (G.granWalk ? granny.head : people.gran.head), dog: () => dog.head, guest: () => (visitor.root.isEnabled() ? visitor.head : people.guest.head) };
  async function lunge(who) {
    const H = jumped[who](), n = H.neck, was = { p: n.parent, at: n.position.clone(), r: n.rotation.clone(), on: n.isEnabled(false) };
    G.taken = H; const holder = n.parent; if (who === 'dog') dog.show(true); n.parent = cam; H.want.jaw = opt.soft ? .15 : who === 'guest' ? 0 : 1; H.want.smile = who === 'mother' ? 1 : .4; if (H.dials) H.dials.jaw = opt.soft ? 0 : .5;
    let t = 0; const dur = opt.soft ? 1.5 : .72; G.scare = dt => {
      t += dt; const k = clamp(t / (opt.soft ? 1.2 : .20), 0, 1), z = mix(opt.soft ? .95 : 1.25, opt.soft ? .62 : .335, ease(k)), j = opt.soft ? 0 : .020 + .02 * Math.random();
      n.position.set((Math.random() - .5) * j, -.128 + (Math.random() - .5) * j, z); n.rotation.set((Math.random() - .5) * j * 5, Math.PI + (Math.random() - .5) * j * 6, (Math.random() - .5) * j * 9 + (who === 'gran' ? .3 : 0)); H.dial(dt, 22); H.gaze(cam.globalPosition, dt, 60);
      G.hush = k; scareLight.intensity = opt.soft ? .24 * k : (.34 + .20 * Math.random());
    };
    if (!opt.soft) { sound.any('sting', 2, { close: true, gain: 1.15 }); if (who === 'dog') sound.play('bite', { close: true, gain: 1 }); shakeCam = .05; } else sound.play('swell', { close: true, gain: .3 });
    await wait(dur); cut(1); G.scare = null; G.hush = 0; scareLight.intensity = 0; shakeCam = 0; H.want.jaw = H.want.smile = 0; H.dials.jaw = 0; n.parent = was.p; n.position.copyFrom(was.at); n.rotation.copyFrom(was.r); G.taken = null; if (who === 'dog') dog.show(false);
  }

  function lightning(k = 1) { if (opt.soft) k *= .25; G.flash = k; sound.any('thunder', 2, { gain: .55 * (.5 + k * .5), delay: .35 + Math.random() * 1.2, at: V(-2, 3, 5), ref: 3 }); }

  // ---------------------------------------------------------------- course by course
  const MENU = [
    ['First course', 'Soup', ['Eat when you are told to.', 'Sit up straight when the spoons go quiet.']],
    ['Second course', 'Meat', ['Look at whoever says your name.', 'Do not feed the dog.']],
    ['Third course', 'Greens', ['Do not stare at Grandmother.']],
    ['Fourth course', 'Pudding', ['When the candles go out, keep perfectly still.']],
  ];
  const INTRO = [['wake1', 'wake2', 'wake3'], ['meat1', 'meat2'], ['greens1', 'greens2'], ['pud1', 'pud2']];
  async function menuCard(i) {
    const [a, b, rules] = i === 'hall' ? ['', 'Bed', ['Do not run.', 'Do not look back.']] : MENU[i];
    $('m1').textContent = a; $('m2').textContent = b; $('m3').replaceChildren(...rules.map(r => Object.assign(document.createElement('p'), { textContent: r }))); $('menu').classList.add('on'); sound.play('chime', { gain: .5, close: true });
    await wait(4.6); $('menu').classList.remove('on'); await wait(.7);
  }

  async function startCourse(n, retry) {
    Object.assign(G, { mode: 'between', course: n, cut: n, granWalk: null, busy: true }); store.set('at', Math.max(n, store.get('at', 0)));
    cut(1); resetPose(); house.serve(n); house.strapState(n, 0); Paint.redraw(house.clockTex, Paint.clock([8.2, 9.4, 10.7, 11.8][n])); setCandles(retry ? 3 : Math.min(3, n ? G.candles + 1 : 3), true); if (retry) { G.near = G.strikes = 0; }
    seatCloser(); melt(); family.forEach(p => p.cutlery(n === 1 || n === 2)); myFork.setEnabled(n === 1 || n === 2); mySpoon.setEnabled(n === 0 || n === 3); mood('still'); people.guest.show(n === 3 && G.guestSat); house.chairs.guest.rotation.y = House.SEATS.guest.ry;
    ambience(); loops.waltz.gain(.5, 1); loops.waltz.rate(waltzRate(), 1); sound.play(rand(['clink1', 'clink3']), { gain: .5 });
    await menuCard(n);
    mood('watch'); G.lights = 1; fade(0, 2.2); await wait(.6);
    if (n === 0 && !retry) { await speak('wake1'); await speak('wake2'); await speak('wake3'); } else for (const k of retry ? ['wake1'] : INTRO[n]) await speak(k);
    G.sim = new Supper({ course: n, candles: G.candles }); G.sim.swallowed = 0; G.mode = 'course'; G.busy = false; mood('eat');
    if (n === 0) hint(touch ? 'Hold “Lean under” to look under the table' : 'Hold Space to lean under the table', 'duck'); else if (n === 1) hint(touch ? 'Tap “Eat” to take a bite' : 'Click to take a bite', 'bite');
  }
  function resetPose() { lean = 0; yaw = pitch = 0; G.freeView = 1; for (const k of ['saw', 'strain', 'dog']) loops[k]?.gain(0); hint(''); dog.show(false); granny.show(false); people.gran.show(true); visitor.show(false); G.darkness = 0; }

  const CALLS = { mother: ['cm1', 'cm2'], father: ['cf1'], gran: ['cg1', 'cg2'], sister: ['cs1', 'cs2'] }, THANKS = { mother: ['am1', 'am2'], father: ['af1'], gran: ['ag1', 'ag2'], sister: ['as1'] };
  const bag = {}; const pick = (k, list) => { if (!bag[k]?.length) bag[k] = [...list].sort(() => Math.random() - .5); return bag[k].pop(); };   // no line twice in a row

  function on(e) {
    const s = G.sim;
    switch (e.type) {
      case 'hush':
        mood('freeze'); note(G.course === 0 || G.course === 3 ? '[the spoons go quiet]' : '[the forks go quiet]'); if (lean > .3) { sound.play('heart', { close: true, gain: .9 }); hint(touch ? 'Let go! Sit up!' : 'Let go of Space! Sit up!', 'hush'); } break;
      case 'watch': mood('watch'); break;
      case 'demand': speak(G.told.demand ? pick('d', ['d1', 'd2', 'd3', 'd4', 'd5']) : 'd1').catch(quiet); hint(touch ? 'Tap “Eat”' : 'Click to eat', 'demand'); break;
      case 'obeyed': if (Math.random() < .8) wait(.5).then(() => speak(pick('g', ['g1', 'g2', 'g3', 'g4', 'g5']))).catch(quiet); break;
      case 'eat': mood('eat'); break;
      case 'bite': done('bite', 'demand'); sound.any('chew', 3, { close: true, gain: .75 }); if (G.course > 0) note('You hold it in your mouth.', 2); break;
      case 'swallow': G.swallowed++; sound.play('gulp', { close: true, gain: .9 }); note(G.course === 0 ? 'You swallow.' : 'Your mouth was already full. You swallow.', 2.4); break;
      case 'call': {
        const p = people[e.who]; p.mode = 'call'; p.head.want.smile = .7; p.leanTo = .30;
        if (e.who === 'father') { sound.play('knock', { at: V(-.45, .8, .5), gain: 1.5, ref: 1.2 }); wait(.9).then(() => s.call && speak('cf1')).catch(quiet); caption('father', '[Father knocks on the table]', 3); } else speak(pick('c' + e.who, CALLS[e.who])).catch(quiet);
        hint('Look at them', 'call'); break;
      }
      case 'answered': { done('call'); const p = people[e.who]; p.mode = 'eat'; p.head.want.smile = 0; if (Math.random() < .75) speak(pick('a' + e.who, THANKS[e.who]), { gain: e.who === 'sister' ? .7 : undefined }).catch(quiet); break; }
      case 'squeal': sound.play('squeal', { close: true, gain: .75 }); note('[the strap shrieks]'); break;
      case 'cut': sound.play('snap', { close: true, gain: 1 }); G.cut = G.course + 1; hint(''); note('The strap gives.', 2.4); break;
      case 'dogNear': sound.play('growl', { at: () => dog.head.at, gain: 1.1, ref: .5 }); if (lean < .5) note('[something breathes against your knee]', 2.6); else hint(s.mouthFull ? (touch ? 'Look at it and tap to spit your food out' : 'Look at it and click to spit your food out') : 'Your mouth is empty. Sit up and take a bite', 'dog' + s.mouthFull); break;
      case 'fed': sound.play('spit', { close: true, gain: .8 }); sound.play('eat', { at: () => dog.head.at, gain: 1.2, delay: .35, ref: .5 }); sound.play('scuttle', { at: () => dog.head.at, gain: 1, delay: 1.6, ref: .5 }); G.dogBusy = 2.0; note('[it eats]', 2); break;
      case 'empty': note('There is nothing in your mouth to give it.', 2.2); break;
      case 'granUp': G.granWalk = { t: 0, dur: e.dur }; sound.play('chair', { at: headOf('gran').clone(), gain: 1.1 }); speak(pick('gu', ['gu1', 'gu2'])).catch(quiet); loops.hum = sound.play('hum', { loop: true, gain: 1.25, fade: 3, at: () => granny.head.at, ref: .7, rate: .92 }); people.gran.show(false); granny.show(true); hint('Do not look at her face', 'gran'); break;
      case 'granDown': endWalk(); if (Math.random() < .6) speak('gd1').catch(quiet); break;
      case 'gutter': mood('freeze'); speak(pick('dk', ['dk1', 'dk2'])).catch(quiet); G.gutter = 1; hint(touch ? 'Let go of everything' : 'Take your hand off the mouse', 'dark'); break;
      case 'dark': goDark(e.dur).catch(quiet); break;
      case 'light': G.gutter = 0; G.darkness = 0; visitor.show(false); loops.breath?.stop(.5); sound.play('match', { gain: .8 }); loops.waltz.gain(.5, .5); G.guestSat = true; people.guest.show(true); people.guest.mode = 'still'; mood('eat'); G.guestTurn = (G.guestTurn || 0) + 1; speak(pick('lt', ['lt1', 'lt2'])).catch(quiet); break;
      case 'strike': strike(e).catch(quiet); break;
      case 'cleared': clearCourse().catch(quiet); break;
    }
  }
  function endWalk() { loops.hum?.stop(.8); loops.hum = null; G.granWalk = null; granny.show(false); people.gran.show(true); }

  async function goDark(dur) {
    G.darkness = 1; mood('still'); house.candles.forEach((c, i) => c.lit && sound.play('snuff', { at: c.at, gain: .9, delay: i * .12 })); loops.waltz.gain(0, .05); people.guest.show(false);
    const s = G.sim, ok = () => G.sim === s && s.beat === 'dark', side = Math.random() < .5 ? 1 : -1; note('[keep still]', 2.6);
    loops.breath = sound.play('breath', { loop: true, gain: 0, close: true, ref: .35, at: () => { const a = (G.t * .55) * side + 2.4, r = cam.getDirection(B.Axis.X), f = cam.getDirection(B.Axis.Z); return cam.globalPosition.add(r.scale(Math.sin(a) * .30)).add(f.scale(Math.cos(a) * .22)); } }); loops.breath.gain(.95, 1.1);
    const seen = async (at, face, stoop) => { visitor.show(true); visitor.stoop = stoop; visitor.update(at, face, .001, cam.globalPosition); visitor.update(at, face, .5, cam.globalPosition); lightning(1); await wait(.55); visitor.show(false); };
    await wait(1.0); if (!ok()) return; sound.any('creak', 4, { at: V(0, .1, 2.7), gain: 1 }); await seen(V(.05, 0, 2.62), Math.PI, 0);
    await wait(1.25); if (!ok()) return; sound.any('shoe', 3, { at: V(-side * 1.6, .1, .4), gain: 1.1 }); await seen(V(-side * 1.66, 0, .05), side * Math.PI / 2 + side * .5, .15);
    await wait(.7); if (!ok()) return; speak(pick('gx', ['gx1', 'gx2', 'gx3']), { close: true, side }).catch(quiet);
    if (lean < .5) { await wait(.85); if (!ok()) return; await seen(V(side * .62, 0, -1.22), Math.PI - side * .55, .62); } else { await wait(.8); if (ok()) sound.any('bare', 3, { at: V(side * .5, 0, -1.9), gain: 1.4 }); }
  }

  async function strike(e) {
    G.busy = true; talking?.stop(.05); for (const k of ['saw', 'strain', 'dog']) loops[k]?.gain(0, .02); loops.waltz.rate(.25, .25); loops.waltz.gain(0, .3); loops.breath?.stop(.1); hint(''); $('cap').className = '';
    G.strikes++; await lunge(e.who); G.granWalk && endWalk(); G.darkness = 0; G.gutter = 0; visitor.show(false); sound.silence(.5, [loops.drone, loops.rain, loops.waltz, loops.saw, loops.strain, loops.dog, ...[...sound.live].filter(h => /sting|bite/.test(h.name))]);
    await wait(1.0); G.near = Math.min(1, G.near + .5); setCandles(G.sim.candles); await wait(.5); resetPose(); if (G.course === 3 && G.guestSat) people.guest.show(true);
    if (G.sim.over === 'lost') return lost();
    await speak('x' + e.why); if (!G.told.closer) { G.told.closer = 1; await wait(.2); await speak('closer'); }
    for (let i = 0; i < 4; i++) { sound.play('chair', { at: V(rand([-1, 1]), .2, rand([-.4, .5, 1.6])), gain: .9, rate: .8 + Math.random() * .4, delay: i * .22 }); } seatCloser(); melt(); await wait(.9);
    mood('watch'); family.forEach(p => { p.near = p.nearTo; }); fade(0, 1.6); loops.waltz.gain(.5, 1); loops.waltz.rate(waltzRate(), .8); await wait(1.4); mood('eat'); G.sim.resume(); G.busy = false;
  }

  async function clearCourse() {
    G.mode = 'between'; G.busy = true; G.candles = G.sim.candles; if (G.granWalk) endWalk(); mood('watch'); hint(''); await wait(1.1);
    if (G.course === 3) return excuse(); await fade(1, 1.8); await wait(.5); startCourse(G.course + 1).catch(quiet);
  }

  // ---------------------------------------------------------------- under the table: her advice, and your name
  const ADVICE = [null, 'smeat', 'sgreens', 'spud'];
  async function whisper() {
    const n = G.course, s = G.sim; if (G['said' + n]) return; G['said' + n] = 1;
    s.quiet = Math.max(s.quiet, 13); if (n === 0) { await wait(.5); await speak('sis1'); await speak('sis2'); hint(touch ? 'Hold “Cut” on the strap. Let go before it shrieks' : 'Hold the mouse button to cut. Let go before it shrieks', 'cut'); s.quiet = Math.max(s.quiet, 5); } else { await wait(.4); await speak(ADVICE[n]); s.quiet = clamp(s.quiet, 2, 6); }
  }
  async function askName() {
    G.asked = 1; const s = G.sim; G.busy = true; G.naming = true; loops.saw.gain(0); loops.strain.gain(0); s.strain = 0; await speak('sis3', { wait: .85 });
    $('carve').classList.add('on'); const f = $('carvename'); f.value = ''; f.focus(); const v = await new Promise(r => { const ok = e => { e.preventDefault(); r(f.value.trim()); }; $('carveform').onsubmit = ok; $('carveform').querySelector('button').onclick = ok; f.onkeydown = e => { if (e.key === 'Enter') ok(e); }; }); $('carve').classList.remove('on'); f.blur(); canvas.focus?.();
    G.name = v; store.set('name', v); Paint.redraw(house.underTex, Paint.underside(v)); for (let i = 0; i < 4; i++) sound.any('scrape', 6, { close: true, gain: .3, rate: .5, delay: i * .16 }); G.peek = 3.4; await wait(1.1); await speak('sis4'); s.quiet = Math.max(s.quiet, 3.5); input.act = input.duck = false; G.naming = false; G.busy = false;
  }

  // ---------------------------------------------------------------- "may I be excused?"
  async function excuse() {
    G.mode = 'excuse'; mood('watch'); family.forEach(p => p.head.want.smile = .5); loops.waltz.rate(.2, .5); loops.waltz.gain(0, .6); await wait(1.6); await speak('ex1'); await wait(.4); $('ask').classList.add('on');
    await new Promise(r => { $('askbtn').onclick = r; G.askNow = r; }); G.askNow = null; $('ask').classList.remove('on'); caption('you', 'May I be excused?', 3); await wait(1.8);
    G.zoom = 1; loops.drone.gain(.15, .8); loops.rain.gain(.05, .8); family.forEach(p => p.head.want.smile = 0); await wait(2.4); people.mother.head.want.jaw = .55; sound.play('strain', { gain: .16, rate: .5, at: people.mother.head.at.clone() }).stop(2); await wait(2.6); people.mother.head.want.jaw = 0; people.mother.head.want.smile = 1; await wait(1.0);
    await speak('ex2'); await wait(.4); fade(1, 3.4); await speak('ex3'); G.zoom = 0; await wait(.8); await enterHall();
  }

  // ---------------------------------------------------------------- the hallway
  const HX = House.HALL.x, hallCam = p => p * 13.9;
  async function enterHall() {
    cut(1); G.mode = 'between'; store.set('at', 4); loops.waltz?.gain(0, .1); loops.drone.gain(.7, 1); loops.rain.gain(.12, 1); await menuCard('hall'); setHall(true); G.hall = new Hall({ length: 15 }); G.mode = 'hall'; yaw = pitch = 0; input.nx = input.ny = 0; fade(0, 2.4); wait(1.2).then(() => hint(touch ? 'Hold “Walk”. If your head turns, drag it back' : 'Hold the mouse button to walk. If your head starts to turn, pull it back', 'walk')).catch(quiet);
  }
  function setHall(v) {
    house.hall.setEnabled(v); house.room.setEnabled(!v); shadows.getShadowMap().refreshRate = v ? 0 : 2; candle.shadowEnabled = !v; people.guest.show(false); people.plain.show(false); people.gran.show(!v); granny.show(v); granny.stoop = 0; house.sconces.forEach(s => s.lit = true); house.exit.rotation.y = 0; G.lights = 1; G.darkness = 0;
    for (const k of ['mother', 'father', 'sister']) { const p = people[k]; p.legs.setEnabled(!v); p.seat = v ? { x: HX + { mother: 0, father: .42, sister: -.44 }[k], y: { mother: .46, father: .40, sister: .52 }[k], z: -2, ry: 0 } : House.SEATS[k]; p.near = p.nearTo = 0; p.fork.setEnabled(false); p.spoon.setEnabled(false); p.knife.setEnabled(!v); p.R.pose(v ? 'reach' : 'grip'); p.L.pose(v ? 'reach' : 'grip'); p.grab = p.grabL = null; p.mode = v ? 'call' : 'still'; }
    if (!v) { G.hall = null; seatCloser(); }
  }
  async function hallEvent(e) {
    if (e.type === 'voice') { const at = () => { const f = cam.globalPosition; return V(f.x + e.dir * .55, 1.45, f.z - .85); }; if (e.who === 'father') sound.play('knock', { at: at(), gain: 1.6 }); await speak(e.line, { at, close: false, side: e.dir, gain: e.who === 'sister' ? 1.3 : 1.9 }); }
    else if (e.type === 'turned') { G.mode = 'between'; talking?.stop(.05); hint(''); await lunge(e.who || 'mother'); await wait(1.2); setHall(false); store.set('at', 4); await speak('wake1'); await wait(.5); over('You looked.', 'She only wanted you to look.', 'Ask again', () => { cut(1); resetPose(); G.course = 3; G.cut = 4; house.strapState(4, 0); mood('watch'); fade(0, 1.6); excuse().catch(quiet); }); }
    else if (e.type === 'door') { G.mode = 'between'; talking?.stop(.4); hint(''); sound.play('door', { at: V(HX, 1, 15), gain: 1.1 }); G.opening = 1; await wait(1.6); $('black').style.background = '#cfd8e2'; await fade(1, 2.0); await wait(.6); $('black').style.background = '#000'; await wait(1.2); await finale(); }
  }

  // ---------------------------------------------------------------- endings
  async function finale() {
    setHall(false); G.opening = 0; sound.silence(2); for (const k in loops) loops[k] = null; store.set('won', store.get('won', 0) + 1); store.set('at', 0);
    const ate = G.swallowed, lines = ate >= 8 ? ['You drove until it got light.', 'You were not hungry. You have not been hungry since.', 'This morning there was wax under your fingernails,', 'and it would not come off, because it was not on you.'] : ['You drove until it got light.', 'You washed your hands four times.', 'At home, somebody had laid the table.', 'There was one more chair than there should have been.'];
    $('end').classList.add('on'); $('endlines').replaceChildren(); for (const l of lines) { const p = document.createElement('p'); p.textContent = l; $('endlines').append(p); await wait(.1); p.className = 'on'; sound.play('heart', { close: true, gain: .5 }); await wait(3.0); } await wait(1.2); $('end').classList.remove('on'); await wait(1.4);
    // one last place setting
    resetPose(); G.mode = 'home'; G.near = G.strikes = 0; G.course = 0; G.cut = 0; seatCloser(); setCandles(3, true); house.serve(-1); house.strapState(4, 0); family.forEach(p => p.show(false)); Paint.redraw(house.cardTex, Paint.card(G.name || 'You')); pitch = .3; input.nx = 0; input.ny = .45; yaw = 0; fade(0, 3); await wait(3.4); await speak('home'); await wait(.5);
    sound.play('chair', { gain: 1, at: V(0, .4, -2.6), ref: 1.2 }); await wait(.9); cut(1); sound.play('thud', { close: true }); await wait(1.4); family.forEach(p => p.show(true)); Paint.redraw(house.cardTex, Paint.card('Thomas'));
    over('You were excused.', `Bites swallowed: ${ate}.  Candles left burning: ${G.candles}.`, 'Play again', () => begin(0));
  }
  async function lost() {
    G.mode = 'between'; store.set('lost', store.get('lost', 0) + 1); sound.silence(1.5, [loops.drone, loops.rain, loops.waltz, loops.saw, loops.strain, loops.dog]); await speak('xlast'); await wait(1.2);
    // now you are in the empty chair, and somebody else is in yours
    G.near = 0; seatCloser(); family.forEach(p => { p.near = 0; }); people.guest.show(false); people.plain.show(true); people.plain.mode = 'still'; people.plain.leanTo = .22; setCandles(3, true); mood('watch'); family.forEach(p => { p.target = people.plain.head.at.clone(); p.leanTo = .2; }); G.mode = 'replaced'; yaw = pitch = 0; input.nx = input.ny = 0; loops.waltz.rate(1, .1); loops.waltz.gain(.35, 1);
    fade(0, 2.6); await wait(2.2); await speak('wake1'); await speak('wake2'); people.plain.target = headOf('mother'); await wait(.8); await speak('wake3'); await wait(.5); loops.waltz.gain(0, .2); family.forEach(p => { p.target = null; p.head.want.smile = 1; }); await wait(1.7); cut(1); sound.play('thud', { close: true, gain: .9 }); await wait(1); people.plain.show(false); family.forEach(p => p.leanTo = 0);
    over('Goodnight, Thomas.', 'There was always a chair for you.', 'Sit back down', () => begin(G.course, true));
  }
  function over(title, text, button, go) { $('o1').textContent = title; $('o2').textContent = text; const b = $('o3'); b.textContent = button; $('over').classList.add('on'); G.mode = 'over'; b.onclick = () => { $('over').classList.remove('on'); go(); }; $('o4').onclick = () => { $('over').classList.remove('on'); title_(); }; b.focus(); }

  // ---------------------------------------------------------------- beginning
  function begin(n, retry) { cancelAll(); sound.ctx.resume?.(); $('title').classList.remove('on'); if (!retry) { G.told = {}; G.swallowed = 0; G.strikes = 0; G.near = 0; G.candles = 3; for (let i = 0; i < 4; i++) G['said' + i] = 0; G.asked = 0; G.guestSat = false; if (n) G.asked = 1; } if (n === 4) { ambience(); G.course = 3; resetPose(); G.cut = 4; house.strapState(4, 0); house.serve(3); return enterHall().catch(quiet); } startCourse(n, retry).catch(quiet); }
  function title_() {
    cancelAll(); if (G.hall) setHall(false); resetPose(); G.mode = 'title'; G.titleT = 0; G.near = 0; G.strikes = 0; G.course = 0; seatCloser(); melt(); house.serve(0); house.strapState(0, 0); setCandles(3, true); mood('eat'); people.guest.show(false); people.plain.show(false); $('title').classList.add('on'); const at = store.get('at', 0); $('resume').hidden = !(at > 0); $('resume').textContent = at >= 4 ? 'Go back to the hallway' : at > 0 ? `Go back to the ${MENU[at][1].toLowerCase()}` : ''; $('resume').onclick = () => begin(at); fade(0, 2);
  }

  // ---------------------------------------------------------------- hands on the controls
  let touch = LOW;
  const press = (k, v) => { if (G.naming) return; input[k] = v; if (v && k === 'act') input.tap = true; };   // a tap can begin and end between two frames
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return; const nx = clamp(e.clientX / innerWidth * 2 - 1, -1, 1), ny = clamp(e.clientY / innerHeight * 2 - 1, -1, 1);
    input.moved += Math.hypot((nx - input.nx) * 78, (ny - input.ny) * 32); input.nx = nx; input.ny = ny;
  });
  let drag = null;
  addEventListener('pointerdown', e => { sound.ctx.resume?.(); if (e.target.closest?.('button,input,label,a,.panel')) return; if (e.pointerType === 'touch') { if (!touch) { touch = true; } document.body.classList.add('touch'); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; } e.preventDefault(); if (e.button === 0) { G.mode === 'excuse' && G.askNow?.(); press('act', true); } if (e.button === 2) press('duck', true); });
  addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = (e.clientX - drag.x) / innerWidth * 2.2, dy = (e.clientY - drag.y) / innerHeight * 2; input.nx = clamp(input.nx - dx * -1, -1, 1); input.ny = clamp(input.ny + dy, -1, 1); input.moved += Math.hypot(dx * 78, dy * 32); drag.x = e.clientX; drag.y = e.clientY; });
  const lift = e => { if (drag && e.pointerId === drag.id) drag = null; if (e.pointerType !== 'touch') { if (e.button === 0) press('act', false); if (e.button === 2) press('duck', false); } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.preventDefault());
  for (const [id, k] of [['bduck', 'duck'], ['bact', 'act']]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); press(k, true); b.classList.add('down'); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(x, () => { input[k] = false; b.classList.remove('down'); }); }
  const KEYS = { Space: 'duck', KeyS: 'duck', ArrowDown: 'duck', ControlLeft: 'duck', KeyE: 'act', Enter: 'act', KeyW: 'act', ArrowUp: 'act' };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.code === 'Escape' || e.code === 'KeyP') { pause(!G.paused); return; } if (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return; if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.keyX = -1; if (e.code === 'ArrowRight' || e.code === 'KeyD') input.keyX = 1; const k = KEYS[e.code]; if (k) { e.preventDefault(); if (!e.repeat) press(k, true); } });
  addEventListener('keyup', e => { if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'].includes(e.code)) input.keyX = 0; const k = KEYS[e.code]; if (k) input[k] = false; });
  addEventListener('blur', () => { input.duck = input.act = false; }); document.addEventListener('visibilitychange', () => document.hidden && !['title', 'over'].includes(G.mode) && pause(true));
  function pause(v) { if (G.naming || (v && ['title', 'over'].includes(G.mode) && !G.paused)) return; G.paused = v; $('pause').classList.toggle('on', v); v ? sound.ctx.suspend?.() : sound.ctx.resume?.(); if (v) $('unpause').focus(); }
  $('unpause').onclick = () => pause(false); $('quit').onclick = () => { pause(false); sound.silence(.5); for (const k in loops) loops[k] = null; title_(); }; $('pausebtn').onclick = () => pause(true);
  $('start').onclick = () => begin(0);
  document.querySelectorAll('[data-opt]').forEach(el => { const k = el.dataset.opt; el.type === 'checkbox' ? el.checked = opt[k] : el.value = opt[k]; el.oninput = () => { opt[k] = el.type === 'checkbox' ? el.checked : +el.value; document.querySelectorAll(`[data-opt=${k}]`).forEach(o => o !== el && (o.type === 'checkbox' ? o.checked = opt[k] : o.value = opt[k])); if (k === 'volume') sound.setVolume(opt.volume); store.set('opt', opt); }; });

  // ---------------------------------------------------------------- where Grandmother goes
  const PATH = [[.98, -.42], [1.46, -.75], [1.30, -1.45], [.66, -1.98], [.66, -1.98], [.30, -2.75], [-.75, -2.70], [-1.62, -1.70], [-1.66, -.30], [-1.60, 1.10], [-.95, 2.55], [.55, 2.62], [1.62, 1.50], [1.50, .10], [.98, -.42]].map(([x, z]) => V(x, 0, z));
  const PACE = [0, .07, .15, .23, .40, .48, .555, .635, .705, .77, .84, .895, .945, .975, 1];
  function granAt(u) { let i = 0; while (i < PACE.length - 2 && u > PACE[i + 1]) i++; const k = clamp((u - PACE[i]) / (PACE[i + 1] - PACE[i]), 0, 1), n = PATH.length - 1, P = j => PATH[clamp(j, 0, n)]; return i === 3 ? PATH[3].clone() : B.Vector3.CatmullRom(P(i - 1), P(i), P(i + 1), P(i + 2), k); }

  // ---------------------------------------------------------------- every frame
  const angleTo = p => { const f = cam.getDirection(B.Axis.Z), d = p.subtract(cam.globalPosition).normalize(); return Math.acos(clamp(B.Vector3.Dot(f, d), -1, 1)) / D; };
  let gFace = 0, clockT = 0, lastDog = 0, stormT = 9, vis = 0;
  function update(dt) {
    G.t += dt; const act = input.act || !!input.tap; input.tap = false; runTimers(dt); const s = G.sim, live = G.mode === 'course' && s && !s.frozen && !G.busy && !s.over; input.nx = clamp(input.nx + input.keyX * dt * 1.5, -1, 1); if (input.keyX) input.moved += dt * 100;
    speed = toward(speed, input.moved / Math.max(dt, .001), 14, dt); input.moved = 0; if (capTimer > 0 && (capTimer -= dt) <= 0) $('cap').className = ''; if (G.hintT > 0 && (G.hintT -= dt) <= 0) $('hint').classList.remove('on');

    // rules
    let aimDog = false;
    if (live) {
      const gaze = {}; for (const p of family) gaze[p.who] = angleTo(p.head.at); if (G.granWalk) gaze.gran = angleTo(granny.head.at); aimDog = s.def.dog && s.dog > .22 && lean > .8 && angleTo(dog.head.at) < 14;
      const ev = s.step(dt, { duck: input.duck, act, aimDog, gaze, motion: speed }); lean = s.lean; ev.forEach(on); if (lean > .9) done('duck'); if (lean < .2) done('hush');
      if (lean > .9 && !G['said' + G.course]) whisper().catch(quiet); if (G.course === 0 && !G.asked && s.progress > .34 && lean > .9 && s.beat === null) askName().catch(quiet);
      if (s.jam <= 0 && s.progress > 0 && lean > .9 && G.course === 0) hint('Sit up before they look. Forks and spoons make noise. Listen for when they stop', 'listen');
    } else if (!G.scare) { if (G.naming) lean = 1; else if (G.mode !== 'course') lean = toward(lean, 0, 6, dt); }

    // view
    const inHall = G.mode === 'hall', e = ease(lean); let ty, tp;
    if (inHall) { ty = input.nx * 125; tp = input.ny * 26 + 2; } else if (G.mode === 'replaced') { ty = input.nx * 60 - 141; tp = input.ny * 20 + 5; } else { ty = mix(input.nx * 78, input.nx * 52, e); tp = mix(input.ny * (input.ny > 0 ? 44 : 20) + 3, input.ny * (input.ny > 0 ? 27 : 55) + 17, e); }
    if (G.peek > 0) { G.peek -= dt; ty = 0; tp = -27; }
    if (G.zoom) { ty *= .15; tp *= .15; }
    const f = G.mode === 'replaced' ? 6 : 10; yaw = toward(yaw, ty, G.mode === 'replaced' && Math.abs(yaw - ty) > 90 ? 99 : f, dt); pitch = toward(pitch, tp, f, dt);
    let cx = 0, cy = mix(1.2, .43, e), cz = mix(-1.90, -1.60, e) - Math.sin(e * Math.PI) * .10, vy = yaw;
    if (inHall && G.hall) { for (const ev of G.hall.step(dt, { walk: (input.act || input.duck) && !G.scare, yaw })) hallEvent(ev).catch(quiet); G.hallPos = G.hall.pos; vy = yaw + G.hall.drift; }
    if (house.hall.isEnabled()) { const b = (G.hallPos || 0) * 42; cx = HX + Math.sin(b * .5) * .018; cy = 1.50 + Math.abs(Math.sin(b)) * .022; cz = hallCam(G.hallPos || 0) + (G.opening ? .25 : 0); if (!inHall && G.hall) vy = yaw + G.hall.drift; }
    if (G.mode === 'replaced') { cx = .86; cy = 1.16; cz = .74; }
    G.zoomK = toward(G.zoomK || 0, G.zoom || 0, .35, dt); cz += (G.zoomK || 0) * 1.35;
    const sw = .0022; cam.position.set(cx + Math.sin(G.t * .7) * sw + (Math.random() - .5) * shakeCam, cy + Math.sin(G.t * 1.3) * sw + (Math.random() - .5) * shakeCam, cz); const tremble = live ? s.strain * s.strain * .010 : 0;
    cam.rotation.set((pitch + (inHall ? 0 : 0)) * D + (Math.random() - .5) * tremble, vy * D + (Math.random() - .5) * tremble, Math.sin(e * Math.PI) * .10); const asp = engine.getAspectRatio(cam); cam.fov = asp > 1.5 ? .84 : clamp(2 * Math.atan(Math.tan(.42) * 1.5 / asp), .84, 1.32); cam.computeWorldMatrix(true); const eye = cam.globalPosition;
    sound.under(house.hall.isEnabled() ? 0 : e); sound.listen(cam); sound.tick();

    // the family
    for (const p of [...family, people.guest, people.plain]) {
      if (!p.root.isEnabled() || p.head === G.taken) continue; if (p.talk > 0) { p.talk -= dt; p.head.want.jaw = p.who === 'father' ? .5 : .10 + .20 * Math.abs(Math.sin(G.t * 9.3) * Math.sin(G.t * 5.1)); if (p.talk <= 0) p.head.want.jaw = 0; }
      if (G.mode === 'title') titleMood(p, eye, dt); if (p.who === 'guest') { p.target = V(1 - (G.guestTurn || 0) * .3, .8 + (G.guestTurn || 0) * .12, .72 - (G.guestTurn || 0) * .55); }
      if (p.mode === 'watch') p.leanTo = p.who === 'mother' ? .10 + G.near * .30 : .06; p.update(dt, eye);
    }
    if (house.hall.isEnabled()) { const gap = mix(2.2, .92, G.hallPos || 0), z = eye.z - gap; for (const [k, dz] of [['mother', 0], ['father', -.28], ['sister', .12]]) people[k].seat.z = z + dz; if (G.taken !== granny.head) { if (granny.update(V(HX + .12, 0, z - .75), 0, dt, eye)) sound.any('bare', 3, { at: V(HX, 0, z), gain: .8 }); } }

    // Grandmother out of her chair
    if (G.granWalk && G.taken !== granny.head && s) { const g = s.gran, u = g ? clamp(g.t / g.dur, 0, 1) : 0, at = granAt(u), nx = granAt(Math.min(1, u + .012)); const pausing = u > .225 && u < .405; let want = pausing ? -.72 : Math.atan2(nx.x - at.x, nx.z - at.z); let d = want - gFace; d = Math.atan2(Math.sin(d), Math.cos(d)); gFace += d * (1 - Math.exp(-6 * dt)); granny.stoop = toward(granny.stoop, pausing ? .62 : .10, 2.2, dt); if (granny.update(at, gFace, dt, pausing ? eye : B.Vector3.Lerp(eye, at.add(V(Math.sin(gFace), 1.3, Math.cos(gFace))), .35))) sound.any('bare', 3, { at: at.clone(), gain: 1.15, rate: .85 + Math.random() * .25 }); }

    // the thing under the table
    if (s && s.def.dog && G.mode === 'course' && G.taken !== dog.head) {
      const k = G.dogBusy > 0 ? lastDog : Math.ceil(s.dog * 9) / 9; G.dogBusy = Math.max(0, (G.dogBusy || 0) - dt); lastDog = toward(lastDog, G.dogBusy > 0 ? lastDog : k, k < lastDog ? 1.8 : 5, dt); const moving = Math.abs(lastDog - k) > .012 && !(G.dogBusy > 0), q = ease(lastDog), at = V(mix(-.10, .38, q), 0, mix(1.35, -.50, lastDog));
      if (!dog.root.isEnabled()) dog.show(true); if (moving && !G.dogMoving && lastDog > .05) sound.play('scuttle', { at: () => dog.head.at, gain: .55 + .5 * lastDog, ref: .5 }); G.dogMoving = moving; dog.jaw = G.dogBusy > 0 ? .5 + .5 * Math.sin(G.t * 24) : clamp((lastDog - .5) * 1.4, 0, .75); dog.update(dt, at, Math.PI + (k < lastDog - .05 ? 0 : -.18 * q), eye, moving); loops.dog?.gain(live ? clamp(lastDog * 1.5 - .15, 0, 1.15) * (lean > .5 ? 1 : .55) : 0, .2);
    } else if (dog.root.isEnabled() && G.taken !== dog.head) { dog.show(false); lastDog = 0; }

    hands(dt, live, e, aimDog); lights(dt, e, eye);
    // room life
    house.record.rotation.y += dt * 3.2 * (loops.waltz ? waltzRate() : 0); house.pendulum.rotation.z = Math.sin(G.t * Math.PI) * .13; clockT -= dt; if (clockT <= 0 && !house.hall.isEnabled() && loops.drone) { clockT = 2; sound.play('clock', { at: house.clockAt, gain: G.mode === 'excuse' ? 1.5 : .42, ref: 1 }); }
    if (G.mode === 'course' && !G.darkness && (stormT -= dt) < 0) { stormT = 16 + Math.random() * 26; lightning(.30 + Math.random() * .3); }
    if (house.mirror.material) { const near = house.hall.isEnabled() && (G.hallPos || 0) > .22; house.mirror.material.reflectionTexture.refreshRate = near ? 1 : 0; }
    if (G.opening) house.exit.rotation.y = toward(house.exit.rotation.y, -1.35, .9, dt);

    // the little there is of an interface
    const showCut = live && lean > .8 && s.progress < 1; $('cut').classList.toggle('on', !!showCut); if (showCut) { $('cutp').style.transform = `scaleX(${s.progress})`; $('cuts').style.transform = `scaleX(${s.strain})`; $('cut').classList.toggle('hot', s.strain > .7); }
    $('dot').classList.toggle('on', live || inHall); $('dot').classList.toggle('dog', aimDog); $('mouth').classList.toggle('on', !!(live && s.mouthFull && G.course > 0)); document.body.classList.toggle('playing', live || inHall); if (touch) { $('bact').textContent = inHall ? 'Walk' : lean > .6 ? (aimDog ? 'Spit' : 'Cut') : 'Eat'; $('bduck').hidden = inHall; }
    G.scare?.(dt);
  }
  /* On the title screen they are eating, until you have been looking for a while. */
  function titleMood(p, eye, dt) { if (p === family[0]) G.titleT = (G.titleT || 0) + dt; const t = (G.titleT || 0) % 26; if (t > 13 && t < 21) { if (p.mode !== 'watch' && t > 14.3) { p.mode = 'watch'; p.head.want.smile = .7; } else if (t < 14.3) p.mode = 'freeze'; } else if (p.mode !== 'eat') { p.mode = 'eat'; p.head.want.smile = 0; } }

  function hands(dt, live, e, aimDog) {
    const s = G.sim, bite = live ? s.biting : 0, show = !house.hall.isEnabled() && G.mode !== 'replaced' && G.mode !== 'home'; you.setEnabled(show && e < .6); house.under.setEnabled(show && e > .35); house.you.position.z = e > .5 ? -1.40 : -1.72; house.you.setEnabled(!house.hall.isEnabled() && G.mode !== 'replaced');
    { const v = G.thigh = toward(G.thigh ?? 1, e > .5 && pitch < -4 ? 0 : 1, 9, dt); house.legs.visibility = v > .98 ? 1 : v; house.legs.setEnabled(v > .02); house.knees.setEnabled(v <= .98); }
    const waxed = clamp(G.course * .12 + G.swallowed * .13, 0, 1); mine.albedoColor.set(mix(1, 1.12, waxed), mix(1, 1.30, waxed), mix(1, 1.34, waxed)); mine.roughness = mix(.58, .30, waxed);
    if (you.isEnabled()) { const k = ease(bite), w = B.Vector3.Lerp(V(.215, .820, -1.40), V(.125, 1.06, -1.66), k); handR.set(V(.24, .93, -1.86), w, V(.8, -.6, -.2), B.Vector3.Lerp(V(-.15, 1, 0), V(.5, .5, .4), k)); handR.aim(B.Vector3.Lerp(V(-.45, -.22, .82), V(-.62, .30, -.60), k)); handL.set(V(-.24, .93, -1.86), V(-.255, .798, -1.40), V(-.8, -.6, -.2), V(0, 1, 0)); }
    if (house.under.isEnabled() && s) { const st = house.straps[Math.min(3, G.course)], cutting = live && s.cutting, saw = cutting ? Math.sin(G.t * 21) * .032 : 0; vis = toward(vis, live && input.act && !aimDog && s.progress < 1 ? 1 : .25, 9, dt); const rest = V(.245, .235, -1.20), sh = V(.27, .50, -1.66), pole = V(.7, .3, -.5), palm = V(.1, .8, -.6), dir = V(-.96, -.20, .16), k = clamp((vis - .25) / .75, 0, 1), on = handU.wristFor(V(st.x - .030 + saw, st.y + .012 - .016 * s.progress, -1.066), dir, .168, sh, pole, palm); handU.set(sh, B.Vector3.Lerp(rest, on, k), pole, palm); handU.point(B.Vector3.Lerp(V(-.75, -.10, .60), dir, k)); house.strapState(G.cut, live || G.busy ? s.progress : 0); loops.saw?.gain(cutting ? .50 : 0, .03); loops.strain?.gain(live ? s.strain * s.strain * .75 : 0, .04); loops.strain?.rate(.75 + (live ? s.strain : 0) * .9, .04); }
    else { loops.saw?.gain(0, .03); loops.strain?.gain(0, .05); }
  }

  function lights(dt, e, eye) {
    const hall = house.hall.isEnabled(), t = G.t, dark = G.darkness || 0; G.lights = toward(G.lights, dark ? 0 : 1, dark ? 9 : 2.2, dt); const gut = G.gutter && !dark ? .45 + .55 * Math.abs(Math.sin(t * 17) * Math.sin(t * 7.3)) : 1; let n = 0, x = 0, z = 0;
    house.candles.forEach((c, i) => { const on = c.lit && G.lights > .04; c.glow = on ? (.86 + .10 * Math.sin(t * 9 + i * 2) * Math.sin(t * 3.7 + i) + .06 * Math.random()) * gut : 0; c.flame.setEnabled(on); c.flame.scaling.set(.9 + c.glow * .1, (.55 + c.glow * .5) * (.4 + G.lights * .6), 1); c.flame.rotation.z = Math.sin(t * 2.3 + i) * .06; if (c.lit) { n += c.glow; x += c.at.x; z += c.at.z; } });
    const lit = Math.max(1, house.candles.filter(c => c.lit).length); const strength = [0, .56, .80, 1][house.candles.filter(c => c.lit).length] || 0;
    if (!hall) { candle.position.set(x / lit + Math.sin(t * 6.1) * .010, 1.34 + Math.sin(t * 7.7) * .010, clamp(z / lit, -.02, .42) + Math.cos(t * 5.3) * .010); candle.intensity = G.mode === 'home' ? 16 : 11 * strength * (n / lit || 0) * G.lights; moon.position.set(-1.5, 2.15, 3.1); fill.intensity = mix(.20, .06, e) * (.35 + .65 * G.lights); low.range = 2.6; low.intensity = 2.3 * e * (.10 + .90 * G.lights); low.position.set(.05, .52, -1.72); }
    else { let best = null; for (const q of house.sconces) { if (q.lit && q.at.z < eye.z - .5) { q.lit = false; sound.play('snuff', { at: q.at, gain: .8 }); } q.flame.setEnabled(q.lit); q.flame.scaling.y = .9 + .15 * Math.sin(t * 11 + q.at.z); if (q.lit && (!best || q.at.z < best.at.z)) best = q; } const to = best ? best.at : V(HX, 1.9, 14.2); G.hallLamp = G.hallLamp && G.hallPos > 0 ? B.Vector3.Lerp(G.hallLamp, to, 1 - Math.exp(-2.5 * dt)) : to.clone(); candle.position.copyFrom(G.hallLamp); candle.intensity = (best ? 4.6 : 1.1) * (.9 + .1 * Math.sin(t * 9)); moon.position.set(HX, 2.2, 14.4); low.range = 6; low.intensity = 1.0; low.position.set(HX, 1.9, eye.z + .2); fill.intensity = .10; }
    G.flash = Math.max(0, G.flash - dt * 2.6); const fl = G.flash > 0 ? G.flash * (Math.sin(t * 60) > -.3 ? 1 : .25) : 0; moon.intensity = (hall ? 3 : 3.4) + fl * 46; house.night.emissiveColor.set(.018 + fl * .8, .028 + fl * .95, .05 + fl * 1.2); if (dark && fl > .05) fill.intensity += fl * .5;
    if (G.hush) { const k = 1 - .93 * G.hush; candle.intensity *= k; fill.intensity *= k; low.intensity *= k; moon.intensity *= k; }   // the room goes away and there is only the face
    house.outside.emissiveColor.set(.45 + (G.opening || 0) * 1.2, .55 + (G.opening || 0) * 1.3, .70 + (G.opening || 0) * 1.5);
  }

  // mirror in the hall: the only honest way to see who is behind you
  const mm = new B.StandardMaterial('mirror', scene); mm.disableLighting = true; const mt = new B.MirrorTexture('mt', LOW ? 256 : 512, scene, true); mt.mirrorPlane = new B.Plane(0, 0, 1, -(House.HALL.len - 2 - .06 - .032)); mt.level = .85; mt.refreshRate = 0; mm.reflectionTexture = mt; mm.emissiveColor = B.Color3.Black(); house.mirror.material = mm;
  mt.renderList = [...house.hall.getChildMeshes().filter(m => m !== house.mirror), ...['mother', 'father', 'sister'].flatMap(k => people[k].root.getChildMeshes()), ...granny.root.getChildMeshes()];

  // ---------------------------------------------------------------- run
  let slow = 0, scale = 1; function frame(dt, draw = true) { if (!G.paused) update(dt); if (draw) scene.render(); }
  const fit = () => { engine.setHardwareScalingLevel(scale / Math.min(devicePixelRatio || 1, LOW ? 1.5 : 1.75)); engine.resize(); }; addEventListener('resize', fit); fit();
  Object.assign(window, { GAME: { G, input, scene, engine, cam, people, granny, visitor, dog, house, sound, frame, begin, title: title_, wait, strike, S, lens, candle, moon, low, fill, setHall, get view() { return { yaw, pitch, lean, speed }; }, manual: /[?&]manual/.test(location.search) } });
  for (const p of family) p.update(.016, cam.position); await scene.whenReadyAsync();
  $('loading').classList.remove('on'); title_();
  if (!GAME.manual) engine.runRenderLoop(() => {
    const dt = Math.min(.06, engine.getDeltaTime() / 1000); frame(dt);
    if (document.hidden) return; slow = toward(slow, dt > .030 ? 1 : 0, .5, dt); if (slow > .75 && scale < 2.2) { scale *= 1.25; slow = 0; if (scale > 1.5) { shadows.getShadowMap().refreshRate = 3; lens.chromaticAberrationEnabled = false; lens.samples = 1; } fit(); }   // slower machines get softer pictures
  });
})().catch(e => { console.error(e); const l = document.getElementById('loadtext'); if (l) l.textContent = 'The table could not be set. Your browser may not support WebGL 2. (' + e.message + ')'; });
