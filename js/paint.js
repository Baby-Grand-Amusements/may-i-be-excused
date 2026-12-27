/* Every surface in the house, painted onto canvases at load. */
(function (root) {
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

  // Blotches at several sizes, laid over whatever is there.
  function grime(g, w, h, color, amount, scales = [4, 9, 24]) {
    for (const s of scales) {
      const [c, q] = canvas(s, Math.max(2, Math.round(s * h / w))), d = q.createImageData(c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) { d.data[i] = color[0]; d.data[i + 1] = color[1]; d.data[i + 2] = color[2]; d.data[i + 3] = 255 * Math.max(0, rnd() * 1.6 - .6) * amount; }
      q.putImageData(d, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
    }
  }
  function speckle(g, w, h, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < .5 ? `rgba(0,0,0,${rnd() * a})` : `rgba(255,240,210,${rnd() * a * .6})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5); } }

  const P = {
    wallpaper() {
      const [c, g] = canvas(1024, 1024); g.fillStyle = '#4e6a52'; g.fillRect(0, 0, 1024, 1024);
      const motif = (x, y, s) => {
        g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#2f4937'; g.strokeStyle = '#7f9a72'; g.lineWidth = 1.6;
        for (const f of [1, -1]) {
          g.save(); g.scale(f, 1);
          g.beginPath(); g.moveTo(0, -118); g.bezierCurveTo(52, -84, 66, -34, 20, 6); g.bezierCurveTo(70, -6, 98, 34, 62, 72); g.bezierCurveTo(56, 40, 34, 34, 14, 54); g.bezierCurveTo(30, 82, 14, 108, 0, 122); g.closePath(); g.fill(); g.stroke();
          g.beginPath(); g.ellipse(20, -44, 9, 15, .4, 0, 7); g.fillStyle = '#6d8a66'; g.fill(); g.fillStyle = '#1c2c21'; g.beginPath(); g.arc(21, -42, 4.2, 0, 7); g.fill();   // the pattern looks back
          g.fillStyle = '#2f4937'; g.beginPath(); g.moveTo(30, 96); g.quadraticCurveTo(74, 98, 84, 132); g.quadraticCurveTo(44, 130, 30, 96); g.fill(); g.stroke();
          g.restore();
        }
        g.beginPath(); g.ellipse(0, 20, 9, 17, 0, 0, 7); g.fillStyle = '#7f9a72'; g.fill(); g.restore();
      };
      for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) motif(i * 256 + (j & 1 ? 128 : 0) + 64, j * 256 + 128, .92);
      grime(g, 1024, 1024, [26, 18, 8], .55, [3, 7, 17, 60]); grime(g, 1024, 1024, [90, 78, 40], .22, [5, 13]);
      for (let i = 0; i < 26; i++) { const x = rnd() * 1024, l = 200 + rnd() * 700, w = 3 + rnd() * 16, q = g.createLinearGradient(0, 0, 0, l); q.addColorStop(0, 'rgba(22,12,4,.5)'); q.addColorStop(1, 'rgba(22,12,4,0)'); g.fillStyle = q; g.fillRect(x, 0, w, l); }
      speckle(g, 1024, 1024, 5000, .22); return c;
    },
    planks(base = [74, 44, 26], n = 6, dark = .7) {
      const [c, g] = canvas(1024, 1024), w = 1024 / n;
      for (let i = 0; i < n; i++) {
        const k = .72 + rnd() * .5; g.fillStyle = `rgb(${base.map(v => v * k | 0)})`; g.fillRect(i * w, 0, w, 1024);
        for (let j = 0; j < 70; j++) { const x = i * w + rnd() * w, a = rnd() * 6; g.strokeStyle = `rgba(${rnd() < .7 ? '18,8,3' : '160,110,70'},${.06 + rnd() * .2})`; g.lineWidth = .5 + rnd() * 2; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 1024; y += 64) g.lineTo(Math.min((i + 1) * w - 1, Math.max(i * w + 1, x + Math.sin(y / 150 + a) * 5)), y); g.stroke(); }
        const cut = rnd() * 1024; g.fillStyle = 'rgba(5,2,0,.85)'; g.fillRect(i * w, 0, 3.5, 1024); g.fillRect(i * w, cut, w, 3.5);
      }
      grime(g, 1024, 1024, [8, 4, 2], dark, [4, 11, 30]); speckle(g, 1024, 1024, 4000, .25); return c;
    },
    linen(stains = true) {
      const [c, g] = canvas(1024, 1024); g.fillStyle = '#cfc4ab'; g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 1024; i += 3) { g.fillStyle = `rgba(90,74,48,${.05 + rnd() * .09})`; g.fillRect(i, 0, 1, 1024); g.fillRect(0, i, 1024, 1); }
      grime(g, 1024, 1024, [112, 84, 44], .36, [4, 10, 28]);
      if (stains) for (let i = 0; i < 20; i++) {
        const x = rnd() * 1024, y = rnd() * 1024, r = 10 + rnd() * 52, col = rnd() < .55 ? '86,14,16' : '74,46,18';
        const q = g.createRadialGradient(x, y, r * .3, x, y, r); q.addColorStop(0, `rgba(${col},.30)`); q.addColorStop(.86, `rgba(${col},.46)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      speckle(g, 1024, 1024, 3000, .12); return c;
    },
    carpet() {
      const [c, g] = canvas(512, 1024); g.fillStyle = '#4a1518'; g.fillRect(0, 0, 512, 1024); g.fillStyle = '#8a6a34'; g.fillRect(34, 0, 9, 1024); g.fillRect(469, 0, 9, 1024); g.fillStyle = '#1c1418'; g.fillRect(50, 0, 26, 1024); g.fillRect(436, 0, 26, 1024);
      for (let y = 64; y < 1024; y += 128) { g.save(); g.translate(256, y); g.rotate(Math.PI / 4); g.fillStyle = '#1c1418'; g.fillRect(-58, -58, 116, 116); g.fillStyle = '#8a6a34'; g.fillRect(-40, -40, 80, 80); g.fillStyle = '#4a1518'; g.fillRect(-30, -30, 60, 60); g.restore(); }
      grime(g, 512, 1024, [10, 5, 4], .6, [4, 12, 40]); speckle(g, 512, 1024, 9000, .3); return c;
    },
    eye(iris, vein = .5) {
      const [c, g] = canvas(256, 256), R = 128; g.fillStyle = '#d9cdb4'; g.fillRect(0, 0, 256, 256);
      const ed = g.createRadialGradient(R, R, 40, R, R, 128); ed.addColorStop(0, 'rgba(120,40,30,0)'); ed.addColorStop(1, `rgba(120,34,26,${vein})`); g.fillStyle = ed; g.fillRect(0, 0, 256, 256);
      g.lineCap = 'round'; for (let i = 0; i < 34 * vein * 2; i++) { const a = rnd() * 7; let r = 126, b = a; g.strokeStyle = `rgba(140,24,20,${.2 + rnd() * .4})`; g.lineWidth = .5 + rnd() * 1.1; g.beginPath(); g.moveTo(R + Math.cos(a) * r, R + Math.sin(a) * r); while (r > 58 + rnd() * 34) { r -= 7; b += (rnd() - .5) * .16; g.lineTo(R + Math.cos(b) * r, R + Math.sin(b) * r); } g.stroke(); }
      const q = g.createRadialGradient(R, R, 10, R, R, 46); q.addColorStop(0, iris[0]); q.addColorStop(.7, iris[1]); q.addColorStop(.93, '#0d0a08'); q.addColorStop(1, 'rgba(13,10,8,0)'); g.fillStyle = q; g.beginPath(); g.arc(R, R, 46, 0, 7); g.fill();
      for (let i = 0; i < 70; i++) { const a = rnd() * 7; g.strokeStyle = `rgba(${rnd() < .5 ? '255,240,200' : '0,0,0'},${rnd() * .26})`; g.lineWidth = 1; g.beginPath(); g.moveTo(R + Math.cos(a) * 17, R + Math.sin(a) * 17); g.lineTo(R + Math.cos(a) * 41, R + Math.sin(a) * 41); g.stroke(); }
      g.fillStyle = '#020101'; g.beginPath(); g.arc(R, R, 16, 0, 7); g.fill(); return c;
    },
    card(name) {
      const [c, g] = canvas(512, 256); g.fillStyle = '#e9dfc8'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#8a6d3b'; g.lineWidth = 5; g.strokeRect(17, 17, 478, 222); g.lineWidth = 1.5; g.strokeRect(27, 27, 458, 202);
      grime(g, 512, 256, [120, 90, 50], .25, [5, 14]); g.fillStyle = '#2a1712'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let s = 124; do { g.font = `${s}px "Pinyon Script", cursive`; s -= 6; } while (g.measureText(name).width > 410 && s > 30); g.fillText(name, 256, 134); return c;
    },
    underside(name) {
      const c = P.planks([86, 58, 36], 5, .5), g = c.getContext('2d');
      const carve = (t, x, y, s, r, cut, fresh) => {
        g.save(); g.translate(x, y); g.rotate(r); g.font = `${s}px "Fell SC", serif`; g.textBaseline = 'middle'; g.lineJoin = 'miter';
        const w = g.measureText(t).width; for (const [o, col] of [[fresh ? 3 : 2, fresh ? 'rgb(238,190,128)' : 'rgba(210,160,110,.65)'], [0, 'rgba(10,4,2,.95)']]) { g.strokeStyle = col; g.lineWidth = 3.2; g.strokeText(t, o, o); g.fillStyle = col; g.fillText(t, o, o); }
        if (cut) for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(12,5,2,.95)'; g.lineWidth = 2 + rnd() * 3; g.beginPath(); g.moveTo(-14 - rnd() * 14, (rnd() - .5) * s * .7); g.lineTo(w + 10 + rnd() * 22, (rnd() - .5) * s * .7); g.stroke(); }
        g.restore();
      };
      carve('MARGARET', 90, 150, 62, -.05, 1); carve('THOMAS', 520, 196, 58, .07);
      carve('DANIEL 1961', 440, 296, 56, -.03, 1); carve('THOMAS', 90, 300, 60, .02);
      carve('RUTH', 720, 566, 76, .10, 1); carve('THOMAS', 340, 590, 50, -.05);
      carve('P. OKAFOR', 60, 690, 56, .04, 1); carve('THOMAS THOMAS', 480, 724, 44, .01);
      carve('DONT ANSWER IT IN THE HALL', 96, 930, 50, -.015);
      if (name) { const t = name.toUpperCase(), s = Math.min(132, 1250 / Math.max(6, t.length)); g.font = `${s}px "Fell SC", serif`; carve(t, 512 - g.measureText(t).width / 2, 446, s, -.02, 0, 1); }
      for (let k = 0; k < 6; k++) for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(10,4,2,.9)'; g.lineWidth = 4; g.beginPath(); const x = 60 + k * 74 + i * 11, y = 812; i === 4 ? (g.moveTo(x - 52, y + 34), g.lineTo(x + 2, y + 4)) : (g.moveTo(x, y), g.lineTo(x + 3, y + 40)); g.stroke(); }
      return c;
    },
    sampler() {     // embroidery, framed on the wall
      const [c, g] = canvas(512, 384); g.fillStyle = '#b9ab88'; g.fillRect(0, 0, 512, 384); for (let i = 0; i < 512; i += 4) { g.fillStyle = 'rgba(70,56,30,.16)'; g.fillRect(i, 0, 1, 384); g.fillRect(0, i, 512, 1); }
      g.fillStyle = '#6d1c1c'; g.font = '46px "Fell SC", serif'; g.textAlign = 'center'; ['Everyone', 'who sits at', 'this table is', 'Family'].forEach((t, i) => g.fillText(t, 256, 104 + i * 62));
      g.strokeStyle = '#6d1c1c'; g.setLineDash([7, 5]); g.lineWidth = 5; g.strokeRect(26, 26, 460, 332); grime(g, 512, 384, [50, 34, 14], .4, [4, 9]); return c;
    },
    flame() {
      const [c, g] = canvas(64, 128), q = g.createRadialGradient(32, 88, 2, 32, 74, 58); q.addColorStop(0, 'rgba(255,250,225,1)'); q.addColorStop(.32, 'rgba(255,196,92,.95)'); q.addColorStop(.62, 'rgba(255,110,28,.45)'); q.addColorStop(1, 'rgba(255,60,0,0)');
      g.fillStyle = q; g.beginPath(); g.moveTo(32, 2); g.bezierCurveTo(40, 40, 58, 66, 52, 94); g.bezierCurveTo(48, 120, 16, 120, 12, 94); g.bezierCurveTo(6, 66, 24, 40, 32, 2); g.fill(); return c;
    },
    soup() {
      const [c, g] = canvas(256, 256); g.fillStyle = '#4a1b10'; g.fillRect(0, 0, 256, 256); grime(g, 256, 256, [120, 58, 22], .6, [6, 14, 40]); grime(g, 256, 256, [26, 6, 4], .6, [5, 12]);
      for (let i = 0; i < 46; i++) { g.strokeStyle = 'rgba(214,142,60,.4)'; g.lineWidth = 1.4; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 2 + rnd() * 9, 0, 7); g.stroke(); }
      g.strokeStyle = 'rgba(16,8,6,.95)'; g.lineWidth = 1.5; for (let i = 0; i < 7; i++) { let x = 70 + rnd() * 100, y = 70 + rnd() * 100, a = rnd() * 7; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 22; j++) { a += (rnd() - .5) * .7; x += Math.cos(a) * 6; y += Math.sin(a) * 6; g.lineTo(x, y); } g.stroke(); }
      return c;
    },
    pores() {       // grey height field, turned into a normal map below
      const [c, g] = canvas(256, 256); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${rnd() < .6 ? '0,0,0' : '255,255,255'},${rnd() * .22})`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, .6 + rnd() * 1.6, 0, 7); g.fill(); } return c;
    },
    weave() {
      const [c, g] = canvas(256, 256); g.fillStyle = '#707070'; g.fillRect(0, 0, 256, 256); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { g.fillStyle = `rgba(255,255,255,${((i + j) % 2 ? .42 : .06) + rnd() * .12})`; g.fillRect(i * 4, j * 4, (i + j) % 2 ? 4 : 3, (i + j) % 2 ? 3 : 4); } return c;
    },
    clock(h) {
      const [c, g] = canvas(256, 256); g.fillStyle = '#d8ccb0'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#1b120c'; g.font = '26px "Fell SC", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => g.fillText(t, 128 + Math.sin(i * Math.PI / 6) * 98, 128 - Math.cos(i * Math.PI / 6) * 98));
      const hand = (a, l, w) => { g.lineWidth = w; g.strokeStyle = '#1b120c'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); }; hand(h * Math.PI / 6, 52, 8); hand(h * Math.PI * 2, 82, 5); return c;
    },
    normal(src, k = 2) {
      const w = src.width, h = src.height, s = src.getContext('2d').getImageData(0, 0, w, h).data, [c, g] = canvas(w, h), o = g.createImageData(w, h);
      const H = (x, y) => { const i = 4 * (((y + h) % h) * w + (x + w) % w); return (s[i] + s[i + 1] + s[i + 2]) / 765; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (H(x - 1, y) - H(x + 1, y)) * k, b = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(a, b, 1), i = 4 * (y * w + x); o.data[i] = 127.5 + 127.5 * a / l; o.data[i + 1] = 127.5 + 127.5 * b / l; o.data[i + 2] = 127.5 + 127.5 / l; o.data[i + 3] = 255; }
      g.putImageData(o, 0, 0); return c;
    },
  };
  /* Canvas -> Babylon texture */
  P.tex = (scene, c, u = 1, v = 1, alpha) => {
    const t = new BABYLON.DynamicTexture('paint', { width: c.width, height: c.height }, scene, true); t.wrapU = t.wrapV = alpha ? 0 : 1; t.getContext().drawImage(c, 0, 0); t.update(true);
    t.painted = c; t.uScale = u; t.vScale = v; t.anisotropicFilteringLevel = 8; if (alpha) t.hasAlpha = true; return t;
  };
  /* Material.clone() would make blank copies of canvas textures, so share them, or repaint them at a new scale. */
  P.copy = (m, name, u, v) => {
    const a = m.albedoTexture, b = m.bumpTexture; m.albedoTexture = m.bumpTexture = null; const k = m.clone(name); m.albedoTexture = a; m.bumpTexture = b;
    const re = t => (t && u ? P.tex(t.getScene(), t.painted, u, v) : t); k.albedoTexture = re(a); k.bumpTexture = re(b); return k;
  };
  P.redraw = (t, c) => { t.getContext().drawImage(c, 0, 0); t.update(true); };
  root.Paint = P;
})(globalThis);
