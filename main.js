import { create, step, C, storm, inEye } from './sim.js';
import { makeView } from './render.js';
import { makeSound } from './audio.js';

const $ = id => document.getElementById(id), title = $('title'), sub = $('sub');
const view = makeView($('sky'), $('life')), sound = makeSound();
let s = create(1), phase = 'title', hold = false, acc = 0, last = 0, since = 0, paused = false, learned = 0, clock = 0;
const say = t => { if (t) sub.textContent = t; sub.classList.toggle('on', !!t); };

function begin() {
  s = create((Math.random() * 1e9) | 0); phase = 'play'; since = 0; acc = 0; view.reset(); sound.reset();
  title.classList.remove('on'); $('by').classList.remove('on'); say(learned ? '' : 'hold to stay close');
}
function down() {
  sound.wake(); hold = true;
  if (paused) { paused = false; say(''); return; }
}
function up() {
  if (!hold) return; hold = false; sound.wake();
  if (phase === 'title' || (phase === 'end' && since > 1.4)) begin();
}
addEventListener('pointerdown', e => { e.preventDefault(); down(); });
addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('touchend', () => sound.wake(), { passive: true });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); down(); } });
addEventListener('keyup', e => { if (e.code === 'Space') up(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { sound.sleep(); if (phase === 'play') { paused = true; hold = false; say('hold to go on'); } } else sound.wake();
});

// The run waits, circling the whale, until the first touch: nobody falls before they know the rule.
let started = false;
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; clock += dt; since += dt;
  if (!paused) {
    let h = hold;
    if (phase === 'title') { h = true; s.light = .75; s.t = Math.min(s.t, 12); }
    if (phase === 'play' && !started) { if (hold) { started = true; } h = true; s.light = .75; s.t = 0; }
    acc += dt;
    while (acc >= C.STEP) { step(s, h); acc -= C.STEP; }
    for (const e of s.ev) {
      view.event(e, s); if (phase !== 'title') sound.event(e, s);
      if (e.k === 'fling') { if (!learned) say('hold to come home'); }
      if (e.k === 'tuck' && !learned) { learned = 1; say(''); }
      if (e.k === 'lost') { phase = 'end'; since = 0; started = false; setTimeout(() => phase === 'end' && say('the night kept you'), 1200); }
      if (e.k === 'dawn') { phase = 'end'; since = -5; started = false; setTimeout(() => phase === 'end' && say('morning'), 5000); }
    }
    s.ev.length = 0;
    if (phase === 'play' && started && !learned && s.tucked && s.t > 2.2) say('let go');
  }
  view.draw(s, paused ? 0 : dt, { phase, hold, since, eye: inEye(s.t), storm: phase === 'title' ? .25 : storm(s.t), voice: sound.voice(), thunder: k => phase === 'play' && sound.thunder(k) });
  sound.frame(s, { phase, paused, storm: storm(s.t), eye: inEye(s.t) });
}
requestAnimationFrame(frame);
window.__lev = { get s() { return s; }, set(f) { f(s); }, begin, sound }; // for testing
