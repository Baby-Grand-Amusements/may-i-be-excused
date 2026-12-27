const test = require('node:test');
const assert = require('node:assert/strict');
const { Supper, Hall, seeded } = require('../js/supper.js');

const DT = 1 / 60;
const idle = { duck: false, act: false, aimDog: false, gaze: {}, motion: 0 };

// Drive a supper for `secs`, with input either fixed or computed from the live state.
function run(s, secs, input = {}) {
  const seen = [];
  for (let t = 0; t < secs; t += DT) {
    const i = typeof input === 'function' ? input(s) : input;
    seen.push(...s.step(DT, { ...idle, ...i }));
  }
  return seen;
}
const kinds = ev => ev.map(e => e.type);
const until = (s, type, input = {}, max = 90) => {
  for (let t = 0; t < max; t += DT) {
    const i = typeof input === 'function' ? input(s) : input;
    const ev = s.step(DT, { ...idle, ...i });
    const hit = ev.find(e => e.type === type);
    if (hit) return hit;
  }
  return null;
};

test('forks go quiet before anyone looks up', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  assert.ok(until(s, 'hush'));
  assert.equal(s.beat, 'hush');
  assert.ok(until(s, 'watch', {}, 3));
});

test('being under the table while they watch costs a candle', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  const hit = until(s, 'strike', { duck: true });
  assert.equal(hit.why, 'under');
  assert.equal(s.candles, 2);
});

test('sitting up during the hush is safe', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  until(s, 'hush', { duck: true });
  const ev = run(s, 2.5);
  assert.ok(kinds(ev).includes('watch'));
  assert.ok(!kinds(ev).includes('strike'));
});

test('working a strap only happens under the table', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  run(s, 1, { act: true });
  assert.equal(s.progress, 0);
  run(s, 2, { duck: true, act: true });
  assert.ok(s.progress > 0);
});

test('forcing the knife too long squeals and makes them listen', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  const ev = run(s, 4, { duck: true, act: true });
  assert.ok(kinds(ev).includes('squeal'));
  assert.ok(['hush', 'watch'].includes(s.beat) || kinds(ev).includes('strike'));
});

test('easing off the knife lets the strain drop', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  run(s, 1.6, { duck: true, act: true });
  const before = s.strain;
  run(s, 0.5, { duck: true });
  assert.ok(before > 0.2);
  assert.ok(s.strain < before);
});

test('course ends only once the strap is cut and you are sitting up again', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  run(s, 0.6, { duck: true });
  s.progress = 0.999;
  assert.ok(until(s, 'cut', { duck: true, act: true }, 2));
  assert.equal(s.over, null);
  assert.ok(until(s, 'cleared', {}, 2));
  assert.equal(s.over, 'cleared');
});

test('first bite is held in the mouth, a second is swallowed', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  assert.ok(until(s, 'bite', { act: true }, 3));
  assert.equal(s.mouthFull, true);
  run(s, 0.1);
  assert.ok(until(s, 'swallow', { act: true }, 3));
  assert.equal(s.swallowed, 1);
  assert.equal(s.mouthFull, true);
});

test('holding the button takes one bite, not a stream of them', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  const ev = run(s, 5, { act: true });
  assert.equal(kinds(ev).filter(k => k === 'bite' || k === 'swallow').length, 1);
});

test('ignoring an order to eat costs a candle', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  assert.ok(until(s, 'demand'));
  const hit = until(s, 'strike', {}, 8);
  assert.equal(hit.why, 'manners');
});

test('eating when told satisfies the order', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  until(s, 'demand');
  const ev = run(s, 3, { act: true });
  assert.ok(kinds(ev).includes('obeyed'));
  assert.ok(!kinds(ev).includes('strike'));
});

test('nobody calls your name during the soup', () => {
  const s = new Supper({ course: 0, rng: seeded(3) });
  const ev = run(s, 90, st => ({ act: !!st.demand }));
  assert.ok(kinds(ev).filter(k => k === 'watch').length >= 3);
  assert.ok(!kinds(ev).includes('call'));
});

