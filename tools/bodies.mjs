// Clothes, limbs and the things that are not quite people. Seated figures: origin on the floor under the hips.
import { smin, smax, sphere, ell, cap, box, noise, fbm, clamp, mix, sst, abs, min, max, sqrt, sin, cos, PI, hypot, exp, atan2 } from './sdf.mjs';
const shade = (c, ao, lo = .22) => c.map(q => q * mix(lo, 1, ao));
const folds = (x, y, z, f = 26, a = .004) => a * (sin(y * f * 2 + 3 * noise(x * 7, y * 5, z * 7)) * .5 + fbm(x * 11, y * 7, z * 11, 3) * 1.5);

// ---- torsos -------------------------------------------------------------
export const TORSO = {
  mother: { neck: 1.105, f(x, y, z) {
      const a = abs(x);
      let d = ell(x, y - .86, z, .140, .19, .098);
      d = smin(d, ell(x, y - .60, z + .01, .150, .12, .125), .07);
      d = smin(d, ell(a - .062, y - .885, z - .082, .056, .052, .050), .035);
      d = smin(d, cap(a, y, z, .055, 1.025, -.012, .150, .985, -.012, .040, .046), .05);
      d = smin(d, ell(a - .172, y - .955, z + .010, .058, .062, .060), .03);                 // puffed sleeves
      d += folds(x, y, z, 30, .0028) * sst(1.03, .9, y);
      const col = max(abs(y - 1.022 + z * .30 - a * .22) - .017, hypot(x * .82, z + .010) - .098, .058 - hypot(x, z + .012));
      return smin(d, col - .004, .004) * .8;
    }, c(x, y, z, n, ao) {
      const col = max(abs(y - 1.022 + z * .30 - abs(x) * .22) - .017, .058 - hypot(x, z + .012)) < .004;
      const dot = cos(x * 105 + sin(floorish(y * 16)) * 2) * cos(y * 105) > .80;             // polka dots
      const c = col ? [.80, .74, .62] : dot ? [.62, .56, .46] : [.27, .030, .045];
      return shade(c.map(q => q * (1 + .25 * noise(x * 60, y * 60, z * 60))), ao);
    } },
  father: { neck: 1.18, f(x, y, z) {
      const a = abs(x);
      let d = ell(x, y - .88, z, .170, .22, .112);
      d = smin(d, ell(x, y - .60, z, .158, .13, .125), .08);
      d = smin(d, cap(a, y, z, .06, 1.080, -.015, .190, 1.045, -.015, .044, .054), .05);
      d += folds(x, y, z, 24, .0030);
      const v = a - .012 - sst(.74, 1.09, y) * .062;                                      // the opening of the jacket
      const inner = ell(x, y - .90, z, .150, .20, .101);
      d = smax(d, -max(v, -z, .76 - y), .008);
      d = min(d, inner);
      d = smin(d, max(abs(v - .017) - .017 - .010 * sst(1.0, .9, y), abs(hypot(x * .75, z) - .112 - .008) - .004, .80 - y, y - 1.09, -z), .004);
      d = min(d, max(cap(x, y, z, 0, 1.085, .070, 0, .76, .112, .014, .030), abs(z - .073 - (1.085 - y) * .115) - .009));     // tie
      const col = max(abs(y - 1.098 + z * .35 - a * .12) - .021, hypot(x, z + .012) - .073, .060 - hypot(x, z + .012));
      return smin(d, col - .003, .003) * .78;
    }, c(x, y, z, n, ao) {
      const a = abs(x), v = a - .012 - sst(.74, 1.09, y) * .062;
      const tie = z > 0 && y < 1.09 && a < .031 && abs(z - .073 - (1.085 - y) * .115) < .013 && a < mix(.016, .031, (1.085 - y) / .33);
      const shirt = (z > 0 && v < -.001 && y < 1.1) || (y > 1.078 && hypot(x, z + .012) < .08);
      const c = tie ? (sin((x + y) * 330) > .3 ? [.30, .05, .05] : [.17, .03, .03]) : shirt ? [.60, .56, .48] : [.095, .080, .072].map(q => q * (1 + .5 * (sin(x * 420) > .86)));
      return shade(c.map(q => q * (1 + .2 * noise(x * 80, y * 80, z * 80))), ao);
    } },
  gran: { neck: 1.00, f(x, y, z) {
      const a = abs(x);
      let d = ell(x, y - .79, z + .010, .130, .19, .105);
      d = smin(d, ell(x, y - .58, z, .165, .13, .14), .08);
      d = smin(d, cap(a, y, z, .04, .950, -.020, .135, .890, .0, .046, .052), .06);
      const sh = smin(ell(x, y - .85, z + .008, .185, .165, .142), cap(a, y, z, .05, .965, -.02, .15, .88, 0, .052), .05) + folds(x, y, z, 34, .007) + .003 * sin((y + a * .6) * 150);
      const shawl = max(sh, .70 + .10 * sin(x * 9 + 1) * .4 - y - z * .25);                 // knitted shawl
      return smin(d + folds(x, y, z), smax(shawl, -ell(a, y - .96, z - .14, .035, .13, .09), .015), .006) * .72;
    }, c(x, y, z, n, ao) {
      const knit = .8 + .2 * sin(x * 260) * sin(y * 260);
      return shade((y > .72 ? [.25, .20, .24] : [.10, .09, .11]).map(q => q * knit * (1 + .4 * noise(x * 22, y * 22, z * 22))), ao);
    } },
  sister: { neck: 1.045, f(x, y, z) {
      const a = abs(x);
      let d = ell(x, y - .81, z, .118, .18, .088);
      d = smin(d, ell(x, y - .58, z, .150, .12, .125), .07);
      d = smin(d, cap(a, y, z, .04, .975, -.012, .118, .938, -.012, .038, .042), .045);
      d = smin(d, ell(a - .140, y - .915, z + .010, .058, .058, .058), .03);
      d += folds(x, y, z, 34, .0028) + .0016 * sin(x * 300) * sst(.03, .08, z) * sst(.7, .75, y);     // pintucks
      const w = hypot(x, z + .012), col = max(abs(y - .965 + z * .22 - w * .10) - .008, w - .102 - .006 * cos(atan2(x, z) * 14), .046 - w);
      d = smin(d, col - .003, .004);
      const bow = min(ell(a - .030, y - .945 + a * .25, z - .098, .027, .015, .011), sphere(x, y - .943, z - .102, .010));
      return min(d, bow) * .78;
    }, c(x, y, z, n, ao) {
      const a = abs(x), w = hypot(x, z + .012);
      const bow = z > .082 && abs(y - .945) < .022 && a < .060, col = abs(y - .965 + z * .22 - w * .10) < .013 && w < .115;
      const c = bow ? [.38, .035, .05] : col ? [.82, .78, .70] : [.66, .58, .52];
      return shade(c.map(q => q * (1 + .15 * noise(x * 40, y * 40, z * 40))), ao, .2);
    } },
  guest: { neck: 1.42, f(x, y, z) {
      const a = abs(x);
      let d = ell(x, y - 1.05, z, .135, .33, .090);
      d = smin(d, ell(x, y - .60, z, .13, .14, .11), .1);
      d = smin(d, cap(a, y, z, .03, 1.350, -.015, .155, 1.285, -.015, .036, .044), .06);
      d += folds(x, y, z, 18, .0035);
      const col = max(abs(y - 1.375) - .028, hypot(x, z + .012) - .050, .036 - hypot(x, z + .012));
      return min(d, col - .003) * .8;
    }, c(x, y, z, n, ao) { return shade(y > 1.345 && hypot(x, z + .012) < .056 ? [.5, .47, .4] : [.035, .033, .036], ao); } },
};
const floorish = v => Math.floor(v);

