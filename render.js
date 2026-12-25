import { C, CALF, CALF_Y, launch } from './sim.js';
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FRAG = `precision highp float;
uniform vec2 res,cam,spark,bolt,sheetAt; uniform float sheet,px,t,flow,storm,dawn,light,flash,wake,calm,quiet,dark,hope;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}
void main(){
 vec2 uv=gl_FragCoord.xy/res; vec2 w=cam+vec2(gl_FragCoord.x-res.x*.5,res.y*.5-gl_FragCoord.y)*px;
 float fl=flow; vec2 q=w*.0013+vec2(fl,0.); float warp=fbm(q*1.1+vec2(0.,t*.02));
 float c=fbm(q*vec2(1.,1.9)+warp*1.7), far=fbm(w*.0005+vec2(fl*.3,3.));
 float cover=mix(.12,1.,storm); float cloud=smoothstep(.62-cover*.36,.95-cover*.12,c+far*.25);
 vec3 night=mix(vec3(.012,.035,.062),vec3(.03,.085,.115),smoothstep(0.,1.,uv.y+far*.3-.15));
 night=mix(night,mix(vec3(.030,.022,.075),vec3(.040,.095,.125),uv.y),quiet); night*=1.-.78*dark;
 vec3 sun=mix(vec3(.98,.55,.30),vec3(.20,.30,.46),smoothstep(-.1,.95,uv.y+far*.18));
 vec3 col=mix(night,sun,dawn);
 vec2 sp=(w*.42+vec2(t*2.5,0.))/21., si=floor(sp), sf=fract(sp)-.5; float sr=h(si);
 float star=smoothstep(.075,.0,length(sf-(vec2(h(si+3.1),h(si+7.7))-.5)*.7))*step(.62-.22*quiet+.3*dark,sr)*(.35+.65*h(si+1.9))*(.75+.25*sin(t*1.7+sr*40.));
 col+=star*(1.-smoothstep(.1,.6,cover))*(1.-dawn)*vec3(.72,.84,.95)*(1.-cloud);
 float au=fbm(vec2(w.x*.0016+t*.03,w.y*.0004-t*.02)); col+=quiet*(1.-dawn)*vec3(.06,.30,.24)*smoothstep(.42,.8,au)*smoothstep(.25,.95,uv.y);
 vec3 cc=mix(mix(vec3(.020,.062,.086),vec3(.12,.25,.29)*(.75+storm*.7),smoothstep(.32,.85,c)),mix(vec3(.62,.36,.30),vec3(1.,.80,.60),c),dawn);
 cc*=1.-.72*dark*(1.-dawn); col=mix(col,cc,cloud*.9);
 // Morning, always ahead of the whale, always a little nearer.
 vec2 hz=(uv-vec2(1.06,.40))*vec2(res.x/res.y*.8+.5,1.25); float hl=length(hz); col+=(1.-dawn)*hope*(vec3(1.,.50,.24)*.62*exp(-hl*hl*(9.-5.*hope))+vec3(.85,.30,.32)*.22*exp(-hl*2.6))*(.75+.4*cloud);
 float d=length(w-spark); float body=.35+cloud*1.3;
 col+=vec3(1.,.50,.14)*light*body*(.24*exp(-d*d/30000.)+.045*exp(-d/260.));
 float e=length(w*vec2(1.,1.7)); col+=vec3(.85,.42,.13)*wake*body*.07*exp(-e*e/110000.);
 float sh=length((w-sheetAt)*vec2(.8,1.)); col+=vec3(.34,.46,.62)*sheet*(.12+cloud*1.1)*exp(-sh*sh/420000.);
 float b=length((w-bolt)*vec2(1.,.55)); col+=vec3(.62,.66,1.)*flash*body*(.55*exp(-b*b/70000.)+.10*(1.-calm)*exp(-b/700.));
 col*=1.-.42*pow(length(uv-.5)*1.25,2.2)*(1.-dawn);
 col+=(h(gl_FragCoord.xy+fract(t)*91.)-.5)*.014;
 gl_FragColor=vec4(col,1.);}`;

function makeSky(cv) {
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const pr = gl.createProgram();
  for (const [ty, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = k => gl.getUniformLocation(pr, k), U = {}; for (const k of ['res', 'cam', 'spark', 'bolt', 'sheetAt', 'sheet', 'px', 't', 'flow', 'storm', 'dawn', 'light', 'flash', 'wake', 'calm', 'quiet', 'dark', 'hope']) U[k] = u(k);
  return o => { gl.viewport(0, 0, cv.width, cv.height); for (const k in o) Array.isArray(o[k]) ? gl.uniform2f(U[k], ...o[k]) : gl.uniform1f(U[k], o[k]); gl.drawArrays(gl.TRIANGLES, 0, 3); };
}
function sprite(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [k, col] of stops) g.addColorStop(k, col); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
}
const WARM = sprite([[0, 'rgba(255,244,214,1)'], [.12, 'rgba(255,205,120,.75)'], [.35, 'rgba(255,150,60,.22)'], [1, 'rgba(255,120,40,0)']]);
const MIST = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const u = i / 26, px = 40 + u * 176, py = 48 + Math.sin(i * 2.4) * 17, r = 14 + 22 * Math.sin(u * Math.PI), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(96,142,156,.2)'); g.addColorStop(1, 'rgba(60,100,116,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 96); } return c; })();
const COLD = sprite([[0, 'rgba(255,255,255,1)'], [.15, 'rgba(205,210,255,.7)'], [.4, 'rgba(130,140,255,.2)'], [1, 'rgba(90,90,255,0)']]);

