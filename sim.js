// Rules only: no drawing, sound or browser. Coordinates move with the whale, which stays near the origin.
export const C = {
  DUR: 240, STEP: 1 / 120,
  ORBIT_A: 305, ORBIT_B: 175, ORBIT_SPEED: 1.45, CAPTURE: 290, CATCH: 6,
  FLING: 690, DRAG: 0.8, PULL: 980, HOME_SPEED: 560, FLOW: 75,
  FADE_SAFE: 0.027, FADE_OUT: 0.034, FADE_FAR: 0.05, MOTE_LIGHT: 0.032, HIT: 0.34,
  WARN: 1.15, LEAD: .75, PAIR: .2, STRIKE_R: 105, WAKE_FULL: 620,
};
// What the whale does for you as it wakes. A reward should change what you can do.
export const STAGES = [.22, .55, .9], SURGE = 2.4;
export const reach = s => s.stage >= 2 && s.out > 1.1 ? 430 : C.CAPTURE;
// Hiding costs more the closer you are to morning.
const SAFE = [1, 1.15, .8, 1.5], HARD = [1, 1, 1.05, 1.1, 1.2];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Four places on the way to morning. Each looks, sounds and plays differently.
export const PLACES = [{ at: 0, name: 'the open sky' }, { at: 52, name: 'the storm' }, { at: 124, name: 'the quiet' }, { at: 160, name: 'the last dark' }];
export const placeAt = t => t < 52 ? 0 : t < 124 ? 1 : t < 160 ? 2 : 3;
const CURVE = [[0, 0], [50, 0], [58, .4], [96, .78], [119, .7], [124, 0], [160, 0], [168, .5], [205, .85], [226, .75], [238, .1], [999, 0]];
// The story: three nights. She sings a name, and the player slowly learns whose it is.
export const NAME = [2, 5, 4, 3], CARRY = [0, 0, .3, .58, .6];
const SONG = [[-330, -330], [-110, -470], [130, -370], [340, -480]];
// Seven still stars. Joined up, they are a calf.
export const CALF = [[210, 5], [110, -70], [-30, -75], [-140, -15], [-225, -70], [-215, 45], [-20, 70]], CALF_Y = -440;
export function storm(t) {
  for (let i = 1; i < CURVE.length; i++) if (t < CURVE[i][0]) {
    const [a, x] = CURVE[i - 1], [b, y] = CURVE[i];
    return x + (y - x) * (t - a) / (b - a);
  }
  return 0;
}
export const inEye = t => placeAt(t) === 2;

// `from` is the light as it was at the last morning: a new night goes on, it does not start over.
export function create(seed = 1, night = 1, from = null) {
  let a = seed >>> 0;
  const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const s = {
    rnd, night, sway: from ? from.sway : 0, lost: null, form: null, ct: 0, held: 0, armed: false, lean: 0, next: 0, t: 0, mode: 'play', p: { x: -C.ORBIT_A, y: 0 }, v: { x: 0, y: -200 }, whaleY: 0,
    orbit: { ux: 1, uy: 0, wx: 0, wy: -1, join: false }, dir: 1, tucked: true, light: .75, out: 0, dist: 0,
    chain: 0, carried: 0, phrase: [], wake: 0, motes: [], strikes: [], nextStrike: 3, nextStream: 0, ev: [], hits: 0, got: 0, place: 0, nextEcho: 0, stars: [], calf: null, stage: 0, surge: 0, song: 9, nextSong: 2,
  };
  s.wake = CARRY[Math.min(night, 4)]; while (s.stage < 3 && s.wake >= STAGES[s.stage]) s.stage++;
  if (from) { s.p = { ...from.p }; s.v = { ...from.v }; s.orbit = { ...from.orbit }; s.tucked = from.tucked; s.dir = from.dir; s.whaleY = from.whaleY; s.light = .9; }
  if (night > 3) s.form = { shield: true };
  return s;
}

