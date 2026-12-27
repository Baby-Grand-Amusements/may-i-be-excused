// The family's faces. Local frame: +z is forward, origin is midway between the eyes' depth and ears.
import { smin, smax, sphere, ell, cap, box, torus, noise, fbm, clamp, mix, sst, abs, min, max, sqrt, sin, cos, PI, hypot, exp, atan2 } from './sdf.mjs';

const EYE = { x: .0325, y: 0, z: .063 };
const base = {
  long: 1, wide: 1, jaw: 1, chin: 0, cheek: 1, hollow: 0, nose: 1, noseLen: 1, brow: 1,
  lid: .0085, lidW: .0165, slant: 0, droop: 0, ball: .0158, socket: 1, eyes: true,
  mouth: true, mw: .029, my: -.066, curve: .006, lip: 1, gap: .0016, cavity: 1,
  neck: .046, ears: 1, wrinkle: 0, sag: 0, cracks: 0, lump: 0,
};

export const HEADS = {
  mother: { ...base, wide: .97, jaw: .95, cheek: 1.35, nose: .82, lid: .0165, lidW: .0170, slant: .002, mw: .041, curve: .0155, lip: 1.05, gap: .0042, neck: .036, socket: .8,
    paint: { skin: [.95, .84, .74], lips: [.50, .035, .045], cheeks: [.78, .30, .24, .75], brow: [.16, .08, .05, .0035, .021], shadow: [.36, .40, .46, .45] } },
  father: { ...base, long: 1.16, wide: .93, jaw: 1.12, chin: .006, cheek: .9, hollow: 1, nose: 1.22, noseLen: 1.15, brow: 1.7, lid: .0112, mouth: false, neck: .046, ears: 1.0, wrinkle: .5,
    paint: { skin: [.88, .75, .62], lips: null, cheeks: [.6, .32, .25, .25], brow: [.10, .07, .05, .006, .018], shadow: [.30, .24, .22, .7], stubble: .4 } },
  gran: { ...base, long: 1.05, wide: .93, jaw: .9, cheek: 1.1, hollow: 1.5, nose: 1.15, noseLen: 1.25, brow: 1.2, lid: .0185, lidW: .0165, eyes: false, socket: 1.5, mw: .030, curve: -.007, lip: .55, gap: .0022, neck: .035, ears: 1.35, wrinkle: 1.6, sag: 1,
    paint: { skin: [.86, .78, .64], lips: [.42, .24, .20], cheeks: [.6, .36, .3, .2], brow: null, shadow: [.17, .10, .09, .95] } },
  sister: { ...base, long: .90, wide: 1.06, jaw: .92, cheek: 1.15, nose: .6, noseLen: .7, brow: .35, lid: .0225, lidW: .0195, ball: .0185, socket: .5, mw: .0145, my: -.062, curve: .001, lip: 1.0, gap: .0012, neck: .034, ears: .8, cracks: 1,
    paint: { skin: [.97, .93, .88], lips: [.62, .10, .12], cheeks: [.88, .42, .38, .8], brow: [.22, .12, .08, .0022, .026], shadow: [.55, .38, .38, .35] } },
  dog: { ...base, long: 1.05, wide: 1.0, jaw: 1.0, cheek: 1.2, hollow: 1.2, nose: .55, noseLen: .6, brow: 1.3, lid: .0125, lidW: .0140, socket: 1.4, mw: .050, my: -.060, curve: .020, lip: .5, gap: .017, cavity: 1.7, neck: .036, ears: 1, wrinkle: .6, sag: .5,
    paint: { skin: [.82, .72, .65], lips: [.36, .10, .09], cheeks: [.5, .2, .2, .3], brow: null, shadow: [.16, .08, .08, .95], drool: 1 } },
  plain: { ...base, lid: .0004, lidW: .0170, shut: true, curve: .001, mw: .025, lip: .95, gap: .0010, neck: .048,
    paint: { skin: [.93, .80, .69], lips: [.62, .34, .30], cheeks: [.7, .4, .33, .3], brow: [.2, .13, .09, .0035, .019], shadow: [.45, .34, .32, .4] } },
  guest: { ...base, long: 1.32, wide: .86, jaw: .85, cheek: .5, hollow: .6, nose: .35, noseLen: 1.1, brow: .6, eyes: false, blank: true, mouth: false, neck: .034, ears: 0, lump: 1,
    paint: { skin: [.92, .86, .76], lips: null, cheeks: null, brow: null, shadow: [.30, .24, .20, .8] } },
};

