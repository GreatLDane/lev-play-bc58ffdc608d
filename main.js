import { create, edge, EDGE, step, C, PLACES, storm, inEye } from './sim.js';
import { makeView } from './render.js';
import { makeSound } from './audio.js';

const $ = id => document.getElementById(id), on = (id, v) => $(id).classList.toggle('on', v);
const view = makeView($('sky'), $('life')), sound = makeSound();

// Where the story stands. Mornings reached are never lost.
let story = { night: 1, falls: 0, told: {} };
try { story = { ...story, ...JSON.parse(localStorage.leviathanStory || '{}') }; } catch { }
const save = () => { try { localStorage.leviathanStory = JSON.stringify(story); } catch { } };
const NTH = ['', 'first', 'second', 'third'];
const suns = (up, rising) => `<span class="suns">${[1, 2, 3].map(i => `<i class="${i <= up ? 'up' : ''}${i === rising ? ' now' : ''}"></i>`).join('')}</span>`;

let s = create(1, story.night), phase = 'title', hold = false, acc = 0, last = 0, since = 0, paused = false, learned = story.night > 1 ? 1 : 0, clock = 0, started = false, next = null, asked = '', revisit = false;
const say = t => { if (t) $('sub').innerHTML = t; on('sub', !!t); };

// One banner at a time, in order.
let placeT = 0, tellT = 0; const queue = [];
const put = (a, b, d) => { $('place').innerHTML = `${a}${b ? `<br><small>${b}</small>` : ''}`; on('place', true); placeT = d; };
const show = (a, b, d = 4.2) => { if (placeT > 0) { queue.push([a, b, d]); placeT = Math.min(placeT, 2.2); } else put(a, b, d); };
const hush = () => { queue.length = 0; placeT = 0; tellT = 0; on('place', false); };

const HINT = {
  1: ['morning is far off', 'keep clear of the circles', 'touch every star', 'morning is just ahead'],
  2: ['', 'it has grown', 'answer her song, star by star', 'someone else is singing'],
  3: ['', 'it is looking for you', 'gather the stars', 'she can almost see the morning'],
  4: ['', '', '', ''],
};
const OPEN = { 2: ['the second night', 'some of her lights are still lit'], 3: ['the third night', 'she sleeps lightly now'] };
const WAKES = [['the whale stirs', 'its song sends lights your way'], ['the whale is half awake', 'it can catch you from farther out'], ['the whale is awake', 'its glow holds back the dark']];
const arrive = n => {
  hush(); const o = n === 0 && OPEN[s.night];
  if (o) put(o[0], o[1] + suns(s.night - 1), 5); else if (n === 0) put(PLACES[0].name, HINT[1][0] + suns(0), 4.2); else put(PLACES[n].name, HINT[s.night][n], 4.2);
};
// Each thing is explained once in the whole story, the moment it first happens.
const once = k => !story.told[k] && (story.told[k] = 1, save(), true);
const tell = (k, t) => { if (learned && once(k)) { say(t); tellT = 3.4; } };
const nearness = t => t < 60 ? 'the night was young' : t < 115 ? 'not yet halfway to morning' : t < 150 ? 'halfway to morning' : t < 205 ? 'morning was close' : 'morning was moments away';

function setTitle() {
  $('edge').style.display = story.done ? 'block' : 'none';
  const n = story.night; if (n < 2) { $('goal').innerHTML = 'carry the light to morning'; $('anew').style.display = 'none'; return; }
  $('goal').innerHTML = `the ${NTH[n]} night${suns(n - 1)}`; $('sub').textContent = 'touch to go on'; $('anew').style.display = 'block'; on('by', false);
}
setTitle();
$('anew').onclick = () => { story = { ...story, night: 1, falls: 0 }; save(); s = create(1, 1); view.reset(); setTitle(); on('by', true); $('sub').textContent = 'touch to begin'; };
$('edge').onclick = () => { sound.wake(); toEdge(true); };
for (const b of ['anew', 'edge']) for (const k of ['pointerdown', 'pointerup']) $(b).addEventListener(k, e => e.stopPropagation());

// `from` is the light as it stood in the last morning. Then the same sky darkens again: nothing restarts.
function begin(from = null) {
  s = create((Math.random() * 1e9) | 0, story.night, from); phase = 'play'; since = 0; acc = 0; started = false; asked = ''; revisit = false; if (!from) view.reset(); sound.reset();
  on('title', false); on('by', false); on('goal', false); $('anew').style.display = $('edge').style.display = 'none'; arrive(0); say(learned ? 'hold when you are ready' : 'hold to stay close');
}
// Back to the choice itself. A visit from the title leaves the saved story alone.
function toEdge(visit) {
  begin(); s = edge((Math.random() * 1e9) | 0); revisit = visit; started = true; learned = 1; hold = false; hush(); say('');
}
// The words follow what you are doing, and always name the other way.
const ASKS = { ask: 'hold, and stay with her<br>let go, and fly into morning', stay: 'staying with her<br><small>let go to turn toward morning</small>', leave: 'leaving for morning<br><small>hold to turn back to her</small>' };
function asking() {
  learned = 1; // the beginner's hints must never speak over this
  const k = s.ct < EDGE.ASK ? '' : s.ct < EDGE.OPEN || !s.armed ? 'ask' : hold ? 'stay' : 'leave';
  if (k === asked) return; if (!asked) { hush(); put('the edge of morning', '', 1e9); } asked = k; say(ASKS[k]);
}
function end(place, text, wait) { phase = 'end'; hush(); say(''); const run = s; setTimeout(() => { if (phase !== 'end' || s !== run) return; if (place) { put(...place, 1e9); } say(text); }, wait); }