// Letting go never steers. You leave the way you were already going.
export function launch(s) {
  const l = Math.hypot(s.v.x, s.v.y) || 1;
  return { x: s.v.x / l, y: s.v.y / l };
}

function stream(s) {
  const r = s.rnd, far = r() < (s.place === 3 ? .75 : s.place === 1 ? .45 : .2);
  const side = r() < .5 ? -1 : 1, n = 5 + Math.floor(r() * 4);
  let x = -150 + r() * 850, y = side * (far ? 520 + r() * 260 : 260 + r() * 210);
  let a = r() * Math.PI * 2; const bend = (r() - .5) * .5;
  for (let i = 0; i < n; i++) {
    const big = far && i === n - 1;
    if ((x / 330) ** 2 + (y / 190) ** 2 > 1)
      s.motes.push({ x, y, age: -i * .07, big, note: clamp(Math.round(4.5 - y / 150), 0, 9), ph: r() * 6.3 });
    a += bend; x += Math.cos(a) * 66; y += Math.sin(a) * 66;
  }
}

// Holding: come home, then circle.
function home(s, dt) {
  const p = s.p, v = s.v, ry = p.y - s.whaleY;
  if (!s.tucked && s.dist < reach(s)) {
    // The circle lies along the line you came in on. A clear sideways lean picks which side of the whale you pass;
    // a dead-on arrival passes over its back, or by its head when coming from above or below.
    const sp = Math.hypot(v.x, v.y) || 1, ux = v.x / sp, uy = v.y / sp, lean = (p.x * -uy + ry * ux) / (s.dist || 1);
    const side = Math.abs(lean) > .2 ? Math.sign(lean) : -uy * .5 - ux > 0 ? 1 : -1;
    s.tucked = true; s.orbit = { ux, uy, wx: -uy * side, wy: ux * side, join: true }; s.dir = -side;
    s.ev.push({ k: 'tuck', speed: Math.hypot(v.x, v.y) });
    if (s.carried) {
      s.wake = Math.min(1, s.wake + s.carried / C.WAKE_FULL);
      s.ev.push({ k: 'give', notes: s.phrase.slice(-8), value: s.carried });
    }
    s.carried = 0; s.chain = 0; s.phrase = []; s.out = 0;
  }
  if (s.tucked) {
    // The orbit bends the path you came in on. It never snaps you onto the ring.
    // a runs along the arrival line, b toward the side you pass on.
    const q = s.orbit, a = p.x * q.ux + ry * q.uy, b = p.x * q.wx + ry * q.wy, k = 1 - Math.exp(-C.CATCH * dt); let ga, gb;
    if (q.join && (a > -50 || b > C.ORBIT_B)) q.join = false;
    if (q.join) { const da = 30 - a, db = C.ORBIT_B - b, l = Math.hypot(da, db); ga = da / l * 500; gb = db / l * 500; }
    else {
      const f = Math.atan2(a / C.ORBIT_A, b / C.ORBIT_B), n = Math.sin(f), c = Math.cos(f);
      ga = C.ORBIT_A * (c * C.ORBIT_SPEED + n * 3.5) - a * 3.5; gb = C.ORBIT_B * (-n * C.ORBIT_SPEED + c * 3.5) - b * 3.5;
    }
    const gx = q.ux * ga + q.wx * gb, gy = q.uy * ga + q.wy * gb;
    v.x += (gx - v.x) * k; v.y += (gy - v.y) * k; p.x += v.x * dt; p.y += v.y * dt;
  } else {
    const d = s.dist || 1, ux = -p.x / d, uy = -ry / d;
    v.x += ux * C.PULL * dt; v.y += uy * C.PULL * dt;
    // Bleed sideways speed so the tether draws you in on a curve instead of a loop.
    const side = v.x * -uy + v.y * ux, b = side * 1.5 * dt;
    v.x -= -uy * b; v.y -= ux * b;
    const sp = Math.hypot(v.x, v.y); if (sp > C.HOME_SPEED) { const f = 1 - 2.2 * dt * (1 - C.HOME_SPEED / sp); v.x *= f; v.y *= f; }
  }
}

