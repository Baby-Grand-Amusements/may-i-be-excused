/* Everything you hear. Sounds in the room are placed in space and go dull when your head is under the table. */
(function (root) {
  const SFX = ['clink1', 'clink2', 'clink3', 'clink4', 'clink5', 'scrape1', 'scrape2', 'scrape3', 'scrape4', 'scrape5', 'scrape6',
    'chew1', 'chew2', 'chew3', 'bare1', 'bare2', 'bare3', 'shoe1', 'shoe2', 'shoe3', 'creak1', 'creak2', 'creak3', 'creak4',
    'sting1', 'sting2', 'thunder1', 'thunder2', 'gulp', 'spit', 'knock', 'saw.wav', 'strain.wav', 'squeal', 'snap', 'thud', 'clock', 'chime',
    'chair', 'breath', 'dog.wav', 'growl', 'bite', 'scuttle', 'eat', 'snuff', 'match', 'heart', 'swell', 'door', 'rain.wav', 'drone.wav', 'waltz', 'hum'];

  class Sound {
    constructor() {
      const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const limiter = C.createDynamicsCompressor();
      limiter.threshold.value = -10; limiter.ratio.value = 8; limiter.attack.value = .003; limiter.release.value = .2;
      this.master = C.createGain(); this.master.gain.value = .9;
      this.master.connect(limiter); limiter.connect(C.destination);
      this.muffle = C.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 18000; this.muffle.Q.value = .5;
      this.muffle.connect(this.master);
      this.world = C.createGain(); this.world.connect(this.muffle);           // in the room
      this.close = C.createGain(); this.close.connect(this.master);           // at your ear, in your chest
      const verb = C.createConvolver(), n = C.sampleRate * 1.6, ir = C.createBuffer(2, n, C.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * .28; d[i] = l * Math.exp(-i / n * 6.5); } }
      verb.buffer = ir; const wet = C.createGain(); wet.gain.value = .5; this.world.connect(verb); verb.connect(wet); wet.connect(this.muffle);
      this.bufs = {}; this.live = new Set(); this.volume = 1;
    }
    async load(onStep) {
      const files = [...SFX.map(f => [f.replace('.wav', ''), 'audio/sfx/' + (f.includes('.') ? f : f + '.mp3')]), ...Object.keys(LINES).map(k => ['v:' + k, `audio/voice/${k}.mp3`])];
      let done = 0;
      const one = async ([k, url]) => {
        try { this.bufs[k] = await this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); }
        catch (e) { console.warn('sound missing', k, e); }
        onStep(++done / files.length);
      };
      const q = [...files]; await Promise.all(Array.from({ length: 10 }, async () => { while (q.length) await one(q.shift()); }));
    }
    setVolume(v) { this.volume = v; this.master.gain.setTargetAtTime(v * .9, this.ctx.currentTime, .05); }
    under(k) { this.muffle.frequency.setTargetAtTime(18000 * Math.pow(.052, k), this.ctx.currentTime, .06); }
    listen(cam) {
      const L = this.ctx.listener, p = cam.globalPosition, f = cam.getDirection(BABYLON.Axis.Z), u = cam.getDirection(BABYLON.Axis.Y), t = this.ctx.currentTime;
      // Babylon is left-handed and Web Audio is right-handed, so z flips here and in place().
      if (L.positionX) {
        const s = (a, v) => a.setTargetAtTime(v, t, .02);
        s(L.positionX, p.x); s(L.positionY, p.y); s(L.positionZ, -p.z);
        s(L.forwardX, f.x); s(L.forwardY, f.y); s(L.forwardZ, -f.z); s(L.upX, u.x); s(L.upY, u.y); s(L.upZ, -u.z);
      } else { L.setPosition(p.x, p.y, -p.z); L.setOrientation(f.x, f.y, -f.z, u.x, u.y, -u.z); }
    }
    /* o: at (Vector3 or function giving one), gain, rate, loop, close, delay, fade */
    play(name, o = {}) {
      const buf = this.bufs[name];
      const h = { name, stop() {}, gain() {}, rate() {}, move() {}, dur: buf ? buf.duration / (o.rate || 1) : 0, ended: Promise.resolve() };
      if (!buf || this.ctx.state === 'closed') return h;
      const C = this.ctx, src = C.createBufferSource(), g = C.createGain(), t = C.currentTime + (o.delay || 0);
      src.buffer = buf; src.loop = !!o.loop; src.playbackRate.value = o.rate || 1;
      g.gain.setValueAtTime(o.fade ? 0 : o.gain ?? 1, t); if (o.fade) g.gain.linearRampToValueAtTime(o.gain ?? 1, t + o.fade);
      src.connect(g);
      if (o.at) {
        const p = C.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = o.ref || .9; p.rolloffFactor = o.roll ?? 1;
        h.move = v => { p.positionX ? (p.positionX.setTargetAtTime(v.x, C.currentTime, .03), p.positionY.setTargetAtTime(v.y, C.currentTime, .03), p.positionZ.setTargetAtTime(-v.z, C.currentTime, .03)) : p.setPosition(v.x, v.y, -v.z); };
        const v = typeof o.at === 'function' ? o.at() : o.at;
        if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = -v.z; } else p.setPosition(v.x, v.y, -v.z);
        if (typeof o.at === 'function') h.follow = o.at;
        g.connect(p); p.connect(o.close ? this.close : this.world);
      } else g.connect(o.close ? this.close : this.world);
      h.gain = (v, s = .1) => g.gain.setTargetAtTime(v, C.currentTime, s);
      h.rate = (v, s = .1) => src.playbackRate.setTargetAtTime(v, C.currentTime, s);
      h.stop = (s = .05) => { if (h.over) return; h.over = true; try { g.gain.cancelScheduledValues(C.currentTime); g.gain.setTargetAtTime(0, C.currentTime, s / 3 + .001); src.stop(C.currentTime + s + .05); } catch {} };
      h.ended = new Promise(r => src.onended = () => { h.over = true; this.live.delete(h); r(); });
      src.start(t); this.live.add(h);
      return h;
    }
    any(base, n, o) { return this.play(base + (1 + Math.floor(Math.random() * n)), o); }
    tick() { for (const h of this.live) if (h.follow) h.move(h.follow()); }
    silence(s = .3, keep = []) { for (const h of [...this.live]) if (!keep.includes(h)) h.stop(s); }
  }
  root.Sound = Sound;
})(globalThis);