// Where the line between the lips runs, and how far forward the face is there.
export const lipY = (P, ax) => P.my + P.curve * clamp(ax / P.mw, 0, 1.25) ** 2 - .0015 * exp(-((ax / .006) ** 2));
const lipZ = (P, ax) => .0885 - .030 * clamp(ax / .05, 0, 1.3) ** 2;

// The inside of the mouth. It follows the smile so it never breaks through the cheeks.
const hollow = (P, x, y, z) => ell(x, y - P.my + .002 - P.curve * .7 * (x / P.mw) ** 2, z - .049, P.mw * .80 + .003, .0135 * P.cavity, .030);

export function headField(P) {
  return (px, py, pz) => {
    const y0 = py / P.long, x = px / P.wide;
    let y = y0;
    const s = x < 0 ? -1 : 1, ax = abs(x), z = pz;
    let d = ell(x, y - .036, z + .010, .074, .082, .093);
    d = smin(d, ell(x, y + .034, z - .016, .056 * P.jaw, .082, .068), .045);
    d = smin(d, cap(ax, y, z, .045 * P.jaw, -.050, .002, .006, -.100 - P.chin, .052, .017), .034);
    d = smin(d, ell(x, y + .101 + P.chin, z - .060, .017, .014, .015), .022);
    d = smin(d, ell(ax - .043, y + .026, z - .052, .020, .013 * P.cheek, .017 * P.cheek), .024);
    if (P.hollow) d = smax(d, -ell(ax - .058, y + .062, z - .050, .020, .026, .018 * P.hollow), .028);
    d = smin(d, cap(ax, y, z, .012, .0215, .076, .047, .0225, .058, .0085 * P.brow, .0065 * P.brow), .018);
    // neck
    d = smin(d, cap(x, y, z, 0, -.06, -.022, 0, -.30, -.045, P.neck, P.neck * 1.12), .034);
    d = smin(d, cap(ax, y, z, .040, -.075, -.03, .010, -.235, .002, .0085), .016);
    // sockets and lids
    const ex = ax - EYE.x, ey = y - EYE.y - ex * P.slant * 20, ez = z - EYE.z;
    d = smax(d, -ell(ex, ey - .001, z - .094, .022, .0175, .018 * P.socket), .017);
    if (P.eyes || P.blank !== true) {
      d = smin(d, sphere(ex, ey, ez, P.ball + .0024), .006);
      d = smin(d, smax(hypot(hypot(ex, ez) - P.ball - .0022, ey - P.lid * .5 - .0045) - .0014, .008 - ez + abs(ex) * .35, .004), .004);   // upper lid crease
    }
    if (!P.blank && !P.shut) {
      const slitH = P.lid * .5 * (1 - (ex / P.lidW) ** 2), open = (abs(ey - .0008 - ex * ex * 2) - slitH) * .85;
      d = smax(d, -max(open, EYE.z + .002 - z), .0016);
      if (P.eyes) d = smax(d, -(hypot(ex, ey, ez) - P.ball - .0002), .0006);
      else d = smax(d, -min(sphere(ex, ey, ez - .001, P.ball + .0004), ell(ex, ey, z - .05, .013, .012, .024)), .0012);
    }
    if (P.blank) {      // two thumbs, pressed in while it was soft
      d = smax(d, -ell(ex + .002, ey, z - .086, .017, .023, .022), .012);
      d = smax(d, -ell(x + .004, y + .072, z - .100, .024, .010, .013), .012);
    }
    // nose
    const nl = P.noseLen, n = P.nose;
    d = smin(d, cap(ax, y, z, 0, .012, .078, 0, -.030 * nl, .098 + .006 * n, .0075 * n, .0095 * n), .012);
    d = smin(d, sphere(ax, y + .034 * nl, z - .0985 - .006 * n, .0108 * n), .006);
    d = smin(d, ell(ax - .0112 * n, y + .0375 * nl, z - .093, .0075 * n, .0072 * n, .0095 * n), .005);
    if (!P.blank) d = smax(d, -ell(ax - .0062 * n, y + .0455 * nl, z - .0975, .0040 * n, .0042, .0062 * n), .002);
    // mouth
    const ly = lipY(P, ax), lz = lipZ(P, ax), t = clamp(ax / P.mw), over = max(0, ax - P.mw);
    if (P.mouth) {
      const r = sqrt(max(0, 1 - t * t)) * P.lip;
      const up = hypot(y - ly - .0040 - P.gap * .5, z - lz + .0010, over) - .0018 - .0046 * r;
      const lo = hypot(y - ly + .0050 + P.gap * .5, z - lz + .0022, over) - .0018 - .0060 * r;
      d = smin(d, min(up, lo), .0075);
      d = smax(d, -cap(ax, y, z, P.mw + .003, lipY(P, P.mw), lipZ(P, P.mw) + .003, P.mw + .009, lipY(P, P.mw) - .006, lipZ(P, P.mw) - .004, .0022), .008);
      d = smax(d, -cap(ax, y, z, 0, -.047, .103, 0, P.my + .009, .099, .0026), .006);
      // the slit, opening into a hollow the teeth sit in
      const g = P.gap * (.55 + .45 * sqrt(max(0, 1 - t * t)));
      const slit = max(abs(y - ly) - g, abs(ax) - P.mw * .985, .050 - z);
      const cave = hollow(P, x, y, z);
      d = smax(d, -min(slit, max(cave, -(z - .02))), .0016);
    } else if (!P.blank) {
      d = smin(d, ell(x, y - P.my, z - .078, .032, .015, .0125), .016);     // smooth, where a mouth ought to be
      d = smax(d, -cap(ax, y, z, 0, P.my, .1005, .024, P.my - .001, .0935, .0016), .010);
    }
    // nasolabial folds
    if (!P.blank) d = smax(d, -cap(ax, y, z, .019, -.036, .096, .037 + P.curve * .5, P.my - .002, .078, .0022 + .0012 * P.wrinkle), .009);
    // ears
    if (P.ears) {
      const E = P.ears * .88, a = .24, qz = (z + .014) * cos(a) + (ax - .076) * sin(a), qx = (ax - .076) * cos(a) - (z + .014) * sin(a), qy = y + .006 * E;
      const rim = ell(qx, qy, qz, .0065, .031 * E, .019 * E);
      d = smin(d, smax(rim, -ell(qx - .006, qy - .003, qz - .002, .006, .021 * E, .0115 * E), .004), .006);
    }
    // age
    if (P.wrinkle) {
      const w = P.wrinkle * .0009, face = sst(.03, .07, z);
      d += w * face * sst(.030, .045, y) * sin(y * 760 + 1.8 * cos(x * 60) + noise(x * 40, y * 40, 3) * 2.2);
      d += w * .9 * sst(.040, .054, ax) * sst(.02, .05, z) * (1 - sst(.018, .035, abs(y + .004))) * sin((y + .004) * 900 / (1 + 0 * x) + ax * 300);
      d += w * .8 * sst(-.09, -.12, y) * sin(y * 420 + noise(x * 30, y * 10, z * 30) * 2.5);
      if (P.mouth) d += w * face * (1 - sst(.012, .020, abs(y - ly))) * (1 - sst(P.mw, P.mw + .01, ax)) * sin(x * 950) * .55;
    }
    if (P.sag) {     // jowls and bags
      d = smin(d, ell(ax - .040, y + .083, z - .040, .014, .020, .016), .02);
      d = smin(d, ell(ex, ey + .017, z - .075, .013, .0055, .006), .008);
    }
    if (P.lump) d += .0020 * fbm(x * 38, y * 30, z * 38, 3);
    d += .00055 * fbm(px * 95 + 7, py * 95, pz * 95, 2);
    if (P.cracks) d += .0011 * crack(x, y, z);
    return d * .82;
  };
}