// Mornings, and the choice at the end of the third night.
function after(s, hold) {
  const dt = C.STEP, p = s.p, v = s.v; s.sway += dt; s.whaleY = Math.sin(s.sway * .55) * 16; s.dist = Math.hypot(p.x, p.y - s.whaleY); s.homing = false; s.ct += dt;
  if (s.mode === 'free') { const go = 95 + s.ct * 14; v.x += (go - v.x) * 1.1 * dt; v.y += (-30 - v.y) * .9 * dt; p.x += v.x * dt; p.y += v.y * dt; return; }
  if (s.mode === 'dawn') { home(s, dt); if (!s.tucked) { p.x += v.x * dt; p.y += v.y * dt; } return; }
  // The choice is a lean, -1 (morning) to 1 (stay). Neither side is a reflex: each takes about six seconds,
  // turning back is quicker, and nothing moves until the words have been up a while and you have held once.
  const { ASK, OPEN, LEAN, BACK } = EDGE;
  if (s.ct > ASK && !s.armed) { s.held = hold ? s.held + dt : 0; s.armed = s.held > .6; }
  if (hold || !s.armed) { s.homing = hold && !s.tucked; home(s, dt); if (!s.tucked) { p.x += v.x * dt; p.y += v.y * dt; } }
  else {
    if (s.tucked) { s.tucked = false; s.ev.push({ k: 'fling' }); }
    const u = Math.max(0, -s.lean); s.out += dt; v.x += (45 + 60 * u - v.x) * .9 * dt; v.y += (-18 - v.y) * .9 * dt; p.x += v.x * dt; p.y += v.y * dt;
  }
  if (s.ct < OPEN || !s.armed) return;
  const way = hold ? 1 : -1; s.lean += way * dt * (s.lean * way < 0 ? BACK : LEAN);
  if (s.lean >= 1) { s.mode = 'play'; s.night = 4; s.t = 53; s.place = 1; s.nextStrike = 6; s.light = 1; s.lean = 0; s.ev.push({ k: 'stay' }); }
  else if (s.lean <= -1) { s.mode = 'free'; s.ct = 0; s.ev.push({ k: 'free' }); }
}
export const EDGE = { ASK: 4.5, OPEN: 7, LEAN: 1 / 6, BACK: 1 / 2.5 };

// Straight to the last choice, for someone who has already reached it once.
export function edge(seed) {
  const s = create(seed, 3); s.t = C.DUR - .01; s.place = 3; s.wake = 1; s.stage = 3; s.form = { shield: true }; return s;
}

