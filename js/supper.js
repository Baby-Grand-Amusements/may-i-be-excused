'use strict';
/*
 * The rules of the supper, with no graphics and no sound in them.
 *
 * Each frame the game tells a Supper what the player is doing (ducking, using
 * their hand, how far their gaze is from each face) and gets back a list of
 * things that just happened. Everything on screen is a reaction to that list.
 */
(function (root) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // One entry per course. Seconds unless noted.
  const COURSES = [
    { name: 'Soup',    cut: 20, quiet: [7, 12], hush: 1.7, watch: [2.4, 3.4], demand: 0.55 },
    { name: 'Meat',    cut: 25, quiet: [5, 9],  hush: 1.5, watch: [2.4, 3.6], demand: 0.40, call: 0.45, dog: [24, 80] },
    { name: 'Greens',  cut: 27, quiet: [5, 9],  hush: 1.4, watch: [2.2, 3.4], demand: 0.35, call: 0.40, dog: [26, 80], gran: [9, 20, 28] },
    { name: 'Pudding', cut: 28, quiet: [4, 8],  hush: 1.3, watch: [2.2, 3.4], demand: 0.35, call: 0.35, dog: [24, 70], gran: [26, 24, 32], dark: 0.4 },
  ];

  const DUCK = 0.32, RISE = 0.28;            // time to go under and come back
  const STRAIN_UP = 2.3, STRAIN_DOWN = 1.1;  // how long you can force the knife, how fast it settles
  const BITE = 0.85;                         // time to lift a forkful
  const DEMAND = 5, CALL = 4.2, HOLD = 0.6;  // time to obey, time to answer, how long to hold their eye
  const SEEN_DEG = 14, GRAN_DEG = 21, GRAN_LOOK = 0.55;
  const DARK_WARN = 1.8;

  class Supper {
    constructor({ course = 0, candles = 3, rng = Math.random } = {}) {
      this.course = course;
      this.def = COURSES[course];
      this.rng = rng;
      this.candles = candles;
      this.progress = 0;
      this.mouthFull = false;
      this.swallowed = 0;
      this.over = null;      // 'cleared' | 'lost'
      this.frozen = false;
      this.time = 0;
      this.lastBeat = null;
      this.darkSeen = 0;
      this.granIn = this.def.gran ? this.def.gran[0] : Infinity;
      this.reset();
      this.quiet = course === 0 ? 10 : 7;
    }

    reset() {
      this.lean = 0;         // 0 sitting up, 1 fully under
      this.strain = 0;
      this.jam = 0;
      this.beat = null;      // null | hush | watch | call | gutter | dark
      this.left = 0;
      this.demand = null;
      this.call = null;
      this.gran = null;
      this.dog = 0;          // 0 far end of the table, 1 at your leg
      this.dogWait = 4;
      this.dogTold = false;
      this.biting = 0;
      this.lifting = false;
      this.wasAct = false;
      this.stir = 0;
      this.quiet = 5;
    }

    resume() {
      if (this.over) return;
      this.frozen = false;
      if (this.def.gran) this.granIn = Math.max(this.granIn, 8);
      this.reset();
    }

    between([a, b]) { return a + (b - a) * this.rng(); }
    get up() { return this.lean < 0.3; }
    get under() { return this.lean > 0.85; }

    step(dt, input) {
      if (this.over || this.frozen) return [];
      const out = [];
      const say = (type, more) => out.push({ type, ...more });
      this.time += dt;

      const was = this.lean;
      this.lean = clamp(this.lean + (input.duck ? dt / DUCK : -dt / RISE));
      const moved = Math.abs(this.lean - was);

      const fail = this.hands(dt, input, say)
        || this.theDog(dt, input, say)
        || this.grandmother(dt, input, say)
        || this.theTable(dt, input, moved, say);

      if (fail) {
        this.candles--;
        this.frozen = true;
        if (this.candles <= 0) this.over = 'lost';
        say('strike', { ...fail, candles: this.candles });
      } else if (this.progress >= 1 && this.lean < 0.05 && !this.dark) {
        this.over = 'cleared';
        say('cleared');
      }
      return out;
    }

    get dark() { return this.beat === 'dark'; }

    /* What the player's hand is doing: a forkful, the knife, or a scrap for the dog. */
    hands(dt, input, say) {
      if (!input.act) this.fedPress = false;
      const cutting = input.act && this.under && !input.aimDog && this.progress < 1 && this.jam <= 0;
      this.jam = Math.max(0, this.jam - dt);

      if (cutting) {
        this.progress = Math.min(1, this.progress + dt / this.def.cut);
        this.strain += dt / STRAIN_UP;
        if (this.progress >= 1) { this.strain = 0; say('cut'); }
        else if (this.strain >= 1) {
          this.strain = 0;
          this.jam = 0.9;
          say('squeal');
          if (this.beat === null) this.beginHush(say, 1.0);
        }
      } else this.strain = Math.max(0, this.strain - dt / STRAIN_DOWN);
      this.cutting = cutting;

      if (input.act && this.under && input.aimDog && this.def.dog && !this.fedPress) {
        this.fedPress = true;
        if (this.mouthFull) {
          this.mouthFull = false;
          this.dog = 0;
          this.dogWait = 9;
          this.dogTold = false;
          say('fed');
        } else say('empty');
      }

      // One click is one bite. The press has to be made while you are not cutting,
      // so sitting up with the button still down does not fill your mouth.
      if (input.act && !this.wasAct && !this.under && !input.duck) this.lifting = true;
      if (input.duck) this.lifting = false;
      this.wasAct = input.act;
      if (this.lifting && this.up) {
        this.biting += dt / BITE;
        if (this.biting >= 1) {
          this.biting = 0;
          this.lifting = false;
          if (this.mouthFull) { this.swallowed++; say('swallow'); }
          else { this.mouthFull = true; say('bite'); }
          if (this.demand) {
            this.demand = null;
            this.left = Math.max(this.left, 1);
            say('obeyed');
          }
        }
      } else this.biting = Math.max(0, this.biting - dt / 0.4);
    }

    /* It lives under the table. It only bites if you are down there with it. */
    theDog(dt, input, say) {
      if (!this.def.dog || this.dark) return;
      if (this.dogWait > 0) { this.dogWait -= dt; return; }
      const [low, high] = this.def.dog;
      this.dog += dt / (this.lean > 0.5 ? low : high);
      if (this.dog > 0.6 && !this.dogTold) { this.dogTold = true; say('dogNear'); }
      if (this.up) this.dog = Math.min(this.dog, 0.9);
      if (this.dog >= 1 && this.under) return { why: 'dog', who: 'dog' };
    }

    /* She gets up. She walks. She does not like to be looked at. */
    grandmother(dt, input, say) {
      if (!this.def.gran) return;
      if (!this.gran) {
        this.granIn -= dt;
        if (this.granIn <= 0 && this.beat === null) {
          this.gran = { t: 0, dur: 15 + 3 * this.rng(), seen: 0 };
          this.granIn = this.between([this.def.gran[1], this.def.gran[2]]);
          this.quiet = Math.max(this.quiet, 4.5);
          say('granUp', { dur: this.gran.dur });
        }
        return;
      }
      const g = this.gran;
      g.t += dt;
      if (g.t >= g.dur) { this.gran = null; say('granDown'); return; }
      const looking = this.up && !this.dark && g.t > 2.6 && (input.gaze.gran ?? 180) < GRAN_DEG;
      g.seen = looking ? g.seen + dt : Math.max(0, g.seen - dt * 0.7);
      if (g.seen > GRAN_LOOK) return { why: 'gran', who: 'gran' };
    }

    /* Everything the whole table does together, one thing at a time. */
    theTable(dt, input, moved, say) {
      this.left -= dt;
      switch (this.beat) {
        case null:
          this.quiet -= dt;
          if (this.quiet <= 0) this.nextBeat(say);
          return;

        case 'hush':
          if (this.left <= 0) {
            this.beat = 'watch';
            this.left = this.between(this.def.watch);
            this.watches = (this.watches || 0) + 1;
            say('watch');
          }
          return;

        case 'watch': {
          if (this.lean > 0.35) return { why: 'under', who: 'mother' };
          const due = this.course === 0 && this.watches === 1;   // always teach it once
          if (this.asked !== this.watches && this.left < 1.6) {
            this.asked = this.watches;
            if (due || this.rng() < this.def.demand) {
              this.demand = { left: DEMAND };
              say('demand');
            }
          }
          if (this.demand) {
            this.left = Math.max(this.left, 0.5);
            this.demand.left -= dt;
            if (this.demand.left <= 0) return { why: 'manners', who: 'mother' };
          }
          if (this.left <= 0) this.calm(say, 'eat');
          return;
        }

        case 'call': {
          const c = this.call;
          c.left -= dt;
          const met = this.up && (input.gaze[c.who] ?? 180) < SEEN_DEG;
          c.held = met ? c.held + dt : Math.max(0, c.held - dt);
          if (c.held >= HOLD) { this.call = null; this.calm(say, 'answered', { who: c.who }); }
          else if (c.left <= 0) return { why: 'ignored', who: c.who };
          return;
        }

        case 'gutter':
          if (this.left <= 0) {
            this.beat = 'dark';
            this.left = 6 + 1.5 * this.rng();
            this.stir = 0;
            this.darkSeen++;
            say('dark', { dur: this.left });
          }
          return;

        case 'dark':
          this.stir += Math.max(0, input.motion - 7) / 42 * dt * 1.6 + moved * 1.15 + (input.act ? dt * 0.9 : 0);
          this.stir = Math.max(0, this.stir - dt * 0.05);
          if (this.stir >= 1) return { why: 'dark', who: 'guest' };
          if (this.left <= 0) this.calm(say, 'light');
      }
    }

    calm(say, type, more) {
      this.lastBeat = this.beat;
      this.beat = null;
      this.demand = null;
      this.quiet = this.between(this.def.quiet);
      say(type, more);
    }

    beginHush(say, grace) {
      this.beat = 'hush';
      this.left = grace;
      say('hush');
    }

    nextBeat(say) {
      const { call = 0, dark = 0 } = this.def;
      const r = this.rng();
      if (dark && !this.gran && this.lastBeat !== 'dark' && (r < dark || !this.darkSeen)) {
        this.beat = 'gutter';
        this.left = DARK_WARN;
        say('gutter');
      } else if (call && !this.gran && this.granIn > 5 && this.lastBeat !== 'call' && r < dark + call) {
        const who = ['mother', 'father', 'sister', 'gran'][Math.floor(this.rng() * 4)];
        this.beat = 'call';
        this.call = { who, left: CALL, held: 0 };
        say('call', { who });
      } else this.beginHush(say, this.def.hush * (0.82 + 0.36 * this.rng()));
    }
  }

  /*
   * The hallway. All night the player has learned to look at whoever says their
   * name. Here the voices are behind them, and turning round loses.
   */
  const VOICES = [
    { at: 0.10, who: 'mother', dir: -1, line: 'hall1' },
    { at: 0.27, who: 'father', dir: 1,  line: 'hall2' },
    { at: 0.44, who: 'gran',   dir: -1, line: 'hall3' },
    { at: 0.62, who: 'mother', dir: 1,  line: 'hall4' },
    { at: 0.82, who: 'sister', dir: -1, line: 'hall5' },
  ];

  class Hall {
    constructor({ length = 15, speed = 0.85 } = {}) {
      this.length = length;
      this.speed = speed;
      this.pos = 0;       // 0..1 down the hallway
      this.drift = 0;     // degrees your head has turned without you
      this.next = 0;
      this.voice = null;
      this.over = null;   // 'door' | 'turned'
    }

    step(dt, { walk, yaw }) {
      if (this.over) return [];
      const out = [];
      if (this.voice) {
        const v = this.voice;
        v.t += dt;
        this.drift += v.dir * v.pull * Math.min(1, v.t / 0.7) * dt;
        if (v.t > v.dur) this.voice = null;
      } else {
        const back = 70 * dt;
        this.drift = Math.abs(this.drift) < back ? 0 : this.drift - Math.sign(this.drift) * back;
      }
      this.drift = clamp(this.drift, -170, 170);
      this.view = yaw + this.drift;
      if (Math.abs(this.view) > 105) {
        this.over = 'turned';
        out.push({ type: 'turned', who: this.lastWho });
        return out;
      }
      this.walking = walk && Math.abs(this.view) < 50;
      if (this.walking) this.pos = Math.min(1, this.pos + this.speed * dt / this.length);
      const v = VOICES[this.next];
      if (v && this.pos >= v.at) {
        this.next++;
        this.lastWho = v.who;
        this.voice = { ...v, t: 0, dur: 3 + this.next * 0.2, pull: 34 + this.next * 3 };
        out.push({ type: 'voice', who: v.who, line: v.line, dir: v.dir });
      }
      if (this.pos >= 1) { this.over = 'door'; out.push({ type: 'door' }); }
      return out;
    }
  }

  const api = { Supper, Hall, seeded, COURSES, VOICES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