// ---- laps and shoes, mostly seen from under the table ---------------------
const seatLegs = o => ({
  f(x, y, z) {
    const a = abs(x), foot = o.lift || 0;
    let d = cap(a, y, z, .085, .52, .02, .092, .515, .40, .078, .058);
    let shin = cap(a, y, z, .092, .50, .41, .098, .10 + foot, .40, o.shin || .046, o.ankle || .032);
    if (o.skirt) {
      const hem = o.skirt, s = cap(a, y, z, .07, .52, .02, .085, .52, .42, .092, .082);
      let sk = smin(s, box(x, y - .47, z - .24, .16, .085, .22, .06), .06);
      sk = smin(sk, max(box(x, y - (hem + .56) / 2, z - .42, .17, (.56 - hem) / 2, .055, .04), 0 * x), .06);
      d = sk + folds(x, y, z, 9, .008) + .010 * sin(x * 62) * sst(.52, .34, y);
    } else { d += folds(x, y, z, 22, .004); shin += folds(x, y, z, 30, .004); }
    d = smin(d, shin, o.skirt ? .004 : .04);
    const sx = a - .100, sy = y - foot;
    let shoe = smin(ell(sx, sy - .038, z - .47, .038, .034, .100), ell(sx, sy - .055, z - .40, .034, .052, .046), .02);
    shoe = smax(shoe, -(sy - .004), .004);
    if (o.heel) shoe = smin(shoe, cap(sx, sy, z, 0, .05, .385, 0, .008, .380, .014, .008), .008);
    if (o.bare) {
      shoe = smin(ell(sx, sy - .030, z - .46, .034, .026, .085), ell(sx, sy - .050, z - .395, .029, .045, .038), .025);
      for (let i = 0; i < 5; i++) shoe = smin(shoe, cap(sx, sy, z, -.024 + i * .0125, .016, .52 - abs(i - 1) * .006, -.027 + i * .0140, .010, .555 - i * .009, .0095 - i * .0008), .006);
    }
    return smin(d, shoe, o.bare ? .012 : .003) * .75;
  },
  c(x, y, z, n, ao) {
    const foot = o.lift || 0, a = abs(x), sy = y - foot;
    const shoe = sy < .092 && z > .33 && !(o.bare) && !(sy > .07 && z < .43 && z > .375 && 0);
    const cloth = o.skirt ? y > o.skirt - .01 && !(hypot(a - .097, z - .405) < (o.shin || .046) + .003 && y < o.skirt + .015) : y > .085 + foot;
    const c = shoe ? o.shoe : cloth ? o.cloth : o.leg;
    return shade(c.map(q => q * (1 + .28 * noise(x * 40, y * 40, z * 40))), ao);
  },
});
export const LEGS = {
  mother: seatLegs({ skirt: .30, cloth: [.27, .030, .045], leg: [.62, .46, .36], shoe: [.34, .02, .025], heel: 1, shin: .040, ankle: .026 }),
  father: seatLegs({ cloth: [.085, .075, .07], leg: [.1, .1, .1], shoe: [.045, .03, .022] }),
  sister: seatLegs({ skirt: .36, cloth: [.60, .54, .48], leg: [.74, .70, .64], shoe: [.03, .025, .025], shin: .036, ankle: .025, lift: .10 }),
  gran: seatLegs({ skirt: .20, cloth: [.10, .09, .11], leg: [.56, .47, .38], shoe: [0, 0, 0], bare: 1, shin: .032, ankle: .023 }),
  guest: seatLegs({ cloth: [.035, .033, .036], leg: [.1, .1, .1], shoe: [.02, .02, .02] }),
  player: seatLegs({ cloth: [.13, .15, .19], leg: [.1, .1, .1], shoe: [.16, .095, .055] }),
};