// Side profile of the whale, nose (0) to tail (1): height above and below the spine.
const TOP = [[0, 3], [.03, 15], [.09, 27], [.17, 38], [.3, 49], [.42, 51], [.54, 45], [.61, 41], [.645, 50], [.67, 37], [.78, 22], [.9, 11], [1, 7]];
const BOT = [[0, 5], [.025, 24], [.08, 46], [.17, 63], [.28, 69], [.4, 64], [.54, 47], [.68, 30], [.82, 16], [.93, 9], [1, 7]];
const prof = (T, u) => { for (let i = 1; i < T.length; i++) if (u <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i], k = (u - a) / (b - a), e = k * k * (3 - 2 * k); return x + (y - x) * mix(k, e, .55); } return T.at(-1)[1]; };
const MARKS = []; { let r = 7; const f = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 64; i++) { const row = i % 4, u = .1 + .82 * ((i >> 2) + f() * .5) / 16; MARKS.push({ u, v: [-.5, -.12, .2, .48][row] + (f() - .5) * .16 + Math.sin(u * 9 + row) * .08, r: .6 + f() * .9, at: f(), ph: f() * TAU }); } MARKS.sort((a, b) => a.at - b.at); }

// Great lights are a different thing, so they get a colour nothing else has.
const GREAT = sprite([[0, 'rgba(255,255,255,1)'], [.14, 'rgba(150,255,226,.85)'], [.4, 'rgba(50,220,190,.25)'], [1, 'rgba(20,170,160,0)']]);