test('looking at whoever calls you satisfies them', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  const call = until(s, 'call', st => ({ act: !!st.demand }));
  assert.ok(call.who);
  const ev = run(s, 2, { gaze: { [call.who]: 3 } });
  assert.ok(kinds(ev).includes('answered'));
});

test('looking away from whoever calls you costs a candle', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  const call = until(s, 'call', st => ({ act: !!st.demand }));
  const hit = until(s, 'strike', { gaze: { [call.who]: 50 } }, 8);
  assert.equal(hit.why, 'ignored');
  assert.equal(hit.who, call.who);
});

test('the dog reaches you if you stay under with nothing to give it', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  s.beat = null; s.quiet = 999;
  const hit = until(s, 'strike', { duck: true }, 60);
  assert.equal(hit.why, 'dog');
});

test('the dog never bites while you are sitting up', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  s.quiet = 9999;
  const ev = run(s, 200);
  assert.ok(!kinds(ev).includes('strike'));
  assert.ok(kinds(ev).includes('dogNear'));
});

test('spitting your mouthful to the dog sends it away', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  s.quiet = 999; s.mouthFull = true; s.dog = 0.7;
  const ev = run(s, 1.5, { duck: true, act: true, aimDog: true });
  assert.ok(kinds(ev).includes('fed'));
  assert.equal(s.mouthFull, false);
  assert.ok(s.dog < 0.2);
  assert.equal(s.progress, 0);
});

test('the dog is not fooled by an empty mouth', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  s.quiet = 999; s.dog = 0.7;
  const ev = run(s, 1.5, { duck: true, act: true, aimDog: true });
  assert.ok(kinds(ev).includes('empty'));
  assert.ok(!kinds(ev).includes('fed'));
});

test('staring at Grandmother while she walks costs a candle', () => {
  const s = new Supper({ course: 2, rng: seeded(4) });
  assert.ok(until(s, 'granUp', st => ({ act: !!st.demand, gaze: st.call ? { [st.call.who]: 0 } : {} })));
  const hit = until(s, 'strike', st => ({ gaze: { gran: 5, ...(st.call && { [st.call.who]: 0 }) }, act: !!st.demand }), 12);
  assert.equal(hit.why, 'gran');
});

test('Grandmother sits back down if nobody looks at her', () => {
  const s = new Supper({ course: 2, rng: seeded(4) });
  const obey = st => ({ act: !!st.demand, gaze: { gran: 90, ...(st.call && { [st.call.who]: 0 }) } });
  until(s, 'granUp', obey);
  assert.ok(until(s, 'granDown', obey, 30));
});

test('nobody calls your name while Grandmother is walking', () => {
  let walks = 0, calls = 0;
  for (let seed = 1; seed < 20; seed++) {
    const s = new Supper({ course: 2, rng: seeded(seed) });
    for (let t = 0; t < 120; t += DT) {
      const ev = s.step(DT, { ...idle, act: !!s.demand, gaze: { gran: 90, ...(s.call && { [s.call.who]: 0 }) } });
      walks += ev.some(e => e.type === 'granUp'); calls += ev.some(e => e.type === 'call');
      if (s.gran) assert.ok(!ev.some(e => e.type === 'call'));
    }
  }
  assert.ok(walks > 20 && calls > 20);
});

test('moving in the dark costs a candle', () => {
  const s = new Supper({ course: 3, rng: seeded(5) });
  s.gran = null; s.granIn = 999;
  until(s, 'dark', st => ({ act: !!st.demand, gaze: st.call ? { [st.call.who]: 0 } : {} }));
  const hit = until(s, 'strike', { motion: 60 }, 8);
  assert.equal(hit.why, 'dark');
});

test('holding still lets the dark pass', () => {
  const s = new Supper({ course: 3, rng: seeded(5) });
  s.granIn = 999;
  until(s, 'dark', st => ({ act: !!st.demand, gaze: st.call ? { [st.call.who]: 0 } : {} }));
  const ev = run(s, 12);
  assert.ok(kinds(ev).includes('light'));
  assert.ok(!kinds(ev).some(k => k === 'strike'));
});

