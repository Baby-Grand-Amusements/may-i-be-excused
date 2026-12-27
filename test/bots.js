'use strict';
// Simulated diners. A bot only knows what a player could have noticed `react` seconds ago.
const { Supper, seeded } = require('../js/supper.js');
const DT = 1 / 60;

function dine({ course, seed, react = 0.45, push = 0.75, sloppy = 0 }) {
  const rng = seeded(seed * 7 + 1);
  const s = new Supper({ course, rng: seeded(seed) });
  const past = [];
  const why = [];
  let aim = 0, easing = false, t = 0;
  for (; t < 400 && !s.over; t += DT) {
    past.push({ beat: s.beat, demand: !!s.demand, call: s.call?.who, gran: !!s.gran, dog: s.dog, dark: s.beat === 'dark' || s.beat === 'gutter' });
    const k = past.length > react / DT ? past[past.length - 1 - Math.floor(react / DT)] : past[0];
    const i = { duck: false, act: false, aimDog: false, gaze: { gran: k.gran ? 60 : 90 }, motion: 3 + 6 * rng() };
    if (k.dark) i.duck = s.lean > 0.5;
    else if (k.beat === 'call') i.gaze[k.call] = 4;
    else if (k.beat === 'hush' || k.beat === 'watch') i.act = k.demand;
    else if (s.progress >= 1) i.duck = false;
    else if (s.def.dog && !s.mouthFull && s.lean < 0.3) i.act = true;
    else {
      i.duck = true;
      if (k.dog > 0.6 && s.mouthFull) { aim += DT; i.aimDog = aim > 0.4; i.act = i.aimDog; }
      else if (k.dog > 0.75) i.duck = false;
      else {
        aim = 0;
        if (s.strain > push) easing = true;
        if (s.strain < 0.15) easing = false;
        i.act = !easing;
      }
    }
    if (sloppy && rng() < sloppy * DT) i.gaze.gran = 5;
    for (const e of s.step(DT, i)) if (e.type === 'strike') { why.push(e.why); if (!s.over) s.resume(); }
  }
  return { over: s.over, t, why, swallowed: s.swallowed };
}

function table(opts, seeds = 200) {
  return [0, 1, 2, 3].map(course => {
    const r = Array.from({ length: seeds }, (_, i) => dine({ course, seed: i + 1, ...opts }));
    const why = {};
    r.forEach(x => x.why.forEach(w => why[w] = (why[w] || 0) + 1));
    return {
      course, won: r.filter(x => x.over === 'cleared').length / seeds,
      secs: Math.round(r.reduce((a, x) => a + x.t, 0) / seeds),
      strikes: +(r.reduce((a, x) => a + x.why.length, 0) / seeds).toFixed(2), why,
    };
  });
}
module.exports = { dine, table };

if (require.main === module) {
  for (const [name, o] of Object.entries({ careful: { react: 0.45 }, average: { react: 0.8, push: 0.85 }, slow: { react: 1.15, push: 0.9 }, asleep: { react: 1.8 } })) {
    console.log(name);
    table(o).forEach(r => console.log('  ', JSON.stringify(r)));
  }
}