// A fracture running from the hairline through one eye and down the cheek.
function crack(x, y, z) {
  if (z < .01) return 0;
  const cx = -.034 + .010 * noise(y * 70, 2, 5) + .004 * noise(y * 260, 9, 1) - y * .12;
  const a = exp(-(((x - cx) / .0007) ** 2));
  const by = -.030 + (x + .034) * .7 + .006 * noise(x * 110, 4, 8);
  const b = x < -.034 && x > -.068 ? exp(-(((y - by) / .0007) ** 2)) : 0;
  const cy = .036 - (x + .040) * .9 + .006 * noise(x * 120, 7, 2);
  const c = x > -.040 && x < -.005 ? exp(-(((y - cy) / .0006) ** 2)) : 0;
  return clamp(max(a, b, c));
}

export function headPaint(P) {
  const K = P.paint, L = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  return (px, py, pz, nx, ny, nz, ao) => {
    const x = px / P.wide, y = py / P.long, z = pz, ax = abs(x), ex = ax - EYE.x, ey = y - EYE.y;
    let c = K.skin.slice();
    const m = fbm(px * 45, py * 45, pz * 45, 3), v = fbm(px * 130 + 5, py * 130, pz * 130, 2);
    c = c.map((q, i) => q * (1 + .16 * m + .06 * v + [.02, -.03, -.05][i] * m * 3));
    if (K.cheeks) c = L(c, K.cheeks, K.cheeks[3] * exp(-(((ax - .046) / .019) ** 2) - (((y + .030) / .017) ** 2)) * sst(.02, .05, z));
    c = L(c, [c[0] * .8, c[1] * .55, c[2] * .5], .5 * exp(-(((y + .036 * P.noseLen) / .012) ** 2) - ((ax / .014) ** 2)) * sst(.09, .1, z));
    if (P.eyes || !P.blank) c = L(c, K.shadow, K.shadow[3] * exp(-((ex / .024) ** 2) - (((ey + .003) / .017) ** 2)) * sst(.03, .05, z));
    if (P.shut) c = L(c, [.12, .06, .05], .9 * exp(-(((ey + .0050 - ex * ex * 9) / .0011) ** 2)) * (1 - sst(.013, .017, abs(ex))) * sst(.05, .06, z));
    else if (P.eyes) {   // the wet rim of the lids
      const e = hypot(ex, ey, z - EYE.z) - P.ball - .001;
      c = L(c, [.28, .07, .06], .75 * (1 - sst(0, .0022, abs(e))) * sst(.055, .066, z));
    } else if (!P.blank && hypot(ex, ey, z - EYE.z + .001) < P.ball + .0014) return [.004, .002, .002];
    if (P.blank && ell(ex + .002, ey, z - .086, .017, .023, .022) < .004) c = c.map(q => q * .55);
    if (K.brow) {
      const by = K.brow[4] + .004 - ((ax - .030) ** 2) * 11, t = exp(-(((y - by) / K.brow[3]) ** 2)) * sst(.009, .015, ax) * (1 - sst(.048, .056, ax));
      c = L(c, K.brow, clamp(t * 1.25 * (.75 + .5 * abs(noise(px * 900, py * 300, 1)))) * sst(.03, .05, z));
    }
    if (P.mouth) {
      const ly = lipY(P, ax), t = clamp(ax / P.mw), r = sqrt(max(0, 1 - t * t * .96));
      const dy = y - ly, up = dy > 0 ? dy / (.0092 * P.lip * r + .0012) : -dy / (.0118 * P.lip * r + .0012);
      const smear = P === HEADS.mother ? .16 * noise(x * 90, y * 90, 2) : 0;
      if (ax < P.mw + .002) c = L(c, K.lips, .93 * (1 - sst(.82 + smear, 1.12 + smear, up)) * sst(.05, .062, z));
      const cave = hollow(P, x, y, z);
      const inSlit = abs(dy) < P.gap + .0006 && ax < P.mw && lipZ(P, ax) - z > .0045;
      if (cave < .0022 && z > .0 && lipZ(P, ax) - z > .003 || inSlit) c = [.06, .010, .010];
    }
    if (K.stubble) c = L(c, [.3, .26, .24], K.stubble * sst(-.035, -.06, y) * (1 - sst(-.12, -.14, y)) * sst(-.01, .03, z) * (.7 + .5 * v));
    if (K.drool) c = L(c, [.22, .05, .04], .8 * sst(P.my + .012, P.my - .02, y) * (1 - sst(.03, .05, ax)) * sst(.04, .06, z) * clamp(.6 + 1.2 * noise(px * 160, py * 28, 3)));
    if (P.cracks) c = L(c, [.05, .03, .03], clamp(crack(x, y, z) * 1.2));
    if (P.wrinkle) c = c.map(q => q * mix(1, .84, clamp(fbm(px * 60, py * 60, pz * 60, 3) * 2 * min(1, P.wrinkle))));
    // blood under wax: shadowed skin goes red, not grey
    return [c[0] * mix(.30, 1, ao), c[1] * mix(.12, 1, ao ** 1.25), c[2] * mix(.10, 1, ao ** 1.3)];
  };
}