export function makeView(skyCv, cv) {
  const sky = makeSky(skyCv), x = cv.getContext('2d'); let W = 0, H = 0, D = 1;
  const size = () => { W = innerWidth; H = innerHeight; D = Math.min(2, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; const q = Math.min(1, 560 / Math.max(W, H)); skyCv.width = Math.ceil(W * q); skyCv.height = Math.ceil(H * q); };
  size(); addEventListener('resize', size);
  let flow = 0, sheet = 0, sheetT = 5, sheetAt = [0, 0], sheetAge = 9, wisps = [], rainD = [], t = 0, cam = { x: 0, y: 0, z: 0 }, kick = { x: 0, y: 0 }, trail = [], bits = [], flash = 0, bolt = [0, 0], dawn = 0, st = 0, lit = 0, pulse = 0, call = 0, light = .7, gone = 0, eyeLid = 0, quiet = 0, dark = 0, hope = 0, calfUp = 0, calfHit = 0, calfAt = [0, CALF_Y], face = 0, formUp = 0, swell = 0, surge = 0, awake = 0, had = null, shown = 0, gain = { from: 0, t: 0, big: false }, torn = [];
  const glow = (img, px, py, r, a) => { if (a <= .004) return; x.globalAlpha = Math.min(1, a); x.drawImage(img, px - r, py - r, r * 2, r * 2); };
  const spine = u => { const k = u * u; return [270 - u * 540, Math.sin(t * 1.15 - u * 2.6) * (5 + 34 * k)]; };

  function whale(y0) {
    const N = 44, up = [], dn = [];
    for (let i = 0; i <= N; i++) { const u = i / N, [a, b] = spine(u); up.push([a, b - prof(TOP, u)]); dn.push([a, b + prof(BOT, u)]); }
    const day = dawn, tone = (r, g, b, R, G, B, a = 1) => `rgba(${mix(r, R, day) | 0},${mix(g, G, day) | 0},${mix(b, B, day) | 0},${a})`;
    x.save(); x.globalAlpha = 1; x.translate(0, y0);
    const fin = (u, len, sway, dark) => {
      const [a, b] = spine(u); x.save(); x.translate(a, b + (dark ? 34 : 46)); x.rotate(.98 + sway); x.beginPath(); x.moveTo(20, -20);
      x.bezierCurveTo(48, 14, 36, len * .6, 3, len); x.bezierCurveTo(-8, len * .98, -13, len * .8, -16, len * .6); x.bezierCurveTo(-20, len * .36, -24, len * .2, -20, 2); x.bezierCurveTo(-16, -22, 6, -34, 20, -20); x.closePath();
      const g = x.createLinearGradient(-6, -26, 14, len * .8); g.addColorStop(0, dark ? tone(9, 20, 28, 92, 60, 62) : tone(20, 42, 52, 122, 88, 88)); g.addColorStop(.3, dark ? tone(10, 24, 32, 98, 64, 64) : tone(22, 48, 58, 136, 94, 88)); g.addColorStop(1, dark ? tone(15, 32, 42, 120, 80, 74) : tone(48, 86, 98, 226, 160, 124));
      x.fillStyle = g; x.fill(); if (!dark) { x.beginPath(); x.moveTo(33, 8); x.bezierCurveTo(44, 34, 33, len * .62, 3, len); x.strokeStyle = tone(150, 200, 212, 255, 222, 180, .45); x.lineWidth = 1.5; x.stroke(); } x.restore();
    };
    fin(.33, 128, Math.sin(t * .8 + .7) * .16 + .16, true);
    // Flukes: two blades seen at a slant, beating with the tail.
    const [tx, ty] = spine(1), [px, py] = spine(.93), ang = Math.atan2(py - ty, px - tx), beat = Math.cos(t * 1.15 - 2.6);
    x.save(); x.translate(tx, ty); x.rotate(ang);
    for (const s of [-1, 1]) {
      const w = s * (s < 0 ? 62 + beat * 12 : 40 - beat * 14);
      x.beginPath(); x.moveTo(34, s * 8); x.bezierCurveTo(12, s * 7, -12, w * .34, -34, w * .74); x.quadraticCurveTo(-48, w * .98, -68, w); x.bezierCurveTo(-60, w * .7, -44, w * .3, -27, s * 1.5); x.lineTo(-20, -s * 3); x.lineTo(34, -s * 3); x.closePath();
      const fg = x.createLinearGradient(30, 0, -66, 0); fg.addColorStop(0, tone(24, 50, 61, 142, 100, 92)); fg.addColorStop(1, s < 0 ? tone(46, 84, 96, 206, 146, 116) : tone(20, 42, 53, 122, 84, 80)); x.fillStyle = fg; x.fill();
    }
    x.restore();
    const body = new Path2D(); body.moveTo(...up[0]);
    for (let i = 1; i <= N; i++) body.lineTo(...up[i]); for (let i = N; i >= 0; i--) body.lineTo(...dn[i]); body.closePath();
    const g = x.createLinearGradient(0, -56, 0, 72); g.addColorStop(0, tone(62, 108, 120, 236, 172, 132)); g.addColorStop(.16, tone(33, 66, 79, 176, 122, 104)); g.addColorStop(.55, tone(14, 32, 42, 104, 74, 78)); g.addColorStop(.8, tone(24, 48, 58, 140, 100, 96)); g.addColorStop(1, tone(40, 72, 82, 196, 140, 118));
    x.fillStyle = g; x.fill(body);
    x.save(); x.clip(body); x.lineCap = 'round';
    // Throat pleats.
    for (let k = 0; k < 8; k++) { x.beginPath(); const v = .42 + k * .085; for (let u = .035 + k * .004; u < .5 - k * .012; u += .02) { const [a, b] = spine(u), y = b + prof(BOT, u) * v; u < .05 ? x.moveTo(a, y) : x.lineTo(a, y); } x.strokeStyle = tone(4, 14, 20, 74, 50, 58, .5); x.lineWidth = 1.7; x.stroke(); }
    // Mouth, sweeping down under the eye.
    x.beginPath(); for (let u = 0; u < .2; u += .012) { const [a, b] = spine(u), k = u / .2, y = b + 5 + 15 * Math.sin(k * 2.2) + 9 * k * k; u ? x.lineTo(a, y) : x.moveTo(a + 4, y); } x.strokeStyle = tone(3, 11, 17, 62, 42, 50, .85); x.lineWidth = 2.4; x.stroke();
    // The spark lights whatever part of the whale it passes.
    x.globalCompositeOperation = 'lighter'; x.restore();
    x.beginPath(); up.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.strokeStyle = tone(152, 204, 214, 255, 226, 184, .55); x.lineWidth = 1.8; x.stroke();
    // Eye: half asleep, opening as it wakes.
    { const [a, b] = spine(.175), ey = b + 12; x.fillStyle = tone(3, 9, 14, 40, 26, 34); x.beginPath(); x.ellipse(a, ey, 7.5, 5.8, .1, 0, TAU); x.fill();
      const o = clamp(.16 + eyeLid, 0, 1); x.fillStyle = `rgba(255,${200 + o * 30 | 0},${130 + o * 50 | 0},${.55 + o * .45})`; x.beginPath(); x.ellipse(a + .6, ey + .4, 4.6, 4.2 * o, .1, 0, TAU); x.fill(); x.fillStyle = '#10141a'; x.beginPath(); x.ellipse(a + 1.4, ey + .4, 1.7, Math.min(1.9, 4 * o), 0, 0, TAU); x.fill();
      x.strokeStyle = tone(110, 158, 168, 240, 190, 150, .4); x.lineWidth = 1.2; x.beginPath(); x.arc(a, ey + 3, 12, Math.PI * 1.18, Math.PI * 1.82); x.stroke(); }
    fin(.3, 158, Math.sin(t * .8) * .2, false);
    // Marks that wake one by one. This is the only record of what you brought.
    x.globalCompositeOperation = 'lighter';
    MARKS.forEach((m, i) => {
      const on = clamp(lit * MARKS.length - i, 0, 1), [a, b] = spine(m.u), y = b + (m.v < 0 ? prof(TOP, m.u) : prof(BOT, m.u)) * m.v, ripple = Math.exp(-(((pulse * 1.5 - .15) - m.u) ** 2) * 60) * (pulse > 0 ? 1 : 0);
      if (!on) { x.globalAlpha = .16; x.fillStyle = '#7fb2bd'; x.beginPath(); x.arc(a, y, 1.2 * m.r, 0, TAU); x.fill(); return; }
      const f = .62 + .16 * Math.sin(t * 1.6 + m.ph) + call * .2 + ripple * .9; glow(WARM, a, y, (11 + ripple * 9) * m.r, on * f);
    });
    x.restore(); x.globalAlpha = 1;
  }
  function zigzag(q, k) {
    let r = q.seed; const f = () => { r = (r * 9301 + 49297) % 233280; return r / 233280 - .5; }, pts = []; let bx = q.x + f() * 300, n = 15, top = q.y - 1100;
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([mix(bx, q.x, u) + (i < n ? f() * 90 : 0), mix(top, q.y, u)]); }
    x.lineJoin = 'round';
    for (const [w, c, a] of [[34, '#7f86ff', .13], [13, '#a5a9ff', .3], [5, '#dadcff', .8], [2.4, '#fff', 1]]) { x.globalAlpha = a * k; x.strokeStyle = c; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); }
  }
  // The tail is the light you have left. Its length is exact: full is TAIL, empty is nothing.
  const TAIL = 380;
  // The stretch of path between two distances behind the head.
  function behind(p, from, to) {
    const out = []; let a = p, run = 0;
    if (from <= 0) out.push({ x: p.x, y: p.y });
    for (let i = trail.length - 1; i >= 0 && run < to; i--) {
      const b = trail[i], l = Math.hypot(b.x - a.x, b.y - a.y); if (l < .01) continue; const at = d => ({ x: mix(a.x, b.x, (d - run) / l), y: mix(a.y, b.y, (d - run) / l) });
      if (run < from && run + l >= from) out.push(at(from)); if (run + l >= to) out.push(at(to)); else if (run + l > from) out.push({ x: b.x, y: b.y });
      run += l; a = b;
    }
    return out;
  }
  // One tapered shape, so the light never beads where pieces overlap.
  function ribbon(q, w0, w1, col, al) {
    const n = q.length; if (n < 2 || al <= 0) return; const L = [], R = [];
    for (let i = 0; i < n; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, w = mix(w0, w1, i / (n - 1)); L.push([q[i].x - dy / l * w, q[i].y + dx / l * w]); R.push([q[i].x + dy / l * w, q[i].y - dx / l * w]); }
    x.globalAlpha = Math.min(1, al); x.fillStyle = col; x.beginPath(); L.forEach((k, i) => i ? x.lineTo(...k) : x.moveTo(...k)); for (let i = n - 1; i >= 0; i--) x.lineTo(...R[i]); x.closePath(); x.fill();
  }
  return {
    reset() { had = null; gain.t = 0; torn = []; formUp = 0; trail = []; bits = []; flash = 0; dawn = 0; lit = 0; gone = 0; eyeLid = 0; hope = 0; calfUp = 0; calfHit = 0; calfAt = [0, CALF_Y]; },
    event(e, s) {
      if (e.k === 'mote') swell = Math.min(1, swell + (e.big ? 1 : .45));
      if (e.k === 'surge') for (let i = 0; i < 34; i++) { const a = i / 34 * TAU; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, l: .8, a: 0, g: 1 }); }
      if (e.k === 'stage') pulse = .001;
      if (e.k === 'mote') { for (let i = 0; i < (e.big ? 14 : 5); i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 130; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v + s.v.x * .4, vy: Math.sin(a) * v + s.v.y * .4, l: .5 + Math.random() * .3, a: 0 }); } }
      if (e.k === 'star') for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, l: .8, a: 0 }); }
      if (e.k === 'shield') { calfHit = 1; for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, v = 80 + Math.random() * 300; bits.push({ x: s.p.x, y: s.p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, a: 0 }); } }
      if (e.k === 'give') { pulse = .001; for (let i = 0; i < Math.min(26, 6 + e.value); i++) bits.push({ x: s.p.x, y: s.p.y, vx: (Math.random() - .5) * 240, vy: (Math.random() - .5) * 240, l: 1.1, a: 0, home: 1 }); }
      if (e.k === 'strike') { flash = 1; bolt = [e.x, e.y]; if (e.on) { kick.x = s.v.x * .05; kick.y = s.v.y * .05; for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, v = 100 + Math.random() * 380; bits.push({ x: s.p.x, y: s.p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: .9, a: 0 }); } } }
      if (e.k === 'fling') { kick.x = -s.v.x * .022; kick.y = -s.v.y * .022; }
    },
    draw(s, dt, o) {
      t += dt; const p = s.p, m = Math.min(W, H), end = o.phase === 'end', ease = r => 1 - Math.exp(-r * dt);
      st += (o.storm - st) * ease(.9); lit += (s.wake - lit) * ease(1.6); light += (s.light - light) * ease(6); flash *= Math.exp(-dt * 6.5); call += (o.voice - call) * ease(1.6);
      eyeLid += ((lit * .85 + (s.mode === 'dawn' ? .6 : s.mode === 'choice' || s.mode === 'free' ? .9 : 0)) - eyeLid) * ease(.8); if (pulse) { pulse += dt * .75; if (pulse > 1.2) pulse = 0; }
      dawn += ((s.mode === 'dawn' || s.mode === 'free' ? 1 : s.mode === 'choice' ? .34 - .3 * Math.max(0, s.lean) + .5 * Math.max(0, -s.lean) : s.night > 3 ? 0 : clamp((s.t - 226) / 40, 0, .3)) - dawn) * ease(s.mode === 'choice' ? 1.4 : .55); if (s.mode === 'lost') gone += dt;
      // Camera: sits near the whale in shelter, chases and widens when you let go.
      const pl = o.phase === 'title' ? 0 : s.place; quiet += ((pl === 2 ? 1 : 0) - quiet) * ease(.7); dark += ((pl === 3 && s.mode === 'play' ? 1 : s.mode === 'choice' ? .7 * Math.max(0, s.lean) : 0) - dark) * ease(s.mode === 'choice' ? 1.2 : .5);
      hope += ((o.phase === 'title' ? .3 : s.mode === 'choice' ? 1.15 - .8 * Math.max(0, s.lean) : s.night > 3 ? .35 : .16 + .84 * (s.t / C.DUR) ** 2.4) - hope) * ease(1.2); calfHit *= Math.exp(-dt * 2); swell *= Math.exp(-dt * 4); surge += ((s.surge > 0 ? 1 : 0) - surge) * ease(6); awake += ((s.stage >= 3 ? 1 : 0) - awake) * ease(.8);
      flow += dt * (.045 + st * .16);
      // Distant sheet lightning: slow swells, never closer than 2.6 s apart, off for reduced motion.
      sheetT -= dt; sheetAge += dt; if (sheetT <= 0 && st > .25 && !calm) { sheetT = 2.6 + Math.random() * (7 - st * 4); sheetAge = 0; sheetAt = [cam.x + (Math.random() - .5) * 1100, cam.y - 150 - Math.random() * 500]; o.thunder?.(st); }
      sheet = Math.min(1, sheetAge / .09) * Math.exp(-sheetAge * 2.6) * (.75 + .25 * Math.sin(sheetAge * 34)) * (.35 + st * .65);
      const near = m / 700, far = near * .58, d = s.dist, wantZ = o.phase === 'title' ? near * .92 : s.mode === 'dawn' ? near * .8 : s.mode === 'free' ? near * .72 : s.mode === 'choice' ? near * .86 : s.mode === 'lost' ? near * .75 : s.tucked ? near : clamp(m / (640 + d * .8), far, near);
      cam.z ||= wantZ; cam.z += (wantZ - cam.z) * ease(s.tucked ? 1.5 : 2.4);
      const k = s.mode === 'free' ? clamp(1 - (s.ct - 5) / 5, 0, 1) * .5 : end ? 0 : s.tucked ? .14 : .56, look = s.tucked || end ? 0 : .16; cam.x += (p.x * k + s.v.x * look - cam.x) * ease(s.tucked ? 2 : 3.6); cam.y += (p.y * k + s.v.y * look + (o.phase === 'title' ? 0 : 0) - cam.y) * ease(s.tucked ? 2 : 3.6);
      const hx = W / 2 / cam.z - 70 / cam.z * .8, hy = H / 2 / cam.z - 70 / cam.z * .8; if (!end) { cam.x = clamp(cam.x, p.x - hx, p.x + hx); cam.y = clamp(cam.y, p.y - hy, p.y + hy); }
      kick.x *= Math.exp(-dt * 9); kick.y *= Math.exp(-dt * 9); const kk = calm ? 0 : 1, cx = cam.x + kick.x * kk, cy = cam.y + kick.y * kk, z = cam.z;
      const spark = s.mode === 'lost' ? Math.max(0, 1 - gone) * .25 : .3 + light * .9;
      sky?.({ res: [skyCv.width, skyCv.height], cam: [cx, cy], spark: [p.x, p.y], bolt, sheetAt, sheet, flow, px: W / skyCv.width / z, t, storm: st, dawn, light: spark, flash, wake: lit * (.8 + call * .5) + awake * dark * 2.2, calm: calm ? 1 : 0, quiet, dark: dark * (1 - .45 * awake), hope });
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
      if (!sky) { const g = x.createLinearGradient(0, 0, 0, cv.height), c = (a, b) => `rgb(${a.map((v, i) => mix(v, b[i], dawn) | 0)})`; g.addColorStop(0, c([9, 25, 34], [58, 84, 124])); g.addColorStop(1, c([4, 10, 17], [246, 150, 90])); x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height); } x.setTransform(D * z, 0, 0, D * z, D * (W / 2 - cx * z), D * (H / 2 - cy * z));

      // Fully awake, its glow holds back the last dark.
      if (awake * dark > .02) { x.globalCompositeOperation = 'lighter'; glow(WARM, 0, s.whaleY, 760, awake * dark * .42); x.globalCompositeOperation = 'source-over'; }
      whale(s.whaleY);
      if (s.song < 2.2 && !end) { const u = s.song / 2.2; x.strokeStyle = '#ffe0ac'; for (const k of [0, 46, 92]) { const R = s.song * 620 - k; if (R > 150) { x.globalAlpha = (1 - u) * (.34 - k * .0025); x.lineWidth = 3; x.beginPath(); x.ellipse(0, s.whaleY, R, R * .94, 0, 0, TAU); x.stroke(); } } }
      x.globalCompositeOperation = 'lighter';
      // The spark's light falls on the whale's side.
      if (d < 480) glow(WARM, p.x * .86, p.y * .8, 150, .20 * spark * (1 - d / 480));

      // The calf: stars first, then something alive.
      const join = (pts, a, w) => { x.strokeStyle = '#bfe6ff'; x.lineWidth = w; x.globalAlpha = a; x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.closePath(); x.stroke(); };
      if (!s.calf && s.night === 2) for (const q of s.stars) { if (end) break;
        // Her song, star by star: only the next note is bright.
        const y = q.y + Math.sin(t * .7 + q.i) * 3, on = q.i === s.next, w = s.stars[q.i + 1]; if (q.lit && w?.lit) { x.globalAlpha = .75; x.strokeStyle = '#cfeaff'; x.lineWidth = 2; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(w.x, w.y); x.stroke(); }
        glow(COLD, q.x, y, q.lit ? 46 : on ? 58 + 10 * Math.sin(t * 4) : 18, q.lit || on ? 1 : .5); if (on) { x.strokeStyle = '#d8ecff'; x.lineWidth = 2; for (const k of [0, .5]) { const u = (t * .7 + k) % 1; x.globalAlpha = (1 - u) * .7; x.beginPath(); x.arc(q.x, y, 26 + u * 60, 0, TAU); x.stroke(); } }
      } else if (!s.calf && s.night === 3) { let n = 0; const all = s.stars.filter(q => q.lit).length; for (const q of s.stars) { if (end || s.form) break;
        // These do not make a calf of their own. They come to you.
        if (q.lit) { q.u = Math.min(1, (q.u || 0) + dt * .9); const a = t * 1.3 + n++ / all * TAU, e = q.u * q.u * (3 - 2 * q.u); glow(COLD, mix(q.x, p.x + Math.cos(a) * 62, e), mix(q.y, p.y + Math.sin(a) * 62, e), 30, 1); continue; }
        const y = q.y + Math.sin(t * .7 + q.i) * 3; glow(COLD, q.x, y, 34 + 5 * Math.sin(t * 2.2 + q.i * 2), .9); x.globalAlpha = .35; x.strokeStyle = '#d8ecff'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(q.x, y); x.lineTo(mix(q.x, p.x, .16), mix(y, p.y, .16)); x.stroke(); }
      } else if (!s.calf) for (const q of s.stars) {
        const nx = s.stars[(q.i + 1) % s.stars.length], y = q.y + Math.sin(t * .7 + q.i) * 3, tw = 1 + .18 * Math.sin(t * 2.2 + q.i * 2); if (end) break;
        if (q.lit && nx.lit) { x.globalAlpha = .75; x.strokeStyle = '#cfeaff'; x.lineWidth = 2; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(nx.x, nx.y); x.stroke(); }
        glow(COLD, q.x, y, (q.lit ? 46 : 30) * tw, q.lit ? 1 : .85); if (!q.lit) { x.globalAlpha = .3 + .2 * Math.sin(t * 2.2 + q.i); x.strokeStyle = '#d8ecff'; x.lineWidth = 1.3; x.beginPath(); x.arc(q.x, y, 30 + 4 * Math.sin(t * 1.6 + q.i), 0, TAU); x.stroke(); }
      } else {
        calfUp += (1 - calfUp) * ease(.55); const gx = -40 + Math.sin(t * .37) * 60, gy = s.whaleY - 255 + Math.sin(t * .6) * 16; calfAt[0] += (gx - calfAt[0]) * ease(.8) * calfUp; calfAt[1] += (gy - calfAt[1]) * ease(.8) * calfUp;
        const sc = mix(1, .5, calfUp), pts = CALF.map(([a, b]) => [calfAt[0] + a * sc, calfAt[1] + b * sc + Math.sin(t * 2 + a * .011) * (210 - a) * .055 * calfUp]), on = s.calf.shield ? 1 : .45;
        x.globalAlpha = (.10 + calfHit * .5) * on; x.fillStyle = '#9fd4ff'; x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.closePath(); x.fill(); join(pts, (.7 + calfHit * .3) * on, 2 + calfHit * 4); pts.forEach(q => glow(COLD, ...q, 24 + calfHit * 30, .9 * on)); glow(WARM, mix(pts[0][0], pts[1][0], .45), pts[0][1] - 8 * sc, 13, .9);
      }
      // The third night: the shape around the light. It turns with you, and its tail beats like hers.
      if (s.form && s.mode !== 'lost') {
        formUp += (1 - formUp) * ease(.8); let da = ((Math.atan2(s.v.y, s.v.x) - face + Math.PI * 3) % TAU) - Math.PI; face += da * ease(7); const flip = Math.cos(face) < 0 ? -1 : 1, cs = Math.cos(face), sn = Math.sin(face), sc = mix(1.5, .4, formUp), on = (s.form.shield ? 1 : .55) * formUp;
        const pts = CALF.map(([a, b]) => { const w = Math.sin(t * 3.2 + a * .012) * (210 - a) * .10, X = (a - 90) * sc, Y = (b * flip + w) * sc; return [p.x + X * cs - Y * sn, p.y + X * sn + Y * cs]; });
        x.globalAlpha = (.12 + calfHit * .5) * on; x.fillStyle = '#ffdca6'; x.beginPath(); pts.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.closePath(); x.fill(); join(pts, (.75 + calfHit * .25) * on, 2 + calfHit * 4); pts.forEach(q => glow(COLD, ...q, 20 + calfHit * 26, .9 * on));
      }
      // The second night: a place in the dark where someone else is singing.
      if (s.lost && !end) { const q = s.lost;
        if (!q.found && q.age > 5) { const up = clamp((q.age - 5) / 3, 0, 1); glow(COLD, q.x, q.y, 74 + 14 * Math.sin(t * 1.7), .75 * up); x.strokeStyle = '#cfe2ff'; x.lineWidth = 2; for (const k of [0, .33, .66]) { const u = (t * .22 + k) % 1; x.globalAlpha = (1 - u) * .5 * up; x.beginPath(); x.arc(q.x, q.y, 30 + u * 230, 0, TAU); x.stroke(); } }
        // What the storm took, for a moment, swimming away.
        if (q.found && q.age < 7) { const u = q.age / 7, al = Math.min(1, q.age * 1.4) * (1 - u), pts = CALF.map(([a, b]) => [q.x + u * 260 + a * .62, q.y - u * 120 + b * .62 + Math.sin(t * 2 + a * .011) * (210 - a) * .04]); join(pts, al, 2.5); pts.forEach(k => glow(COLD, ...k, 30, al)); glow(COLD, q.x + u * 260, q.y - u * 120, 190, al * .35); }
      }
      // Staying: her light closes around you both.
      if (s.mode === 'choice' && s.lean > 0) glow(WARM, 0, s.whaleY, mix(760, 430, s.lean), s.lean * .75);
      // In the last dark, only what is near your own light can be seen. Lightning shows the rest.
      const seen = (q, big) => mix(1, clamp(1.25 - Math.hypot(q.x - p.x, q.y - p.y) / 400 + flash * 1.2, Math.max(big ? .3 : .07, awake * clamp(1.5 - Math.hypot(q.x, q.y) / 900, 0, 1)), 1), dark);
      for (const q of s.motes) { const a = clamp(q.age / .5, 0, 1) * clamp((15 - q.age) / 2, 0, 1) * seen(q, q.big), tw = 1 + .16 * Math.sin(t * 3 + q.ph), y = q.y + Math.sin(t * 1.3 + q.ph) * 4; if (end) break;
        if (!q.big) { glow(WARM, q.x, y, 23 * tw, a * .95); continue; }
        glow(GREAT, q.x, y, 74 * tw, a); x.globalAlpha = a * .8; x.strokeStyle = '#a8ffe6'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < 8; i++) { const h = i / 8 * TAU + t * .5, r0 = 24, r1 = i % 2 ? 34 : 46; x.moveTo(q.x + Math.cos(h) * r0, y + Math.sin(h) * r0); x.lineTo(q.x + Math.cos(h) * r1 * tw, y + Math.sin(h) * r1 * tw); } x.stroke(); }

      for (const q of s.strikes) {
        if (q.age < 0) continue;
        if (q.age < C.WARN) { const u = q.age / C.WARN; glow(COLD, q.x, q.y, C.STRIKE_R * 1.5, .1 + u * u * .4);
          x.globalAlpha = .35 + u * .6; x.strokeStyle = '#dfe1ff'; x.lineWidth = 2.5; x.beginPath(); x.arc(q.x, q.y, C.STRIKE_R, 0, TAU); x.stroke(); x.lineWidth = 2 + u * 3; x.beginPath(); x.arc(q.x, q.y, C.STRIKE_R * (1 + (1 - u) * 1.5), 0, TAU); x.globalAlpha = u * .6; x.stroke(); }
        else { const k = Math.exp(-(q.age - C.WARN) * 4.5); zigzag(q, k); glow(COLD, q.x, q.y, C.STRIKE_R * 1.7, k); }
      }
      if (dt) { for (const q of trail) q.x -= C.FLOW * .3 * dt; const q = trail.at(-1); if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 5) trail.push({ x: p.x, y: p.y }); while (trail.length > 170) trail.shift(); }
      if (had === null) { had = s.light; shown = s.light; } const dl = s.light - had; gain.t -= dt;
      if (dl > .01) { if (gain.t <= 0) { gain.from = had; gain.big = false; } gain.t = 1; gain.run = 0; gain.big ||= dl > .05; }
      if (dl < -.1) { const w = 3 + had * 5; torn.push({ t: 0, w, q: behind(p, Math.max(0, s.light) * TAIL, had * TAIL).map((k, i) => ({ ...k, vx: -34 + Math.sin(i * .35) * 9, vy: 30 + Math.sin(i * .22) * 16 })) }); gain.t = 0; shown = s.light; }
      had = s.light; shown += (s.light - shown) * ease(shown < s.light ? 7 : 20);
      if (s.mode !== 'lost' && trail.length > 1) {
        const len = clamp(shown, 0, 1) * TAIL, weak = clamp((.32 - shown) / .12, 0, 1), beat = weak ? .75 + .25 * Math.sin(t * 9) : 1, body = behind(p, 0, len), w = 3 + shown * 5;
        if (o.phase === 'play' && s.mode === 'play') ribbon(behind(p, len, TAIL), .9, .9, '#ffe2b0', .2); // where a full tail would reach
        const col = `rgb(255,${mix(188, 96, weak) | 0},${mix(104, 48, weak) | 0})`; ribbon(body, w * 2.6, w * .9, col, .16 * beat); ribbon(body, w, w * .42, col, .85 * beat);
        const tip = body.at(-1); if (o.phase === 'play') glow(WARM, tip.x, tip.y, 15, .9 * beat);
        // What you just gained: a pulse runs down the tail and the new end shines.
        if (gain.t > 0) { gain.run = (gain.run || 0) + dt * 1.9; const c = gain.big ? '#8dffe0' : '#ffffff'; ribbon(behind(p, Math.min(gain.from, shown) * TAIL, len), w * .75, w * .75, c, gain.t * 1.4); const k = behind(p, 0, Math.min(1, gain.run) * len).at(-1); glow(gain.big ? GREAT : WARM, k.x, k.y, gain.big ? 46 : 30, clamp(1.3 - gain.run, 0, 1)); }
      }
      // What lightning took: torn off where it was, red, falling away.
      for (let i = torn.length - 1; i >= 0; i--) { const k = torn[i]; k.t += dt; if (k.t > 1.7) { torn.splice(i, 1); continue; } for (const q of k.q) { q.x += q.vx * dt; q.y += q.vy * dt; } const u = k.t / 1.7; ribbon(k.q, k.w * 1.9, k.w * 1.2, '#ff3148', .3 * (1 - u)); ribbon(k.q, k.w * .8, k.w * .5, '#ff5a63', 1 - u); }
      // What you carry circles you until it is home, or lightning takes it.
      if (!end) for (let i = 0, n = Math.min(12, Math.ceil(s.carried / 2.5)); i < n; i++) { const a = t * 2.4 + i / n * TAU, R = 34 + 5 * Math.sin(t * 3 + i * 2); glow(WARM, p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, 11, .95); }
      if (surge > .02 && !end) { glow(GREAT, p.x, p.y, 130, surge * .7); x.globalAlpha = surge * .35; x.strokeStyle = '#a8ffe6'; x.lineWidth = 2; x.beginPath(); x.arc(p.x, p.y, 360 * (1 - (t * 1.4 % 1)), 0, TAU); x.stroke(); }
      if (s.homing && !end) { const mx = p.x * .5 - s.v.y * .12, my = (p.y + s.whaleY) * .5 + s.v.x * .12; x.globalAlpha = .4; x.strokeStyle = '#ffd9a0'; x.lineWidth = 1.6 / z * .7; x.beginPath(); x.moveTo(p.x, p.y); x.quadraticCurveTo(mx, my, clamp(p.x * .5, -200, 200), s.whaleY + clamp(p.y * .2, -36, 40)); x.stroke(); }
      if (s.tucked && o.phase === 'play' && s.mode === 'play') { const l = launch(s); for (let i = 1; i <= 7; i++) glow(WARM, p.x + l.x * (48 + i * 21), p.y + l.y * (48 + i * 21), 8.5 - i * .6, .62 * (1 - i / 8.5)); }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.a += dt; if (b.a > b.l) { bits.splice(i, 1); continue; } if (b.home) { b.vx += (0 - b.x) * 9 * dt; b.vy += (s.whaleY - b.y) * 9 * dt; } b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 1.5 * dt; b.vy *= 1 - 1.5 * dt; glow(b.g ? GREAT : WARM, b.x, b.y, b.g ? 16 : 10, (1 - b.a / b.l) * .9); }
      const low = light < .3 && o.phase === 'play' ? .75 + .25 * Math.sin(t * (14 - light * 25)) : 1; if (s.mode !== 'lost' || gone < 1) { glow(WARM, p.x, p.y, (44 + light * 78 + swell * 46) * low, .9 * Math.min(1, .45 + spark)); glow(WARM, p.x, p.y, 13 + light * 17 + swell * 9, 1); }
      x.globalCompositeOperation = 'source-over';

      // Screen space: rain, and a glow at the edge where the whale is.
      x.setTransform(D, 0, 0, D, 0, 0); 
      // Mist torn off the clouds, passing in front of everything. This is what hides the way home.
      const fog = clamp((st - .15) * 1.2, 0, 1) * (1 - dawn) * (s.tucked ? .45 : 1);
      while (wisps.length < 11) wisps.push({ x: Math.random() * 2 - .5, y: Math.random(), r: .28 + Math.random() * .4, v: .16 + Math.random() * .3 });
      if (fog > .02) for (const q of wisps) { q.x -= q.v * dt * (.35 + st * 1.5) + (cam.vx || 0) * dt * .0011; q.y -= (cam.vy || 0) * dt * .0009; if (q.x < -.7) { q.x = 1.6; q.y = Math.random(); } if (q.x > 1.9) q.x = -.6; if (q.y < -.4) q.y += 1.8; if (q.y > 1.4) q.y -= 1.8; const r = q.r * Math.max(W, H) * .55; x.globalAlpha = fog * .34; x.drawImage(MIST, q.x * W - r * 1.7, q.y * H - r * .5, r * 3.4, r); }
      cam.vx = s.v.x; cam.vy = s.v.y;
      const rain = st * (s.tucked ? .4 : 1) * (1 - .75 * dark) * (1 - dawn);
      if (rain > .05) { while (rainD.length < 170) rainD.push([Math.random(), Math.random(), .55 + Math.random() * .75]);
        const slant = .3 + st * .75, HH = H + 120, WW = W + 120; x.strokeStyle = '#b9dbe2'; x.lineCap = 'butt';
        for (const near of [0, 1]) { x.globalAlpha = (near ? .3 : .15) * (.4 + rain * .6); x.lineWidth = near ? 1.5 : .9; x.beginPath(); for (let i = near; i < rainD.length * rain; i += 2) { const q = rainD[i], v = q[2] * (near ? 1500 : 950), l = v * .024; const yy = (((q[1] * HH + t * v - cy * z * .7) % HH) + HH) % HH - 60, xx = (((q[0] * WW - t * v * slant - cx * z * .7) % WW) + WW) % WW - 60; x.moveTo(xx, yy); x.lineTo(xx + l * slant, yy - l); } x.stroke(); } }
      const sx = W / 2 - cx * z, sy = H / 2 + (s.whaleY - cy) * z, off = Math.max(-sx - 60, sx - W - 60, -sy - 20, sy - H - 20);
      if (off > 0 && o.phase === 'play') { x.globalCompositeOperation = 'lighter'; const ex = clamp(sx, 0, W), ey = clamp(sy, 0, H); glow(WARM, ex, ey, 95 + call * 45, clamp(off / 80, 0, 1) * (.55 + call * .4)); x.globalCompositeOperation = 'source-over'; }
      if (s.lost && !s.lost.found && s.lost.age > 5 && o.phase === 'play') { const lx = W / 2 + (s.lost.x - cx) * z, ly = H / 2 + (s.lost.y - cy) * z, away = Math.max(-lx, lx - W, -ly, ly - H); if (away > 0) { x.globalCompositeOperation = 'lighter'; glow(COLD, clamp(lx, 0, W), clamp(ly, 0, H), 80 + 26 * Math.sin(t * 1.7), clamp(away / 60, 0, 1) * .8); x.globalCompositeOperation = 'source-over'; } }
      if (s.mode === 'lost') { x.globalAlpha = clamp(gone / 2.5, 0, .72); x.fillStyle = '#03070b'; x.fillRect(0, 0, W, H); }
      x.globalAlpha = 1;
    },
  };
}
