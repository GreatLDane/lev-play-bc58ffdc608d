// Rules only: no drawing, sound or browser. Coordinates move with the whale, which stays near the origin.
export const C = {
  DUR: 240, STEP: 1 / 120,
  ORBIT_A: 305, ORBIT_B: 165, ORBIT_SPEED: 1.45, CAPTURE: 1.25,
  FLING: 690, DRAG: 0.8, PULL: 980, HOME_SPEED: 560, FLOW: 75,
  FADE_SAFE: 0.027, FADE_OUT: 0.02, FADE_FAR: 0.05, MOTE_LIGHT: 0.036, HIT: 0.34,
  WARN: 1.15, STRIKE_R: 105, WAKE_FULL: 300,
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const CURVE = [[0, 0], [18, .12], [70, .4], [118, .72], [127, .7], [131, 0], [150, 0], [160, .6], [195, 1], [222, .9], [238, .1], [999, 0]];
export function storm(t) {
  for (let i = 1; i < CURVE.length; i++) if (t < CURVE[i][0]) {
    const [a, x] = CURVE[i - 1], [b, y] = CURVE[i];
    return x + (y - x) * (t - a) / (b - a);
  }
  return 0;
}
export const inEye = t => t > 129 && t < 152;

export function create(seed = 1) {
  let a = seed >>> 0;
  const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return {
    rnd, t: 0, mode: 'play', p: { x: -C.ORBIT_A, y: 0 }, v: { x: 0, y: -200 }, whaleY: 0,
    theta: Math.PI, dir: 1, tucked: true, light: .75, out: 0, dist: 0,
    chain: 0, carried: 0, phrase: [], wake: 0, motes: [], strikes: [], nextStrike: 3, nextStream: 0, ev: [], hits: 0, got: 0,
  };
}

// Where letting go right now would send you.
export function launch(s) {
  const c = Math.cos(s.theta), n = Math.sin(s.theta);
  let tx = -C.ORBIT_A * n * s.dir, ty = C.ORBIT_B * c * s.dir;
  let ox = c / C.ORBIT_A, oy = n / C.ORBIT_B;
  const tl = Math.hypot(tx, ty), ol = Math.hypot(ox, oy);
  tx = tx / tl * .72 + ox / ol * .7; ty = ty / tl * .72 + oy / ol * .7;
  const l = Math.hypot(tx, ty);
  return { x: tx / l, y: ty / l };
}

function stream(s) {
  const r = s.rnd, far = r() < .2 + storm(s.t) * .4;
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

export function step(s, hold) {
  if (s.mode !== 'play') return;
  const dt = C.STEP, r = s.rnd, I = storm(s.t);
  s.t += dt;
  s.whaleY = Math.sin(s.t * .55) * 16;
  const p = s.p, v = s.v, ry = p.y - s.whaleY;
  s.dist = Math.hypot(p.x, ry);
  s.homing = hold && !s.tucked;
  const ring = Math.hypot(p.x / C.ORBIT_A, ry / C.ORBIT_B);

  if (hold) {
    if (!s.tucked && ring < C.CAPTURE) {
      s.tucked = true; s.theta = Math.atan2(ry / C.ORBIT_B, p.x / C.ORBIT_A);
      s.dir = p.x * v.y - ry * v.x >= 0 ? 1 : -1;
      s.ev.push({ k: 'tuck', speed: Math.hypot(v.x, v.y) });
      if (s.carried) {
        s.wake = Math.min(1, s.wake + s.carried / C.WAKE_FULL);
        s.ev.push({ k: 'give', notes: s.phrase.slice(-8), value: s.carried });
      }
      s.carried = 0; s.chain = 0; s.phrase = []; s.out = 0;
    }
    if (s.tucked) {
      s.theta += s.dir * C.ORBIT_SPEED * dt;
      const gx = Math.cos(s.theta) * C.ORBIT_A, gy = s.whaleY + Math.sin(s.theta) * C.ORBIT_B, k = 1 - Math.exp(-7 * dt);
      const nx = p.x + (gx - p.x) * k, ny = p.y + (gy - p.y) * k;
      v.x = (nx - p.x) / dt; v.y = (ny - p.y) / dt; p.x = nx; p.y = ny;
    } else {
      const d = s.dist || 1, ux = -p.x / d, uy = -ry / d;
      v.x += ux * C.PULL * dt; v.y += uy * C.PULL * dt;
      // Bleed sideways speed so the tether draws you in on a curve instead of a loop.
      const side = v.x * -uy + v.y * ux, b = side * 1.5 * dt;
      v.x -= -uy * b; v.y -= ux * b;
      const sp = Math.hypot(v.x, v.y); if (sp > C.HOME_SPEED) { const f = 1 - 2.2 * dt * (1 - C.HOME_SPEED / sp); v.x *= f; v.y *= f; }
    }
  } else if (s.tucked) {
    const l = launch(s); s.tucked = false;
    v.x = l.x * C.FLING; v.y = l.y * C.FLING; s.ev.push({ k: 'fling' });
  }
  if (!s.tucked) {
    s.out += dt;
    if (!hold) {
      const g = 60 + I * 150;
      const wx = -C.FLOW - I * 60 + Math.sin(p.y * .006 + s.t * .7) * g, wy = Math.sin(p.x * .005 - s.t * .9) * g;
      v.x += (wx - v.x) * C.DRAG * dt; v.y += (wy - v.y) * C.DRAG * dt;
    }
    p.x += v.x * dt; p.y += v.y * dt;
    s.light -= (C.FADE_OUT + C.FADE_FAR * clamp((s.dist - 380) / 700, 0, 2.5)) * dt;
  } else s.light -= C.FADE_SAFE * dt;

  // Motes
  s.nextStream -= dt;
  if (s.nextStream <= 0 && s.motes.length < 44) { stream(s); s.nextStream = inEye(s.t) ? 1.6 : 1.25 - I * .35; }
  for (let i = s.motes.length - 1; i >= 0; i--) {
    const m = s.motes[i]; m.age += dt; m.x -= C.FLOW * dt * (inEye(s.t) ? .4 : 1);
    const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
    if (m.age > .4 && d < 125 && !s.tucked) { const f = 420 * (1 - d / 125) * dt / (d || 1); m.x += dx * f; m.y += dy * f; }
    if (m.age > .4 && d < 44) {
      s.motes.splice(i, 1); s.chain++; s.got++;
      s.carried += (m.big ? 3 : 1) * (1 + Math.min(s.chain, 14) * .09); s.phrase.push(m.note);
      s.light = Math.min(1, s.light + C.MOTE_LIGHT * (m.big ? 2.2 : 1));
      s.ev.push({ k: 'mote', note: m.note, chain: s.chain, big: m.big, x: m.x, y: m.y });
    } else if (m.age > 15 || m.x < -1100) s.motes.splice(i, 1);
  }

  // Lightning. It only hunts sparks that are out, and never two within 0.9 s.
  s.nextStrike -= dt * (s.tucked ? .25 : 1);
  if (s.nextStrike <= 0 && s.t > 20 && I > .1 && !s.tucked) {
    const lead = .5 + r() * .6, j = 190 - I * 70;
    s.strikes.push({ x: p.x + v.x * lead + (r() - .5) * j * 2, y: p.y + v.y * lead + (r() - .5) * j * 2, age: 0, hit: false, seed: r() * 1e4 });
    s.ev.push({ k: 'warn', x: p.x, y: p.y });
    s.nextStrike = Math.max(.9, (3.4 - 1.9 * I) / (1 + s.out * .11)) * (.8 + r() * .4);
  }
  for (let i = s.strikes.length - 1; i >= 0; i--) {
    const q = s.strikes[i]; q.age += dt;
    if (!q.hit && q.age >= C.WARN) {
      q.hit = true; const d = Math.hypot(p.x - q.x, p.y - q.y), on = d < C.STRIKE_R - 6 && !s.tucked;
      s.ev.push({ k: 'strike', x: q.x, y: q.y, on, near: !on && d < C.STRIKE_R + 70 });
      if (on) {
        s.light -= C.HIT; s.hits++; s.carried = 0; s.chain = 0; s.phrase = [];
        const f = 420 / (d || 1); v.x += (p.x - q.x) * f; v.y += (p.y - q.y) * f;
      }
    }
    if (q.age > C.WARN + .7) s.strikes.splice(i, 1);
  }
  if (s.light <= 0) { s.light = 0; s.mode = 'lost'; s.strikes = []; s.ev.push({ k: 'lost' }); }
  else if (s.t >= C.DUR) { s.mode = 'dawn'; s.strikes = []; s.wake = Math.min(1, s.wake + s.carried / C.WAKE_FULL); s.ev.push({ k: 'dawn' }); }
}