/* Three ways each face can go wrong. Each returns how far a point moves at full strength. */
export function headMorphs(P) {
  const jaw = (x, y, z) => {
    const ax = abs(x / P.wide), Y = y / P.long;
    if (!P.mouth) {   // nothing there to open, but it tries
      const w = sst(-.045, -.085, Y) * sst(-.20, -.12, Y) * sst(-.03, .03, z);
      const dent = exp(-((ax / .023) ** 2) - (((Y - P.my + .010) / .021) ** 2)) * sst(.05, .075, z);
      return [0, -.030 * w, -.004 * w - .026 * dent];
    }
    const ly = lipY(P, ax), below = Y < ly ? 1 : 0, reach = 1 - sst(P.mw * .85, P.mw * 1.75, ax);
    const near = below ? mix(sst(ly, ly - .022, Y), 1, reach) : 0;
    const w = near * (1 - sst(-.115, -.165, Y) * .95) * sst(-.045, .022, z);
    const a = .50 * w, cy = Y + .022, cz = z + .012;               // hinge just in front of the ear
    const ny = cy * cos(a) - cz * sin(a), nz = cz * cos(a) + cy * sin(a);
    const lift = !below ? .0045 * exp(-(((Y - ly) / .014) ** 2)) * reach * sst(.05, .07, z) : 0;
    return [x * -.07 * w, (ny - cy) * P.long + lift, nz - cz];
  };
  const smile = (x, y, z) => {
    const ax = abs(x / P.wide), Y = y / P.long, s = x < 0 ? -1 : 1, front = sst(.02, .055, z), mw = P.mouth ? P.mw : .024;
    const at = lipY(P, mw), corner = exp(-(((ax - mw) / .017) ** 2) - (((Y - at) / .016) ** 2)) * front;
    const cheek = exp(-(((ax - .043) / .018) ** 2) - (((Y + .034) / .016) ** 2)) * front;
    const lips = P.mouth ? exp(-(((Y - lipY(P, ax)) / .011) ** 2)) * front * (1 - sst(mw, mw * 1.5, ax)) : 0;
    const part = (Y > lipY(P, ax) ? 1 : -1) * lips * .0042;
    return [s * (.013 * corner + .003 * cheek), .015 * corner + .0065 * cheek + part, -.008 * corner + .004 * cheek - .002 * lips];
  };
  const melt = (x, y, z) => {
    const Y = y / P.long, run = clamp(.55 + .75 * fbm(x * 34 + 3, y * 5, z * 22, 3)) ** 1.3;
    const front = sst(-.06, .05, z), side = x < 0 ? 1.25 : .7;     // one side always goes first
    const w = front * sst(.085, .02, Y) * side * run * sst(-.24, -.12, Y);
    const under = exp(-(((abs(x) - .034) / .020) ** 2) - (((Y + .014) / .015) ** 2)) * front;
    const lid = 1 - .72 * exp(-(((abs(x) - .0325) / .021) ** 2) - ((Y / .020) ** 2));
    return [(x < 0 ? -.004 : .002) * w * lid, (-.030 * w - .005 * under * side) * lid, .004 * w * sst(-.05, -.1, Y)];
  };
  return { jaw, smile, melt };
}