test('sitting up in the middle of the dark counts as moving', () => {
  const s = new Supper({ course: 3, rng: seeded(5) });
  s.granIn = 999;
  until(s, 'gutter', st => ({ duck: !st.demand && !st.call && !st.beat, act: !!st.demand, gaze: st.call ? { [st.call.who]: 0 } : {} }));
  until(s, 'dark', { duck: true });
  run(s, 1, { duck: true });
  const hit = until(s, 'strike', {}, 2);
  assert.equal(hit?.why, 'dark');
});

test('time stops during a scare until resume, and strap progress survives', () => {
  const s = new Supper({ course: 0, rng: seeded(1) });
  until(s, 'strike', st => ({ duck: true, act: st.strain < 0.6 }));
  const kept = s.progress;
  assert.ok(kept > 0);
  assert.deepEqual(run(s, 5, { duck: true, act: true }), []);
  s.resume();
  assert.equal(s.progress, kept);
  assert.equal(s.lean, 0);
  assert.equal(s.beat, null);
});

test('losing the third candle ends the night', () => {
  const s = new Supper({ course: 0, candles: 1, rng: seeded(1) });
  until(s, 'strike', { duck: true });
  assert.equal(s.candles, 0);
  assert.equal(s.over, 'lost');
});

/* ---------- the hallway ---------- */

function walk(h, secs, input) {
  const seen = [];
  for (let t = 0; t < secs && !h.over; t += DT) seen.push(...h.step(DT, typeof input === 'function' ? input(h) : input));
  return seen;
}

test('answering to the name in the hallway puts you back in the chair', () => {
  const h = new Hall({ rng: seeded(2) });
  walk(h, 60, { walk: true, yaw: 0 });
  assert.equal(h.over, 'turned');
});

test('pulling against the voices gets you to the door', () => {
  const h = new Hall({ rng: seeded(2) });
  walk(h, 90, st => ({ walk: true, yaw: Math.max(-120, Math.min(120, -st.drift)) }));
  assert.equal(h.over, 'door');
});

test('you cannot walk while your head is turned', () => {
  const h = new Hall({ rng: seeded(2) });
  walk(h, 1, { walk: true, yaw: 70 });
  assert.equal(h.pos, 0);
});

test('the last voice is the one that knows your real name', () => {
  const h = new Hall({ rng: seeded(2) });
  const ev = walk(h, 90, st => ({ walk: true, yaw: Math.max(-120, Math.min(120, -st.drift)) }));
  const calls = ev.filter(e => e.type === 'voice');
  assert.ok(calls.length >= 4);
  assert.equal(calls.at(-1).who, 'sister');
});

test('one quick click takes a whole bite, because the hint says click', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  s.quiet = 99;
  const at = act => s.step(1 / 60, { duck: false, act, aimDog: false, gaze: {}, motion: 0 }).map(e => e.type);
  let seen = [];
  for (let i = 0; i < 5; i++) seen = seen.concat(at(true));      // about 80 ms, an ordinary click
  for (let i = 0; i < 90; i++) seen = seen.concat(at(false));
  assert.deepEqual(seen, ['bite']);
  assert.equal(s.mouthFull, true);
});

test('leaning under the table abandons a bite that has not reached your mouth', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  s.quiet = 99;
  const at = (act, duck) => s.step(1 / 60, { duck, act, aimDog: false, gaze: {}, motion: 0 }).map(e => e.type);
  for (let i = 0; i < 5; i++) at(true, false);
  let seen = [];
  for (let i = 0; i < 60; i++) seen = seen.concat(at(false, true));
  for (let i = 0; i < 90; i++) seen = seen.concat(at(false, false));
  assert.deepEqual(seen, []);
});

test('sitting up with the knife hand still pressed does not take a bite', () => {
  const s = new Supper({ course: 1, rng: seeded(3) });
  s.quiet = 99;
  run(s, 1, { duck: true, act: true });
  assert.deepEqual(kinds(run(s, 2, { duck: false, act: true })), []);
  assert.equal(s.mouthFull, false);
});