export function step(s, hold) {
  if (s.mode === 'lost') return;
  if (s.mode !== 'play') { after(s, hold); return; }
  const dt = C.STEP, r = s.rnd, I = storm(s.t);
  s.t += dt; s.sway += dt; if (s.night > 3 && s.t > 236) s.t = 52;
  const here = placeAt(s.t);
  if (here !== s.place) {
    s.place = here; s.ev.push({ k: 'place', n: here });
    if (here === 2) { s.strikes = []; s.next = 0; if (s.night < 4) s.stars = s.night === 2 ? SONG.map(([x, y], i) => ({ x, y, lit: false, i })) : CALF.map(([x, y], i) => ({ x, y: y + CALF_Y, lit: false, i })); }
    if (here === 3) { s.stars = []; if (s.night === 2) { s.lost = { x: 560, y: -430, found: false, age: 0 }; s.nextEcho = 6; } }
  }
  s.whaleY = Math.sin(s.sway * .55) * 16;
  const p = s.p, v = s.v, ry = p.y - s.whaleY;
  s.dist = Math.hypot(p.x, ry);
  s.homing = hold && !s.tucked;

  if (hold) {
    home(s, dt);
  } else if (s.tucked) {
    const l = launch(s), sp = Math.max(C.FLING, Math.hypot(v.x, v.y)); s.tucked = false;
    v.x = l.x * sp; v.y = l.y * sp; s.ev.push({ k: 'fling' });
  }
  if (!s.tucked) {
    s.out += dt;
    if (!hold) {
      const g = 60 + I * 150;
      const wx = -C.FLOW - I * 60 + Math.sin(p.y * .006 + s.t * .7) * g, wy = Math.sin(p.x * .005 - s.t * .9) * g;
      const drag = s.surge > 0 ? C.DRAG * .25 : C.DRAG; v.x += (wx - v.x) * drag * dt; v.y += (wy - v.y) * drag * dt;
    }
    p.x += v.x * dt; p.y += v.y * dt;
    s.light -= HARD[s.night] * (C.FADE_OUT + C.FADE_FAR * clamp((s.dist - 380) / 700, 0, 2.5)) * dt;
  } else s.light -= HARD[s.night] * C.FADE_SAFE * SAFE[s.place] * dt;

  for (const q of s.stars) if (!q.lit && !s.tucked && (s.night !== 2 || q.i === s.next) && Math.hypot(p.x - q.x, p.y - q.y) < (s.night === 2 ? 95 : 62)) {
    s.next++;
    q.lit = true; s.light = Math.min(1, s.light + .07); const n = s.stars.filter(k => k.lit).length; s.ev.push({ k: 'star', x: q.x, y: q.y, n });
    if (n === s.stars.length && !s.calf && !s.form) {
      if (s.night === 3) { s.form = { shield: true }; s.ev.push({ k: 'form' }); } else { s.calf = { shield: true, born: s.t }; s.ev.push({ k: 'calf' }); }
      s.wake = Math.min(1, s.wake + .15);
    }
  }
  // Second night: another song in the dark, from the place where the storm took her calf.
  if (s.lost) {
    const q = s.lost; q.age += dt; if (!q.found && q.age > 5) {
      if ((s.nextEcho -= dt) <= 0) { s.nextEcho = 5.5; s.ev.push({ k: 'echo', x: q.x, y: q.y }); }
      if (!s.tucked && Math.hypot(p.x - q.x, p.y - q.y) < 95) { q.found = true; q.age = 0; s.light = Math.min(1, s.light + .4); s.strikes = []; s.nextStrike = 7; s.ev.push({ k: 'found', x: q.x, y: q.y }); }
    }
  }

  while (s.stage < 3 && s.wake >= STAGES[s.stage]) { s.stage++; s.ev.push({ k: 'stage', n: s.stage }); if (s.stage === 1) s.nextSong = .8; }
  s.surge = Math.max(0, s.surge - dt); s.song += dt;
  if (s.stage && (s.nextSong -= dt) <= 0) { s.nextSong = 7.5; s.song = 0; s.ev.push({ k: 'song' }); }

  // Motes
  s.nextStream -= dt;
  if (s.nextStream <= 0 && s.motes.length < 44) { stream(s); s.nextStream = inEye(s.t) ? 1.6 : 1.25 - I * .35; }
  for (let i = s.motes.length - 1; i >= 0; i--) {
    const m = s.motes[i]; m.age += dt; m.x -= C.FLOW * dt * (inEye(s.t) ? .4 : 1);
    const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
    const R = s.surge > 0 ? 360 : 125, pull = s.surge > 0 ? 1300 : 420;
    if (m.age > .4 && d < R && !s.tucked && !(m.big && s.surge > 0)) { const f = Math.min(d, pull * (1 - d / R) * dt) / (d || 1); m.x += dx * f; m.y += dy * f; }
    // The song: a ring that spreads from the whale and carries small lights toward you.
    if (s.song < 2.2 && !m.big && Math.hypot(m.x, m.y) < s.song * 620) { const f = 190 * dt / (d || 1); if ((!s.tucked && s.out > .6) || Math.hypot(m.x, m.y) > 430) { m.x += dx * f; m.y += dy * f; } }
    if (m.age > .4 && d < 44) {
      s.motes.splice(i, 1); s.chain++; s.got++;
      s.carried += (m.big ? 3 : 1) * (1 + Math.min(s.chain, 14) * .09); s.phrase.push(m.note);
      s.light = Math.min(1, s.light + C.MOTE_LIGHT * (m.big ? 2.2 : 1));
      if (m.big) { const sp = Math.hypot(v.x, v.y) || 1, to = Math.max(sp, 760); v.x *= to / sp; v.y *= to / sp; s.surge = SURGE; s.ev.push({ k: 'surge', x: m.x, y: m.y }); }
      s.ev.push({ k: 'mote', note: m.note, chain: s.chain, big: m.big, x: m.x, y: m.y });
    } else if (m.age > 15 || m.x < -1100) s.motes.splice(i, 1);
  }

  // Lightning. It only hunts sparks that are out, and never two within 0.9 s.
  s.nextStrike -= dt * (s.tucked ? .25 : 1);
  if (s.nextStrike <= 0 && s.t > 20 && I > .1 && !s.tucked) {
    // It aims where you will be if you do nothing. Moving is the answer, not luck.
    const lead = C.LEAD * (.85 + r() * .3), j = 150 - I * 90, tx = p.x + v.x * lead + (r() - .5) * j * 2, ty = p.y + v.y * lead + (r() - .5) * j * 2;
    s.strikes.push({ x: tx, y: ty, age: 0, hit: false, seed: r() * 1e4 });
    // In the thick of it, a second bolt sometimes guards the way home.
    const hx = p.x * .5, hy = p.y * .5; if (I > .55 && r() < C.PAIR && s.dist > 420 && Math.hypot(hx - tx, hy - ty) > C.STRIKE_R * 1.7) s.strikes.push({ x: hx, y: hy, age: -.35, hit: false, seed: r() * 1e4 });
    s.ev.push({ k: 'warn', x: p.x, y: p.y });
    s.nextStrike = Math.max(.9, (3.4 - 1.9 * I) / (1 + s.out * .11)) * (.8 + r() * .4);
  }
  for (let i = s.strikes.length - 1; i >= 0; i--) {
    const q = s.strikes[i]; q.age += dt;
    if (!q.hit && q.age >= C.WARN) {
      q.hit = true; const d = Math.hypot(p.x - q.x, p.y - q.y), on = d < C.STRIKE_R - 6 && !s.tucked;
      s.ev.push({ k: 'strike', x: q.x, y: q.y, on, near: !on && d < C.STRIKE_R + 70 });
      const guard = s.form?.shield ? s.form : s.calf?.shield ? s.calf : null;
      if (on && guard) { guard.shield = false; s.ev.push({ k: 'shield', x: q.x, y: q.y }); }
      else if (on) {
        s.light -= C.HIT; s.hits++; s.carried = 0; s.chain = 0; s.phrase = [];
        const f = 420 / (d || 1); v.x += (p.x - q.x) * f; v.y += (p.y - q.y) * f;
      }
    }
    if (q.age > C.WARN + .7) s.strikes.splice(i, 1);
  }
  if (s.light <= 0) { s.light = 0; s.mode = 'lost'; s.strikes = []; s.ev.push({ k: 'lost' }); }
  else if (s.t >= C.DUR && s.night < 4) {
    s.wake = Math.min(1, s.wake + s.carried / C.WAKE_FULL); s.carried = 0; s.strikes = []; s.motes = []; s.ct = 0; s.surge = 0; s.light = Math.max(s.light, .8);
    if (s.night === 3) { s.mode = 'choice'; s.held = 0; s.armed = false; s.lean = 0; s.wake = 1; s.stage = 3; if (!s.form) { s.form = { shield: true }; s.ev.push({ k: 'form' }); } } else s.mode = 'dawn';
    s.ev.push({ k: s.mode });
  }
}
