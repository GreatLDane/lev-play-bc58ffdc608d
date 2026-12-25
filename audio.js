// All sound is made here. Everything pitched uses one scale, so notes, whale and storm agree.
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22], hz = (n, base) => base * 2 ** (SCALE[Math.max(0, Math.min(9, n))] / 12);
import { NAME } from './sim.js';
export function makeSound() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
  let A = null, g = {}, nextCall = 2, singing = 0, voiceUntil = 0, beat = 0, duck = 0;
  const pan = x => { const p = A.createStereoPanner ? A.createStereoPanner() : A.createGain(); if (p.pan) p.pan.value = Math.max(-1, Math.min(1, x)); return p; };
  const gain = (v, to) => { const n = A.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const filt = (type, f, q, to) => { const n = A.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const ease = (param, v, tc = .15) => param.setTargetAtTime(v, A.currentTime, tc);

  function build() {
    A = new (window.AudioContext || window.webkitAudioContext)();
    const lim = A.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2; lim.connect(A.destination);
    g.master = gain(.85, lim);
    const n = A.sampleRate * 2, nb = A.createBuffer(1, n, A.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    g.noise = nb;
    const rl = A.sampleRate * 4 | 0, ir = A.createBuffer(2, rl, A.sampleRate);
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); let lp = 0; for (let i = 0; i < rl; i++) { const k = i / rl; lp += (Math.random() * 2 - 1 - lp) * (.5 - .42 * k); b[i] = lp * (1 - k) ** 3.2; } }
    const conv = A.createConvolver(); conv.buffer = ir; conv.connect(gain(.8, g.master)); g.room = conv;
    const loop = (rate, to) => { const s = A.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(); };
    // Storm: a body, a whistle that follows speed, and rain. All pass one "shelter" filter.
    g.shelter = filt('lowpass', 500, .3, gain(1, g.master));
    g.windG = gain(0, g.shelter); g.windF = filt('bandpass', 260, .6, g.windG); loop(.7, g.windF);
    g.whisG = gain(0, g.shelter); g.whisF = filt('bandpass', 900, 5, g.whisG); loop(1, g.whisF);
    g.rainG = gain(0, g.shelter); loop(1.3, filt('highpass', 3200, .2, g.rainG));
    // The whale's own body: heard only when close.
    g.bodyG = gain(0, g.master); const bf = filt('lowpass', 420, .5, g.bodyG);
    for (const [f, v] of [[73.4, .5], [110, .34], [146.9, .3], [220.6, .12]]) { const o = A.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(gain(v, bf)); o.start(); }
    // Tether hum.
    g.tetG = gain(0, g.master); g.tet = A.createOscillator(); g.tet.type = 'sine'; g.tet.frequency.value = 293; g.tet.connect(g.tetG); g.tet.start();
    // The last dark: one low, slightly sour note under everything.
    g.darkG = gain(0, g.master); for (const [f, v] of [[55, .6], [55.7, .5], [82.1, .22]]) { const o = A.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(gain(v, g.darkG)); o.start(); }
    // Morning: a warm fifth that rises with every second you last.
    g.hopeG = gain(0, g.master); g.hopeG.connect(gain(.6, g.room)); for (const [f, v] of [[293.7, .5], [440, .36], [587.3, .22]]) { const o = A.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(gain(v, g.hopeG)); o.start(); }
    g.call = gain(1, g.master);
  }
  // One whale phrase: a gliding voice with a slow throat, sent mostly into the room.
  function sing(notes, o = {}) {
    const t0 = A.currentTime + (o.delay || .05), len = o.len || .62, base = o.base || 146.8, end = t0 + notes.length * len + 1.1;
    const p = pan(o.pan || 0), out = gain(0, p); p.connect(gain(o.dry ?? .5, g.call)); p.connect(gain(o.wet ?? .6, g.room));
    const throat = filt('lowpass', 700, 3, out); throat.frequency.setValueAtTime(500, t0); throat.frequency.linearRampToValueAtTime(1500, t0 + (end - t0) * .45); throat.frequency.linearRampToValueAtTime(420, end);
    out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(o.vol || .2, t0 + .35); out.gain.setValueAtTime(o.vol || .2, Math.max(t0 + .36, end - 1)); out.gain.linearRampToValueAtTime(0, end);
    const vib = A.createOscillator(), vg = A.createGain(); vib.frequency.value = 4.3; vg.gain.value = 3; vib.connect(vg); vib.start(t0); vib.stop(end);
    for (const [mul, type, v] of [[1, 'sawtooth', .3], [1.004, 'triangle', .6], [2.002, 'sine', .28]]) {
      const osc = A.createOscillator(); osc.type = type; osc.connect(gain(v, throat)); vg.connect(osc.detune);
      osc.frequency.setValueAtTime(hz(notes[0], base) * mul * .84, t0);
      notes.forEach((nn, i) => osc.frequency.setTargetAtTime(hz(nn, base) * mul, t0 + i * len, .13));
      osc.frequency.setTargetAtTime(hz(notes.at(-1), base) * mul * .9, end - .8, .4);
      osc.start(t0); osc.stop(end + .05);
    }
    voiceUntil = Math.max(voiceUntil, end); singing = end;
    return end - A.currentTime;
  }
  function hiss({ f = 1000, to = f, q = 1, type = 'bandpass', vol = .3, dur = .4, at = 0, attack = .005, x = 0, wet = .2 }) {
    const t = A.currentTime + at, s = A.createBufferSource(), p = pan(x), v = gain(0, p), b = filt(type, f, q, v);
    p.connect(g.master); if (wet) p.connect(gain(wet, g.room));
    s.buffer = g.noise; s.connect(b); s.start(t, Math.random()); s.stop(t + dur + .05);
    b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + attack); v.gain.exponentialRampToValueAtTime(.0008, t + dur);
  }
  function chime(note, chain, big, x) {
    const f = hz(note, 587.3), t = A.currentTime, p = pan(x); p.connect(g.master); p.connect(gain(.5, g.room));
    const vol = .085 + Math.min(chain, 10) * .006, dur = big ? 1.5 : .55;
    for (const [m, v] of big ? [[1, 1], [2, .4], [.5, .8], [3.01, .12]] : [[1, 1], [2.01, .28], [3.98, .07]]) {
      const o = A.createOscillator(), e = gain(0, p); o.frequency.value = f * m; o.connect(e); o.start(t); o.stop(t + dur + .05);
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(vol * v, t + .006); e.gain.exponentialRampToValueAtTime(.0005, t + dur);
    }
  }
  const side = (x, s) => (x - s.p.x) / 500;
  return {
    // Far off: slow, low, and always late.
    thunder(k) { if (A && A.state === 'running') hiss({ f: 420, to: 70, type: 'lowpass', q: .6, vol: .16 + k * .34, dur: 2.8, attack: .25, at: .7 + Math.random() * .9, x: Math.random() * 1.6 - .8, wet: .7 }); },
    wake() { if (!A) build(); if (A.state !== 'running') A.resume().catch(() => { }); },
    sleep() { if (A) A.suspend(); },
    reset() { nextCall = 3.5; duck = 0; },
    voice: () => A && A.currentTime < voiceUntil ? 1 : 0,
    event(e, s) {
      if (!A) return;
      if (e.k === 'fling') { hiss({ f: 350, to: 2600, q: .8, vol: .42, dur: .5, attack: .03 }); hiss({ f: 170, to: 80, type: 'lowpass', vol: .5, dur: .3, wet: 0 }); }
      if (e.k === 'tuck') hiss({ f: 1100, to: 140, type: 'lowpass', q: .3, vol: .22 + Math.min(.25, e.speed / 2600), dur: .7, attack: .05 });
      if (e.k === 'mote') chime(e.note, e.chain, e.big, side(e.x, s));
      // The whale answers with the phrase you gathered, an octave or two down.
      if (e.k === 'give') { sing(e.notes, { delay: .35, len: .34 + .2 * (1 - Math.min(1, e.notes.length / 8)), vol: .17 + Math.min(.12, e.value / 200), dry: .75, pan: side(0, s) }); if (s.wake > .45) sing(e.notes.map(n => Math.max(0, n - 2)), { delay: .5, len: .36, vol: .1, base: 146.8, pan: -.4 }); nextCall = 7; }
      if (e.k === 'warn') { hiss({ f: 1800, to: 6500, q: 7, vol: .3, dur: 1.02, attack: .85, x: side(e.x, s) }); for (let i = 0; i < 9; i++) hiss({ f: 5000 + i * 250, type: 'highpass', vol: .09 + i * .012, dur: .03, at: 1 * (1 - (1 - i / 9) ** 1.7), x: side(e.x, s), wet: 0 }); }
      if (e.k === 'strike') {
        const v = e.on ? 1 : e.near ? .75 : .45, x = side(e.x, s);
        hiss({ f: 7000, to: 700, type: 'lowpass', vol: .8 * v, dur: .22, attack: .001, x }); hiss({ f: 900, to: 90, type: 'lowpass', vol: .9 * v, dur: 1.9, attack: .01, at: .03, x, wet: .5 });
        if (e.on) { duck = 1; hiss({ f: 240, to: 60, type: 'lowpass', vol: 1, dur: .5, wet: 0 }); }
      }
      if (e.k === 'surge') { hiss({ f: 300, to: 4200, q: .9, vol: .34, dur: .9, attack: .1 }); for (const n of [0, 3, 5, 7]) chime(n, 6, true, 0); }
      if (e.k === 'song') { sing(s.night > 1 ? NAME : [0, 3, 5, 3], { delay: .02, len: .42, vol: .15, dry: .7, pan: side(0, s) * .8 }); nextCall = 9; }
      if (e.k === 'stage') sing([[0, 3, 5], [0, 3, 5, 7], [0, 3, 5, 7, 9]][e.n - 1], { delay: .9, len: .5, vol: .22, dry: .8 });
      if (e.k === 'star') { chime(s.night === 2 ? NAME[e.n - 1] : [0, 2, 3, 5, 6, 7, 9][e.n - 1], 8, true, side(e.x, s)); }
      if (e.k === 'calf') { sing([5, 7, 9, 8], { delay: .5, len: .32, vol: .16, base: 293.6, dry: .8, pan: -.2 }); sing([0, 3, 5, 7], { delay: 2, len: .7, vol: .2, dry: .7 }); nextCall = 8; }
      if (e.k === 'shield') sing([9, 7, 5], { delay: .1, len: .2, vol: .2, base: 293.6, dry: 1 });
      if (e.k === 'place' && e.n === 3) sing([3, 2, 0], { delay: .3, len: 1, vol: .16, wet: .9 });
      // Each time you fall, she remembers one more note of the name.
      if (e.k === 'lost') sing(NAME.slice(0, 1 + (e.falls || 0) % 4), { delay: 1, len: 1, vol: .2, wet: .9 });
      if (e.k === 'echo') sing(NAME, { delay: .05, len: .55, vol: .12, base: 293.6, dry: .25, wet: 1, pan: side(e.x, s) });
      if (e.k === 'found') { sing(NAME, { delay: .1, len: .6, vol: .16, base: 293.6, dry: .7 }); sing(NAME, { delay: 3, len: .8, vol: .2, dry: .7 }); nextCall = 9; }
      if (e.k === 'form') { NAME.forEach((n, i) => setTimeout(() => A.state === 'running' && chime(n, 8, true, 0), i * 260)); sing(NAME, { delay: 1.3, len: .7, vol: .2, dry: .8 }); nextCall = 8; }
      if (e.k === 'choice') { sing(NAME, { delay: .8, len: .9, vol: .2, dry: .8 }); nextCall = 9; }
      if (e.k === 'stay') sing([...NAME].reverse(), { delay: .2, len: .9, vol: .2, dry: .8 });
      if (e.k === 'free') { sing(NAME, { delay: .8, len: 1.3, vol: .24, dry: .8 }); sing(NAME, { delay: 6.6, len: 1.3, vol: .2, dry: .7, pan: -.4 }); sing(NAME, { delay: 6.6, len: 1.3, vol: .15, base: 293.6, pan: .5 }); sing([0, 0, 0, 0], { delay: 6.6, len: 1.3, vol: .12, base: 73.4 }); }
      if (e.k === 'dawn') { const n = s.wake; sing([0, 3, 5, 7, 9], { delay: .4, len: 1.1, vol: .2, dry: .7 }); if (n > .3) sing([2, 5, 7, 8, 9], { delay: 1.5, len: 1.1, vol: .15, pan: -.6 }); if (n > .65) sing([0, 2, 3, 5, 7], { delay: 2.6, len: 1.1, vol: .13, base: 293.6, pan: .6 }); }
    },
    frame(s, o) {
      if (!A || A.state !== 'running') return;
      duck = Math.max(0, duck - 1 / 90);
      const play = o.phase === 'play', sp = Math.hypot(s.v.x, s.v.y), I = o.eye ? 0 : o.storm, near = Math.max(0, 1 - s.dist / 480);
      const out = play && !s.tucked ? 1 : 0, quiet = o.phase === 'end' ? .3 : 1;
      ease(g.shelter.frequency, (out ? 5200 + I * 5000 : 420 + I * 260) * (1 - duck * .9), out ? .07 : .22);
      ease(g.windG.gain, (o.eye ? .015 : ((s.mode === 'play' ? [.2, .4, 0, .24][s.place] : .08) + I * .75 * (s.place === 3 ? .45 : 1)) * (out ? 1 : .55)) * quiet, .3); ease(g.windF.frequency, 200 + I * 220 + sp * .22, .12);
      ease(g.whisG.gain, out * Math.min(1.1, (sp / 700) ** 2 * .9) * (o.eye ? .35 : 1), .08); ease(g.whisF.frequency, 500 + sp * 1.5, .08);
      ease(g.rainG.gain, (o.eye ? 0 : I * (s.place === 3 ? .03 : .15) + .006) * quiet, .5);
      ease(g.bodyG.gain, (near * .09 + (s.tucked ? .05 : 0) + (s.mode === 'choice' ? Math.max(0, s.lean) * .06 : 0)) * (.7 + s.wake * .6), .3);
      ease(g.tetG.gain, play && !s.tucked && s.homing ? .035 : 0, .06); ease(g.tet.frequency, 230 + Math.max(0, 900 - s.dist) * .3, .05);
      ease(g.darkG.gain, play && s.mode === 'play' && s.place === 3 ? .13 : 0, 1.2); ease(g.hopeG.gain, !play ? 0 : s.mode === 'play' ? Math.max(0, s.t / 240 - .72) * .13 : s.mode === 'choice' ? Math.max(0, -s.lean) * .05 : 0, 1);
      ease(g.call.gain, 1 - duck * .8, .05);
      if (o.paused) return;
      nextCall -= 1 / 60;
      if (nextCall <= 0 && A.currentTime > singing && o.phase !== 'end') {
        const n = Math.random() * 4 | 0, far = Math.min(1, s.dist / 900);
        sing(s.night > 1 ? NAME : [[0, 3, 2], [2, 4, 0], [3, 5, 3], [0, 4, 5, 3]][n], { len: .7, vol: (o.eye ? .13 : .12) + far * .1, pan: side(0, s) * .9, dry: .55 - far * .2, wet: .5 + far * .3 });
        if (s.calf) sing([5, 7, 8], { delay: 2.6, len: .28, vol: .08, base: 293.6, pan: -.3 });
        nextCall = s.tucked ? 8 : 4.5;
      }
      // Low light: a heartbeat that quickens.
      if (play && s.light < .3) { beat -= 1 / 60; if (beat <= 0) { for (const at of [0, .16]) hiss({ f: 190, to: 70, type: 'lowpass', q: 2, vol: .75 * (1 - s.light * 2), dur: .16, at, wet: 0 }); beat = .55 + s.light * 1.8; } }
    },
  };
}