// ---- arms: rigid pieces, posed by the game -------------------------------
// Upper arm hangs from the origin along -y to (0,-.27,0). Forearm runs along +z to the wrist at z=.25.
const fingers = {
  //         base x, y, z      three joints each as (angle down, length)
  grip: [[-.030, .004, .094, 48, .036, 118, .026, 172, .018], [-.010, .007, .099, 58, .040, 132, .028, 188, .019], [.011, .006, .096, 62, .037, 138, .026, 194, .018], [.030, .000, .088, 64, .030, 138, .021, 192, .015]],
  reach: [[-.032, .004, .094, 4, .052, 34, .038, 62, .028], [-.011, .007, .099, 0, .058, 30, .043, 58, .031], [.011, .006, .096, 4, .055, 34, .040, 62, .029], [.031, .000, .088, 12, .044, 40, .031, 66, .024]],
  flat: [[-.031, .004, .094, 8, .038, 18, .027, 26, .019], [-.0105, .006, .099, 7, .042, 17, .030, 25, .020], [.0105, .005, .096, 8, .039, 18, .028, 26, .019], [.031, .000, .088, 12, .031, 20, .022, 26, .016]],
};
export function handField(pose, thin = 1) {
  const D = PI / 180, segs = [];
  fingers[pose].forEach(([x, y, z, ...j], i) => {
    const splay = pose === 'grip' ? (i - 1.5) * .02 : (i - 1.5) * (pose === 'reach' ? .19 : .07);
    let r = (.0098 - (i === 3 ? .0014 : 0)) * thin;
    for (let k = 0; k < 3; k++) {
      const a = j[k * 2] * D, l = j[k * 2 + 1];
      const e = [x + sin(splay) * cos(a) * l, y - sin(a) * l, z + cos(splay) * cos(a) * l];
      segs.push([x, y, z, ...e, r, r * .88, k, i]); [x, y, z] = e; r *= .88;
    }
  });
  const T = { grip: [[-.026, -.006, .036], [-.052, -.022, .062], [-.036, -.042, .092], [-.014, -.050, .104]], reach: [[-.026, -.006, .036], [-.062, -.016, .064], [-.090, -.026, .100], [-.100, -.040, .130]], flat: [[-.026, -.006, .036], [-.054, -.012, .060], [-.066, -.016, .092], [-.066, -.020, .116]] }[pose];
  for (let k = 0; k < 3; k++) segs.push([...T[k], ...T[k + 1], (.0145 - k * .002) * thin, (.0125 - k * .002) * thin, k, 4]);
  const f = (x, y, z) => {
    let d = smin(ell(x, y, z - .055, .040, .0165 * thin, .048), cap(x, y, z, 0, 0, -.03, 0, 0, .03, .0215 * thin, .024 * thin), .025);
    d = smin(d, ell(x + .022, y + .009, z - .045, .019, .015, .030), .015);
    for (const s of segs) {
      d = smin(d, cap(x, y, z, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7]), s[8] ? .004 : .009);
      if (s[8]) d = smin(d, sphere(x - s[0], y - s[1], z - s[2], s[6] * 1.13), .004);     // knuckles
    }
    for (let i = 0; i < 4; i++) { const q = fingers[pose][i]; d = smin(d, cap(x, y, z, x * 0 + q[0] * .5, .012, .035, q[0], q[1] + .008, q[2] - .006, .0022, .0045), .008); }
    return d + .0004 * fbm(x * 150, y * 150, z * 150, 2);
  };
  f.tips = segs.filter(s => s[8] === 2).map(s => [s[3], s[4], s[5], s[7]]);
  return f;
}
export const ARMS = {
  mother: { bare: 1, skin: [.95, .84, .74], cloth: [.27, .030, .045], nail: [.50, .035, .045], cuff: 0 },
  father: { skin: [.88, .75, .62], cloth: [.095, .080, .072], nail: [.45, .34, .25], cuff: [.60, .56, .48] },
  gran: { skin: [.86, .78, .64], cloth: [.25, .20, .24], nail: [.42, .35, .22], thin: .84 },
  sister: { bare: 1, skin: [.97, .93, .88], cloth: [.66, .58, .52], nail: [.75, .5, .45], thin: .86 },
  guest: { skin: [.92, .86, .76], cloth: [.035, .033, .036], nail: [.6, .5, .4], thin: .8 },
  player: { skin: [.74, .53, .42], cloth: [.13, .15, .19], nail: [.72, .52, .44], cuff: [.62, .60, .56] },
  dog: { bare: 1, skin: [.82, .72, .65], cloth: [.3, .3, .3], nail: [.22, .13, .09], thin: .9 },
};
export const upperArm = A => ({
  f: (x, y, z) => (cap(x, y, z, 0, .0, 0, 0, -.27, 0, A.bare ? .034 : .047, A.bare ? .029 : .041) + (A.bare ? 0 : folds(x, y, z, 30, .004))) * .85,
  c: (x, y, z, n, ao) => shade(A.bare ? A.skin : A.cloth.map(q => q * (1 + .3 * noise(x * 50, y * 50, z * 50))), ao),
});
export function foreArm(A, pose) {
  const hand = handField(pose, A.thin || 1);
  const sleeve = (x, y, z) => cap(x, y, z, 0, 0, 0, 0, 0, .205, .041, .033) + folds(x, z, y, 34, .0035);
  const f = (x, y, z) => {
    let d = hand(x, y, z - .25);
    d = smin(d, cap(x, y, z, 0, 0, 0, 0, 0, .245, .031 * (A.thin || 1), .0215 * (A.thin || 1)), .02);
    if (!A.bare) d = min(d, smax(sleeve(x, y, z), z - .212, .004));
    if (A.cuff) d = min(d, max(cap(x, y, z, 0, 0, .2, 0, 0, .24, .0300), z - .228));
    return d * .88;
  };
  return { f, c(x, y, z, n, ao) {
    const s = !A.bare && sleeve(x, y, z) < .003 && z < .214, cf = A.cuff && z < .230 && z > .2 && !s;
    let c = s ? A.cloth.map(q => q * (1 + .3 * noise(x * 50, y * 50, z * 50))) : cf ? A.cuff : A.skin.map((q, i) => q * (1 + .14 * fbm(x * 60, y * 60, z * 60, 3)));
    if (!s && !cf) for (const [tx, ty, tz, r] of hand.tips) {
      const l = hypot(x - tx, y - ty, z - .25 - tz);
      if (l < r * 1.25 && n[1] > -.2) c = A.nail; else if (l < r * 2.6) c = c.map((q, i) => mix(q, q * [.95, .7, .65][i], .7));
    }
    return shade(c, ao, .16);
  } };
}