/* Hair, cut from the same clay. Returns null for the ones who have none. */
export const HAIR = {
  mother: { color: [.20, .075, .035], f(P) {
    return (px, y, z) => {
      const x = px / P.wide, ax = abs(x);
      let d = ell(x, y - .042, z + .016, .083, .090, .098);
      d = smax(d, -ell(x, y + .012, z - .082, .064, .074, .062), .010);          // face window
      d = smax(d, -(y + .050 + z * .5), .012);
      const roll = (cx, cy, cz, R, r) => hypot(hypot(ax - cx, y - cy) - R, z - cz) - r;
      d = smin(d, roll(.040, .110, .040, .015, .0165), .012);                      // victory rolls
      d = smin(d, roll(.078, -.026, -.004, .012, .0165), .012);
      d = smin(d, roll(.068, -.050, -.040, .013, .0175), .012);
      d = smin(d, cap(x, y, z, -.045, -.055, -.075, .045, -.055, -.075, .024), .02);
      const a = atan2(y - .11, ax - .04);
      return (d + .0016 * sin((y * 1.2 + z * .9 + ax * .5) * 470 + 2 * noise(px * 30, y * 30, z * 30) + a * 2)) * .75;
    };
  } },
  father: { color: [.075, .055, .045], f(P) {
    return (px, Y, z) => {
      const x = px / P.wide, y = Y / P.long;
      let d = ell(x, y - .040, z + .012, .0775, .083, .0965);
      d = smax(d, -ell(x + .008, y + .020, z - .085, .070, .079, .066), .006);
      d = smax(d, -(y + .012 + z * .75), .006);
      d = smax(d, -cap(x, y, z, .030, .118, .075, .036, .126, -.03, .0022), .003);   // parting
      return (d + .0011 * sin((x * 1.0 + y * .35) * 640 + 2.4 * noise(px * 26, Y * 26, z * 26))) * .78;
    };
  } },
  gran: { color: [.62, .58, .50], f(P) {
    return (px, Y, z) => {
      const x = px / P.wide, y = Y / P.long;
      let d = ell(x, y - .042, z + .014, .0775, .083, .0955);
      d = smax(d, -ell(x, y + .018, z - .080, .067, .080, .066), .006);
      d = smax(d, -(y + .020 + z * .8), .008);
      d = smin(d, ell(x, y - .125, z + .055, .034, .027, .034), .010);
      const thin = noise(px * 55, Y * 55, z * 55);
      return (d + .0017 * sin((ax(x) * .5 + y * .9 + z) * 480 + 3 * thin) + .003 * max(0, thin - .25)) * .72;
    };
  } },
  sister: { color: [.085, .045, .035], f(P) {
    return (px, Y, z) => {
      const x = px / P.wide, y = Y / P.long, a = abs(x);
      let d = ell(x, y - .036, z + .014, .086, .090, .102);
      const drop = smax(ell(a - .016, y + .040, z + .020, .078, .100, .080), y - .05, .02);
      d = smin(d, drop, .02);
      d = smax(d, -(y + .112), .006);
      const win = smax(ell(x, y + .055, z - .090, .056, .100, .075), y - .034 - .004 * sin(x * 260), .003);
      d = smax(d, -win, .004);
      d = smax(d, -ell(x, y + .13, z - .01, .060, .090, .050), .006);
      return (d + .0010 * sin(atan2(x, z + .02) * 74 + 1.6 * noise(px * 24, Y * 8, z * 24))) * .75;
    };
  } },
};
const ax = abs;

