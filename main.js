import { create, step, C, PLACES, storm, inEye } from './sim.js';
import { makeView } from './render.js';
import { makeSound } from './audio.js';

const $ = id => document.getElementById(id), title = $('title'), sub = $('sub');
const view = makeView($('sky'), $('life')), sound = makeSound();
let s = create(1), phase = 'title', hold = false, acc = 0, last = 0, since = 0, paused = false, learned = 0, clock = 0;
// Said once, on arrival. The glow ahead does the rest.
const HINT = ['morning is far off', 'keep clear of the circles', 'touch every star', 'morning is just ahead']; let placeT = 0;
const queue = [], show = (a, b, d = 4.2) => { if (placeT > 0) { queue.push([a, b, d]); placeT = Math.min(placeT, 2.2); return; } $('place').innerHTML = `${a}<br><small>${b}</small>`; $('place').classList.add('on'); placeT = d; };
const WAKES = [['the whale stirs', 'its song sends lights your way'], ['the whale is half awake', 'it can catch you from farther out'], ['the whale is awake', 'its glow holds back the dark']];
// Each thing is explained once, the moment it first happens.
const told = {}; let tellT = 0; const tell = (k, t) => { if (told[k] || !learned) return; told[k] = 1; say(t); tellT = 3.4; };
const arrive = n => { queue.length = 0; placeT = 0; $('place').innerHTML = `${PLACES[n].name}<br><small>${HINT[n]}</small>`; $('place').classList.add('on'); placeT = 4.2; };
let best = 0; try { best = +localStorage.leviathan || 0; } catch { }
const nearness = t => t < 60 ? 'the night was young' : t < 115 ? 'not yet halfway to morning' : t < 150 ? 'halfway to morning' : t < 205 ? 'morning was close' : 'morning was moments away';
const ended = won => { $('place').classList.remove('on'); placeT = 0; tellT = 0; queue.length = 0; const far = s.t > best + 1 && best > 0 && !won; best = Math.max(best, s.t); try { localStorage.leviathan = best; } catch { } return won ? `the light reached morning${s.calf ? '<br>and you did not come alone' : ''}` : `the night kept you in ${PLACES[s.place].name}<br>${nearness(s.t)}${far ? '<br>your farthest yet' : ''}`; };
const say = t => { if (t) sub.innerHTML = t; sub.classList.toggle('on', !!t); };

function begin() {
  s = create((Math.random() * 1e9) | 0); phase = 'play'; since = 0; acc = 0; view.reset(); sound.reset();
  title.classList.remove('on'); $('by').classList.remove('on'); $('goal').classList.remove('on'); arrive(0); say(learned ? '' : 'hold to stay close');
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
    if (phase === 'play' && !started) { if (hold) { started = true; } h = true; s.light = .75; s.t = 0; placeT = 4.2; }
    acc += dt;
    while (acc >= C.STEP) { step(s, h); acc -= C.STEP; }
    for (const e of s.ev) {
      view.event(e, s); if (phase !== 'title') sound.event(e, s);
      if (e.k === 'place') arrive(e.n);
      if (e.k === 'calf') show('a calf', 'it will take one strike for you', 5);
      if (e.k === 'stage' && phase === 'play') show(...WAKES[e.n - 1]);
      if (e.k === 'mote' && phase === 'play') e.big ? tell('big', 'a great light pulls the others to you') : tell('small', 'every light keeps you burning');
      if (e.k === 'give' && phase === 'play') tell('give', 'what you bring home wakes the whale');
      if (e.k === 'strike' && e.on && s.hits) tell('hit', 'lightning takes all you carry');
      if (e.k === 'fling') { if (!learned) say('hold to come home'); }
      if (e.k === 'tuck' && !learned) { learned = 1; say(''); }
      if (e.k === 'lost') { phase = 'end'; since = 0; started = false; const m = ended(false); setTimeout(() => phase === 'end' && say(m), 1200); }
      if (e.k === 'dawn') { phase = 'end'; since = -5; started = false; const m = ended(true); setTimeout(() => { if (phase === 'end') { $('place').innerHTML = 'morning'; $('place').classList.add('on'); say(m); } }, 3200); }
    }
    s.ev.length = 0; if (tellT > 0 && (tellT -= dt) <= 0 && phase === 'play') say('');
    if (placeT > 0 && (placeT -= dt) <= 0) { $('place').classList.remove('on'); if (queue.length) setTimeout(() => phase === 'play' && placeT <= 0 && queue.length && show(...queue.shift()), 900); }
    if (phase === 'play' && started && !learned && s.tucked && s.t > 2.2) say('let go');
  }
  view.draw(s, paused ? 0 : dt, { phase, hold, since, eye: inEye(s.t), storm: phase === 'title' ? .25 : storm(s.t), voice: sound.voice(), thunder: k => phase === 'play' && sound.thunder(k) });
  sound.frame(s, { phase, paused, storm: storm(s.t), eye: inEye(s.t) });
}
requestAnimationFrame(frame);
window.__lev = { get s() { return s; }, set(f) { f(s); }, begin, sound }; // for testing