// ---- standing gown for when Grandmother gets up ---------------------------
export const GOWN = {
  f(x, y, z) {
    const a = abs(x);
    let d = cap(x, y, z, 0, 1.42, -.01, 0, 1.02, -.02, .105, .115);
    const r = mix(.125, .27, sst(1.05, .05, y)) + .020 * sin(atan2(x, z) * 9 + 2 * noise(x * 3, y * 1.4, z * 3)) * sst(1.1, .3, y);
    d = smin(d, max(hypot(x, z * 1.12) - r, y - 1.10, .035 + .02 * sin(atan2(x, z) * 5) - y) * .8, .08);
    d = smin(d, cap(a, y, z, .04, 1.545, -.02, .125, 1.485, -.01, .042, .048), .06);
    const sh = ell(x, y - 1.44, z + .006, .178, .175, .138) + folds(x, y, z, 34, .007);
    return smin(d, max(sh, 1.30 + .03 * sin(x * 21) - y - z * .2), .008) * .7;
  },
  c(x, y, z, n, ao) { return shade((y > 1.31 ? [.25, .20, .24] : mixc([.10, .09, .11], [.20, .15, .12], sst(.5, .05, y))).map(q => q * (1 + .4 * noise(x * 18, y * 6, z * 18))), ao); },
};
const mixc = (a, b, t) => a.map((q, i) => mix(q, b[i], t));
export const FOOT = {
  f(x, y, z) {
    let d = smin(ell(x, y - .028, z - .02, .033, .025, .085), ell(x, y - .05, z + .045, .028, .045, .036), .025);
    d = smin(d, cap(x, y, z, 0, .06, -.045, 0, .32, -.05, .024, .034), .03);
    for (let i = 0; i < 5; i++) d = smin(d, cap(x, y, z, -.024 + i * .0125, .015, .080 - abs(i - 1) * .006, -.028 + i * .0145, .009, .122 - i * .010, .0098 - i * .0009), .006);
    for (let i = 0; i < 4; i++) d = smin(d, cap(x, y, z, -.004, .058, -.02, -.02 + i * .013, .028, .07, .002, .004), .008);
    return d * .85;
  },
  c(x, y, z, n, ao) { const nail = z > .108 && n[1] > .35; return shade((nail ? [.40, .32, .18] : [.60, .50, .41]).map(q => q * (1 + .25 * fbm(x * 50, y * 50, z * 50, 3))), ao, .15); },
};