function down() { sound.wake(); hold = true; if (paused) { paused = false; say(''); } }
function up() {
  if (!hold) return; hold = false; sound.wake();
  if (phase === 'title') begin(); else if (phase === 'end' && since > 0 && next) { const go = next; next = null; go(); }
}
addEventListener('pointerdown', e => { e.preventDefault(); down(); });
addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('touchend', () => sound.wake(), { passive: true });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('touchmove', e => e.preventDefault(), { passive: false });
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); down(); } });
addEventListener('keyup', e => { if (e.code === 'Space') up(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { sound.sleep(); if (phase === 'play') { paused = true; hold = false; asked = asked && 'paused'; say('hold to go on'); } } else sound.wake();
});

function happened(e) {
  const play = phase === 'play';
  if (e.k === 'place') arrive(e.n);
  if (e.k === 'calf') s.night === 2 ? show('it was a name', 'the calf will take one strike for you', 5) : show('a calf', 'it will take one strike for you', 5);
  if (e.k === 'form' && s.mode === 'play') show('they know you', '', 5);
  if (e.k === 'found') show('something was lost here', 'your light remembers it', 6);
  if (e.k === 'stage' && play && once('stage' + e.n)) show(...WAKES[e.n - 1]);
  if (e.k === 'mote' && play) e.big ? tell('big', 'a great light pulls the others to you') : tell('small', 'every light keeps you burning');
  if (e.k === 'give' && play) tell('give', 'what you bring home wakes the whale');
  if (e.k === 'strike' && e.on && s.hits) tell('hit', 'lightning takes all you carry');
  if (e.k === 'fling' && !learned && s.mode === 'play') say('hold to come home');
  if (e.k === 'tuck' && !learned) { learned = 1; say(''); }
  if (e.k === 'lost') {
    since = -1.6; const n = s.night, visit = revisit; next = () => n > 3 ? toEdge(visit) : begin();
    if (n > 3) { end(null, 'the long night rests<br>she is still here<br><br>touch to return to the edge of morning', 1200); return; }
    story.falls++; save(); end(null, `the night kept you in ${PLACES[s.place].name}<br>${nearness(s.t)}<br><br>${n > 1 ? `touch to try the ${NTH[n]} night again` : 'touch to try again'}`, 1200);
  }
  if (e.k === 'dawn') {
    const n = s.night, here = s; story.night = n + 1; save(); since = -5; next = () => begin(here);
    end([`the ${NTH[n]} morning`, (n === 1 ? 'her eye opens, and finds you' : s.lost?.found ? 'now you know what the storm took' : 'there was another song in the dark') + suns(n, n)], `touch, and night falls again`, 3000);
  }
  if (e.k === 'choice') { hush(); say(''); put('she is awake', '', 3.6); }
  if (e.k === 'stay') { hush(); say(''); asked = ''; if (!story.done) { story.done = 1; save(); } put('the night goes on', 'the two of you, as long as you like', 6); queue.push(['morning will wait', 'you could have flown into it', 5]); }
  if (e.k === 'free') {
    story = revisit ? { ...story, done: 1 } : { night: 1, falls: 0, told: story.told, done: 1 }; save(); since = -13; next = () => { s = create(1, story.night); phase = 'title'; view.reset(); hush(); setTitle(); on('title', true); on('goal', true); on('by', story.night < 2); say(story.night < 2 ? 'touch to begin' : 'touch to go on'); };
    end(['morning', suns(3, 3)], '', 4500); const run = s; setTimeout(() => { if (s === run && phase === 'end') { say('the night is over<br><small>she would have let you stay</small>'); on('by', true); } }, 9500);
  }
}

// The night waits, circling the whale, until the first touch: nobody falls before they know the rule.
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; clock += dt; since += dt;
  if (!paused) {
    let h = hold;
    if (phase === 'title') { h = true; s.light = .75; s.t = Math.min(s.t, 12); }
    if (phase === 'play' && !started) { if (hold) { started = true; if (learned) say(''); } h = true; s.light = Math.max(s.light, .75); s.t = 0; placeT = Math.max(placeT, 3); }
    acc += dt;
    while (acc >= C.STEP) { step(s, h); acc -= C.STEP; }
    const now = s.ev; s.ev = [];
    for (const e of now) { if (e.k === 'lost') e.falls = story.falls; view.event(e, s); if (phase !== 'title') { sound.event(e, s); happened(e); } }
    if (s.mode === 'choice') asking();
    if (tellT > 0 && (tellT -= dt) <= 0 && phase === 'play' && !asked) say('');
    if (placeT > 0 && placeT < 1e8 && (placeT -= dt) <= 0) { on('place', false); if (queue.length) setTimeout(() => phase === 'play' && placeT <= 0 && queue.length && put(...queue.shift()), 900); }
    if (phase === 'play' && started && !learned && s.tucked && s.t > 2.2) say('let go');
  }
  view.draw(s, paused ? 0 : dt, { phase, hold, since, eye: inEye(s.t), storm: phase === 'title' ? .25 : s.mode === 'choice' || s.mode === 'free' || s.mode === 'dawn' ? .05 : storm(s.t), voice: sound.voice(), thunder: k => phase === 'play' && sound.thunder(k) });
  sound.frame(s, { phase, paused, storm: s.mode === 'play' ? storm(s.t) : 0, eye: inEye(s.t) });
}
requestAnimationFrame(frame);
window.__lev = { get s() { return s; }, get story() { return story; }, set(f) { f(s); }, night(n, from) { story.night = n; begin(from); }, begin, sound }; // for testing