/* Teeth: more of them than there should be. */
export const TEETH = {
  mother: { n: 22, h: .0125, w: 1 }, dog: { n: 18, h: .017, w: 1.1, ragged: 1 }, gran: { n: 5, h: .009, w: .9, ragged: 1 }, sister: { n: 12, h: .007, w: .6 },
};
export function teethField(P, T) {
  const list = [];
  for (const top of [1, -1]) for (let i = 0; i < T.n; i++) {
    const u = (i + .5) / T.n * 2 - 1, a = u * 1.15, R = .034 * T.w;
    const j = T.ragged ? noise(i * 3.7, top * 5, 2) : noise(i * 3.7, top * 5, 2) * .18;
    if (T.ragged && T.n < 8 && (i + (top > 0)) % 2) continue;
    list.push([sin(a) * R * 1.02, P.my - .002 + top * (T.h * .5 + .0013) + P.curve * .55 * u * u + j * .002, .046 + cos(a) * R * .95, a, 1 + j * .35, j * .35]);
  }
  return (x, y, z) => {
    let d = 1; const Y = y / P.long, w = 2.1 * .034 * T.w * 1.15 / T.n * .5;
    for (const [cx, cy, cz, a, s, tilt] of list) {
      let qx = (x - cx) * cos(a) - (z - cz) * sin(a), qz = (x - cx) * sin(a) + (z - cz) * cos(a), qy = Y - cy;
      const c = cos(tilt), q = sin(tilt); [qx, qy] = [qx * c - qy * q, qx * q + qy * c];
      d = min(d, box(qx, qy, qz, w * .93, T.h * .5 * s, .0034, .0024));
    }
    return d;
  };
}
// Teeth do not stretch: the lower row swings with the jaw, the upper row stays put.
export function teethMorphs(P) {
  const { jaw, smile, melt } = headMorphs(P);
  return {
    jaw: (x, y, z) => { const Y = y / P.long, u = x / .034; if (Y > P.my - .002 + P.curve * .55 * u * u) return [0, 0, 0]; return jaw(x * .3, Math.min(y, (P.my - .024) * P.long), z); },
    smile: (x, y, z) => [0, 0, 0],
    melt: (x, y, z) => melt(0, P.my * P.long, .05),
  };
}
export { EYE };