// ---- the dog ----------------------------------------------------------------
// On all fours, facing +z, origin on the floor below its shoulders.
export const DOG = {
  f(x, y, z) {
    const a = abs(x);
    let d = ell(x, y - .285, z + .13, .098, .095, .165);                                   // ribcage
    d = smin(d, ell(x, y - .265, z + .42, .072, .066, .14), .09);
    d = smin(d, ell(x, y - .255, z + .60, .085, .080, .09), .06);
    for (let i = 0; i < 13; i++) d = smin(d, sphere(x, y - .372 + .03 * sst(.2, .5, .03 + i * .052) - .0, z + .0 + i * .052, .0115), .016);   // spine
    const rib = sin((z + y * .35) * 175) * sst(.045, .09, a) * sst(.02, -.02, abs(z + .13) - .14) * sst(.36, .30, y);
    d -= .0042 * rib;
    d = smin(d, cap(a, y, z, .075, .345, .0, .115, .300, .055, .030, .034), .03);
    d = smin(d, cap(a, y, z, .080, .285, -.60, .150, .165, -.44, .050, .030), .03);           // folded back legs
    d = smin(d, cap(a, y, z, .150, .165, -.44, .155, .045, -.70, .031, .022), .012);
    d = smin(d, ell(a - .158, y - .022, z + .63, .027, .020, .070), .02);
    d = smin(d, cap(x, y, z, 0, .335, .02, 0, .345, .15, .044, .036), .04);                   // neck, stretched forward
    const collar = max(abs(hypot(x, y - .343) - .045) - .005, abs(z - .115) - .010);
    d = min(d, collar);
    d = min(d, max(hypot(x, y - .278) - .017, abs(z - .118) - .0025));                         // name tag
    return (d + .0012 * fbm(x * 60, y * 60, z * 60, 3)) * .8;
  },
  c(x, y, z, n, ao) {
    if (max(abs(hypot(x, y - .343) - .045) - .007, abs(z - .115) - .012) < 0) return shade([.16, .03, .03], ao);
    if (max(hypot(x, y - .278) - .0185, abs(z - .118) - .004) < 0) return shade([.75, .6, .3], ao);
    const m = fbm(x * 14, y * 14, z * 14, 4), v = fbm(x * 70, y * 70, z * 70, 2);
    return [.70, .58, .50].map((q, i) => q * (1 + .35 * m * [1, 1.3, 1.4][i] + .1 * v) * mix([.26, .10, .09][i], 1, ao));
  },
};

// ---- what is for dinner -------------------------------------------------------
export const MEAT = {
  f(x, y, z) {
    let d = ell(x, y - .028, z, .078, .034, .056);
    d = smin(d, ell(x + .05, y - .022, z - .018, .04, .026, .036), .03);
    d = smin(d, cap(x, y, z, .06, .03, .0, .118, .040, .012, .009, .0085), .012);                 // bone
    d = smin(d, min(sphere(x - .121, y - .046, z - .010, .012), sphere(x - .121, y - .034, z - .018, .011)), .006);
    return (d + .005 * fbm(x * 38, y * 38, z * 38, 4) + .0014 * sin(x * 420 + 5 * noise(x * 30, y * 30, z * 30))) * .75;
  },
  c(x, y, z, n, ao) {
    if (x > .078) return shade([.72, .64, .50], ao);
    const m = fbm(x * 45, y * 45, z * 45, 4);
    return shade(m > .12 ? [.62, .42, .30] : m < -.16 ? [.10, .035, .028] : [.34, .085, .065], ao, .12);
  },
};
export const GREENS = {
  f(x, y, z) {
    let d = ell(x, y - .012, z, .072, .018, .066);
    for (let i = 0; i < 26; i++) {      // limp stalks. some of them bend like fingers
      const a = i * 2.4, r = .012 + .055 * ((i * .618) % 1), l = .034 + .02 * ((i * .37) % 1), h = .020 + .018 * ((i * .73) % 1);
      const cx = cos(a) * r, cz = sin(a) * r, b = a + 1.2 + i * .3;
      d = smin(d, cap(x, y, z, cx, h, cz, cx + cos(b) * l, h + .004, cz + sin(b) * l, .0062, .0052), .004);
      d = smin(d, cap(x, y, z, cx + cos(b) * l, h + .004, cz + sin(b) * l, cx + cos(b + .7) * (l + .022), h - .012, cz + sin(b + .7) * (l + .022), .0052, .0035), .003);
    }
    return (d + .0016 * fbm(x * 90, y * 90, z * 90, 3)) * .8;
  },
  c(x, y, z, n, ao) { const m = fbm(x * 40, y * 40, z * 40, 3); return shade(m > .1 ? [.17, .20, .055] : m < -.18 ? [.23, .16, .10] : [.075, .115, .035], ao, .12); },
};
