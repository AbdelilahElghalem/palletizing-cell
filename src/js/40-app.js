import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import DATA from '../data/geometry.json';
import * as Logic from './10-logic.js';
import * as Live from './20-live.js';
import * as Air from './30-air.js';
const { META: K, BLOB } = DATA;
const $ = s => document.querySelector(s), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = s => s * s * (3 - 2 * s), RAD = Math.PI / 180;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- unpack ---------- */
async function unpack() {
  const b = Uint8Array.from(atob(BLOB), c => c.charCodeAt(0));
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#171a1e'); scene.fog = new THREE.Fog('#171a1e', 11000, 26000);
const cam = new THREE.PerspectiveCamera(32, 1, 60, 60000); cam.up.set(0, 0, 1);
const ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * .495; ctl.minDistance = 900; ctl.maxDistance = 15000;
scene.add(new THREE.HemisphereLight('#e8eef6', '#3a3632', 1.5));
const key = new THREE.DirectionalLight('#fff4e2', 2.6); key.position.set(4200, -5200, 7600); key.target.position.set(500, -300, 600); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4500, right: 4500, top: 4500, bottom: -4500, near: 500, far: 18000 }); key.shadow.bias = -.0006; key.shadow.normalBias = 6;
const rim = new THREE.DirectionalLight('#9db8dc', 1.1); rim.position.set(-5000, 4000, 3500); scene.add(key, key.target, rim);
const floor = new THREE.Mesh(new THREE.CircleGeometry(30000, 64), new THREE.MeshStandardMaterial({ color: '#23272c', roughness: .95 })); floor.position.z = -3; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(24000, 48, '#3b4149', '#2c3137'); grid.rotation.x = Math.PI / 2; grid.position.z = -1; scene.add(grid);

let PALC;
function build(buf, g, mat) {
  const n = g.p[1] / 3, q = new Uint16Array(buf, g.p[0], g.p[1]), pos = new Float32Array(g.p[1]);
  for (let i = 0; i < q.length; i++) pos[i] = q[i] * g.s + g.o[i % 3];
  const ci = new Uint8Array(buf, g.c[0], n), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(PALC[ci[i]], i * 3);
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3));
  G.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, g.n[0], g.n[1]), 3, true)); G.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, g.i[0], g.i[1]), 1));
  let E = null;
  if (g.e) { const e = new Uint16Array(buf, g.e[0], g.e[1]), p = new Float32Array(g.e[1]); for (let i = 0; i < e.length; i++) p[i] = e[i] * g.s + g.o[i % 3]; E = new THREE.BufferGeometry(); E.setAttribute('position', new THREE.BufferAttribute(p, 3)); }
  return { G, E };
}
const newMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58, metalness: .08, side: THREE.DoubleSide });
const lineMat = () => new THREE.LineBasicMaterial({ color: '#0b0d0f', transparent: true, opacity: .42 });
function obj(geo, m, l) { const o = new THREE.Group(), a = new THREE.Mesh(geo.G, m); a.castShadow = a.receiveShadow = true; o.add(a); if (geo.E) o.add(new THREE.LineSegments(geo.E, l)); o.matrixAutoUpdate = false; scene.add(o); return o; }

/* ---------- schedule, the same as the design's joints ---------- */
const Q = Object.fromEntries(K.joints.map((j, i) => [j.name, i]));
const val = Logic.motion(K), boxY = Logic.conveyor(K);
const _o = new THREE.Vector3(), _u = new THREE.Vector3(), _a = new THREE.Matrix4(), _b = new THREE.Matrix4();
function delta(j, v) { _u.fromArray(j.u); const q = v - j.q0; if (j.slides) return new THREE.Matrix4().makeTranslation(_u.x * q, _u.y * q, _u.z * q);
  _o.fromArray(j.o); return new THREE.Matrix4().makeTranslation(_o.x, _o.y, _o.z).multiply(_a.makeRotationAxis(_u, q * RAD)).multiply(_b.makeTranslation(-_o.x, -_o.y, -_o.z)); }
const at = (x, y, z, a) => new THREE.Matrix4().makeRotationZ(a * RAD).setPosition(x, y, z);

let lamp = [], groups = [], boxes = [], pallets = [], tcp = { x: 0, y: 0, z: 0 };
const ASM = ['base', 'column', 'lift', 'inner', 'outer', 'grip', 'infeed', 'out', 'mag'], ROBOT = ASM.slice(0, 6);
function setJoints(g, explode) {
  const q = K.joints.map(j => j.q0);
  q[Q.column_turn] = g.T; q[Q.pinion_turn] = K.joints[Q.pinion_turn].q0 - 5.55555556 * (g.T - K.joints[Q.column_turn].q0); q[Q.carriage_lift] = g.L; q[Q.weight_drop] = -g.L;
  q[Q.elbow_turn] = g.E; q[Q.wrist_turn] = g.W; q[Q.clamp_close] = q[Q.clamp_follow] = g.C; q[Q.pallet_clamp_swing] = q[Q.pallet_clamp_follow] = g.S; q[Q.stopper_drop] = g.X;
  const D = K.joints.map((j, i) => delta(j, q[i]));
  for (const r of groups) { const m = new THREE.Matrix4(); for (const k of r.chain) m.multiply(D[k]); const e = explode && explode[r.asm]; if (e) m.premultiply(_a.makeTranslation(e[0], e[1], e[2])); r.o.matrix.copy(m); }
  const a1 = (g.T - 90) * RAD, a2 = a1 + g.E * RAD; tcp = { x: 800 * Math.cos(a1) + 850 * Math.cos(a2), y: 800 * Math.sin(a1) + 850 * Math.sin(a2), z: g.L + 340, phi: g.T + g.E + g.W, ex: 800 * Math.cos(a1), ey: 800 * Math.sin(a1) };
}
function station(t) {
  const g = {}; for (const k of 'TEWLCSX') g[k] = val(k, t); setJoints(g);
  let so = 0; if (t > K.OUT[0]) so = 1400 * sm(clamp((t - K.OUT[0]) / K.OUT[1], 0, 1));
  let moving = false, placed = 0;
  for (let b = 0; b < K.nb; b++) { const p = K.place[b], o = boxes[b]; o.visible = true;
    if (p && t >= p[2]) { placed++; o.matrix.copy(at(p[3][0], p[3][1] + so, p[3][2], 90)); }
    else if (p && t >= p[1]) o.matrix.copy(at(tcp.x, tcp.y, tcp.z, tcp.phi));
    else { const [y, on, mv] = boxY(b, t); moving ||= mv; const w = clamp((y + 2420) / 260, 0, 1), s = b % 2 ? -1 : 1; o.visible = on; o.matrix.copy(at(s * (22 + 9 * (b % 3)) * (1 - w), y, 1035.5, s * (2 + b % 3) * (1 - w))); } }
  const [tg, td] = K.PAL[0];
  pallets.forEach((o, n) => { if (n < 7 || t < tg) o.matrix.copy(at(0, 1500, 210 + 144 * n, 0)); else if (t < td) o.matrix.copy(at(tcp.x, tcp.y, tcp.z - 144 - (t < tg + .05 || t > td - .05 ? 6 : 20), tcp.phi)); else o.matrix.copy(at(1350, so, 200, 0)); });
  return { g, placed, moving, so, tg };
}

/* ---------- part 1 ---------- */
const BEATS = [
  { h: 'SCARA-type palletizing robot', p: 'It folds its arm flat like a SCARA, but the whole arm rides up and down on the column. That suits heavy boxes and tall stacks.', f: [['Axes', '4, RPRR'], ['Height', '2.8 m'], ['Reach', '1650 mm']], on: null, x: 0, v: [[4700, -3900, 2700], [560, 0, 1330]] },
  { h: 'Five assemblies', p: 'From the floor up to the gripper. Each joint moves everything that comes after it.', f: [], on: null, x: 1, v: [[6300, -7600, 3900], [1330, 0, 1560]] },
  { n: 1, h: 'Base and slewing ring', p: 'Bolted to the floor with eight anchors. A small gear drives the big ring and turns the whole robot.', f: [['Joint', 'J1, turns']], on: ['base'], x: 1, v: [[2500, -2800, 1650], [150, 0, 260]] },
  { n: 2, h: 'Column and lift', p: 'Two toothed belts pull the arm up while a counterweight goes down inside the column, so the motor works less.', f: [['Joint', 'J2, up and down'], ['Travel', '1300 mm'], ['Counterweight', '150 kg']], on: ['lift', 'column'], ghost: 'column', x: 1, v: [[3700, -4500, 3000], [330, 0, 1880]] },
  { n: 3, h: 'Inner arm', p: 'A closed aluminium box. It replaced a 76 kg steel arm after the strength test in Ansys.', f: [['Length', '800 mm'], ['Weight', '26 kg'], ['Material', '6082-T6']], on: ['inner'], x: 1, v: [[2600, -3000, 2950], [1130, 0, 2060]] },
  { n: 4, h: 'Elbow and outer arm', p: 'A cycloidal gearbox folds the arm. The motor sits on top of the joint, out of the way of the boxes.', f: [['Joint', 'J3, folds'], ['Length', '850 mm']], on: ['outer'], x: 1, v: [[3700, -3300, 3150], [2010, 60, 2000]] },
  { n: 5, h: 'Wrist and gripper', p: 'Six suction cups lift the box and two side plates hold it. The red clamps swing down to carry empty pallets.', f: [['Joint', 'J4, turns'], ['Box', '12 kg, one at a time'], ['Pallet', 'up to 30 kg']], on: ['grip'], x: 1, v: [[4250, -2300, 1800], [2800, 170, 1290]] },
  { h: 'Back together', p: 'Everything the lift carries weighs about 177 kg. Next, see it work.', f: [], on: null, x: 0, v: [[4700, -3900, 2700], [560, 0, 1330]], end: true }];
const EX = { base: [0, 0, 0], column: [0, 0, 420], lift: [0, 0, 420], inner: [480, 0, 420], outer: [860, 0, 420], grip: [1260, 0, 20] };
const TAGS = [['Base and slewing ring', 0, 0, 470], ['Column and lift', 0, 0, 3340], ['Inner arm', 860, 0, 2660], ['Elbow and outer arm', 1700, 60, 2860], ['Wrist and gripper', 2850, 330, 1980]];
const HOLD = { T: 90, E: 22, W: -22, L: 1050, C: 12, S: 120, X: 0 };
let beat = 0, beatT = 0, ex = 0, auto = !still, demo = 0;

/* ---------- camera ---------- */
const VIEWS = { overview: [[7000, -5750, 4050], [680, 60, 900]], boxes: [[1650, -2700, 2250], [0, -1450, 800]], pallet: [[4300, -2500, 2300], [1350, 200, 650]], top: [[600, -60, 9300], [600, -50, 0]] };
let view = 'overview', fly = null;
function goTo(p, l, d = 1.5) { fly = { p0: cam.position.clone(), l0: ctl.target.clone(), p1: new THREE.Vector3(...p), l1: new THREE.Vector3(...l), t: 0, d: still ? .001 : d }; }
const fit = (p, l) => { const a = cam.aspect, m = part === 1 ? 1.5 : 1.25, k = a < m ? clamp(m / a, 1, 2.4) : 1; return p.map((x, i) => l[i] + (x - l[i]) * k); };
ctl.addEventListener('start', () => { if (view === 'air') return; fly = null; if (part === 2) { view = 'free'; marks(); } else { auto = false; marks(); } });

/* ---------- interface ---------- */
let part = 1, time = 0, play = !still, speed = 1;
const PROG = Live.program(K);
const NOW = { boxes: ['Boxes roll in, the guides center them', 'Stopper up, the next boxes wait', 'Stopper down, one box passes'], pallet: ['Waiting for an empty pallet', '', 'Full, rolling to the exit', 'Full pallet at the exit'] };
$('#map').innerHTML = [2, 1, 0].map(l => `<div class="lay"><span>Layer ${l + 1}</span><div>${[4, 2, 0].map(r => [1, 0].map(c => `<i data-k="${l * 6 + r + c}"></i>`).join('')).join('')}</div></div>`).join('');
const cells = [...document.querySelectorAll('#map i')];
const say = (e, x) => { if (e.textContent !== x) e.textContent = x; };
const jump = t => { time = t; };
function hud(t, s) {
  const sg = Live.signals(K, t, s, val, boxes), [, td] = K.PAL[0], up = sg.stopper;
  say($('#nboxes'), NOW.boxes[up ? 1 : t < K.marks.stop ? 0 : 2]); say($('#npallet'), t >= td && t < K.OUT[0] ? `Filling, ${s.placed} of 18 boxes` : NOW.pallet[t < td ? 0 : t < K.OUT[0] + K.OUT[1] ? 2 : 3]);
  const trail = []; for (let i = 14; i >= 0; i--) { const u = Math.max(0, t - i * .09), a = (val('T', u) - 90) * RAD, b = a + val('E', u) * RAD; trail.push([800 * Math.cos(a) + 850 * Math.cos(b), 800 * Math.sin(a) + 850 * Math.sin(b)]); }
  Live.drawMap(t, s, sg, tcp, boxes, pallets[7], trail); Live.drawProgram(PROG, t, jump);
  const qj = u => [val('T', u) - 90, val('L', u), val('E', u), val('W', u)]; Live.drawJoints(qj(t), qj(Math.max(0, t - .6)), tcp);
  if (wasAir) Air.draw(K, t, val);
  lamp.forEach((f, i) => f(true, sg[Live.SENSORS[i].id]));
  const h = K.place.findIndex(p => t >= p[1] && t < p[2]); cells.forEach(c => { const n = +c.dataset.k, k = n < s.placed ? 'in' : n === h ? 'next' : ''; if (c.className !== k) c.className = k; });
  $('#scrub').value = t; $('#clock').textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
}
let wasAir = false;
function marks() {
  document.body.dataset.part = part; const air = part === 2 && view === 'air'; if (document.body.classList.toggle('air', air) !== wasAir) { wasAir = air; size(); } ctl.enabled = !air; $('#p1').setAttribute('aria-pressed', part === 1); $('#p2').setAttribute('aria-pressed', part === 2);
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view)); document.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === speed));
  $('#play').textContent = play ? 'Pause' : 'Play'; $('#auto').textContent = auto ? 'Pause' : 'Play'; [...$('#dots').children].forEach((d, i) => d.setAttribute('aria-current', i === beat));
}
function show(i) {
  beat = clamp(i, 0, BEATS.length - 1); beatT = 0; const b = BEATS[beat]; $('#num').textContent = b.n ? `${b.n} of 5` : ''; $('#h').textContent = b.h; $('#p').textContent = b.p;
  $('#facts').innerHTML = b.f.map(([a, c]) => `<div><dt>${a}</dt><dd>${c}</dd></div>`).join(''); $('#next').textContent = b.end ? 'See the station work' : 'Next'; $('#back').disabled = beat === 0; goTo(fit(...b.v), b.v[1], 1.7); marks();
}
function setPart(n) { part = n; $('#seq').scrollTop = 0; if (n === 1) { ctl.maxPolarAngle = Math.PI * .6; marks(); show(0); } else { ctl.maxPolarAngle = Math.PI * .495; view = 'overview'; const v = VIEWS.overview; size(); goTo(fit(...v), v[1], 2); marks(); } size(); }
BEATS.forEach((b, i) => { const d = document.createElement('button'); d.type = 'button'; d.ariaLabel = b.h; d.onclick = () => { auto = false; show(i); }; $('#dots').append(d); });
$('#next').onclick = () => { auto = false; BEATS[beat].end ? setPart(2) : show(beat + 1); }; $('#back').onclick = () => { auto = false; show(beat - 1); }; $('#auto').onclick = () => { auto = !auto; marks(); };
$('#p1').onclick = () => setPart(1); $('#p2').onclick = () => setPart(2); $('#play').onclick = () => { play = !play; marks(); }; $('#again').onclick = () => { time = 0; };
$('#scrub').max = K.tend; $('#scrub').oninput = e => { time = +e.target.value; }; $('#total').textContent = `${Math.floor(K.tend / 60)}:${String(Math.floor(K.tend % 60)).padStart(2, '0')}`;
document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { speed = +b.dataset.speed; marks(); });
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { view = b.dataset.view; marks(); if (VIEWS[view]) goTo(fit(...VIEWS[view]), VIEWS[view][1]); else fly = null; marks(); });
addEventListener('keydown', e => { if (e.code === 'Space' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); if (part === 2) play = !play; else auto = !auto; marks(); } if (part === 1 && e.key === 'ArrowRight') $('#next').click(); if (part === 1 && e.key === 'ArrowLeft') $('#back').click(); });
function size() {
  const air = document.body.classList.contains('air'), c = $('#c'), sr = $('#stage').getBoundingClientRect(); if (!sr.width) return; $('#air').style.bottom = $('#dock').offsetHeight + 20 + 'px'; c.style.cssText = '';
  if (air) { const m = $('#air svg').getScreenCTM(), x = m.a * 830 + m.e - sr.left, y = m.d * 446 + m.f - sr.top; c.style.cssText = `left:${x}px;top:${y}px;width:${m.a * 444}px;height:${m.d * 160}px;inset:auto;left:${x}px;top:${y}px`; }
  const r = c.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; const wide = cam.aspect > 1.05; if (air) cam.clearViewOffset(); else if (part === 1) cam.setViewOffset(r.width, r.height, wide ? -.15 * r.width : 0, wide ? .02 * r.height : .2 * r.height, r.width, r.height); else cam.setViewOffset(r.width, r.height, 0, r.width < 700 ? 0 : .075 * r.height, r.width, r.height); cam.updateProjectionMatrix(); }
new ResizeObserver(size).observe($('#stage'));

/* ---------- loop ---------- */
const tags = TAGS.map(([n], i) => { const e = document.createElement('div'); e.className = 'tag one'; e.hidden = true; e.innerHTML = `<b>${i + 1}</b> ${n}`; $('#stage').append(e); return e; });
let prev = 0; const gp = new THREE.Vector3(), gl = new THREE.Vector3();
function tick(now) {
  const dt = Math.min(.05, (now - prev) / 1000); prev = now; const st = part === 2;
  for (const r of groups) if (!ROBOT.includes(r.asm)) r.o.visible = st; if (!st) { boxes.forEach(b => b.visible = false); } pallets.forEach(p => p.visible = st); if (!st) lamp.forEach(f => f(false));
  if (st) { if (play) { time += dt * speed; if (time > K.tend + 1.2) time = 0; } const t = Math.min(time, K.tend), s = station(t); hud(t, s); for (const r of groups) { r.m.opacity = 1; r.m.transparent = false; r.m.depthWrite = true; r.l.opacity = .42; r.o.children[0].castShadow = true; } }
  else { const b = BEATS[beat]; if (auto) { beatT += dt; if (beatT > (beat ? 6 : 5) && !b.end) show(beat + 1); }
    ex += (b.x - ex) * (still ? 1 : 1 - Math.exp(-dt * 3.2)); demo += dt; const e = {}; for (const k in EX) e[k] = EX[k].map(v => v * ex); const g = { ...HOLD };
    if (!still && b.n === 5) { const w = .5 - .5 * Math.cos(clamp(beatT - 1.6, 0, 1e9) * 1.5); g.S = 120 * (1 - w); g.C = 12 + 60 * w; }
    if (!still && b.n === 2) g.L = 1050 - 260 * (.5 - .5 * Math.cos(clamp(beatT - 1.6, 0, 1e9) * 1.3));
    setJoints(g, e);
    for (const r of groups) { const on = !b.on || b.on.includes(r.asm), to = !on ? .1 : b.ghost === r.asm ? .22 : 1, m = r.m; m.opacity += (to - m.opacity) * (1 - Math.exp(-dt * 6)); if (m.opacity > .985) m.opacity = 1; m.transparent = m.opacity < 1; m.depthWrite = m.opacity > .6; r.l.opacity = .42 * m.opacity; r.o.children[0].castShadow = m.opacity > .6; } }
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.d); const s = sm(fly.t); cam.position.lerpVectors(fly.p0, fly.p1, s); ctl.target.lerpVectors(fly.l0, fly.l1, s); if (fly.t >= 1) fly = null; }
  else if (st && (view === 'gripper' || view === 'air')) { gl.set(tcp.x, tcp.y, tcp.z + 60); gp.set(tcp.x + 1500, tcp.y - 1900, tcp.z + 850); const f = 1 - Math.exp(-dt * 4 * Math.max(1, speed)); cam.position.lerp(gp, f); ctl.target.lerp(gl, f); }
  ctl.update(); renderer.render(scene, cam);
  tags.forEach((el, i) => { const on = part === 1 && beat === 1 && ex > .82; el.hidden = !on; if (on) { gl.set(...TAGS[i].slice(1)).project(cam); const r = $('#stage'); el.style.transform = `translate(${clamp((gl.x + 1) / 2 * r.clientWidth, 70, r.clientWidth - 70)}px,${(1 - gl.y) / 2 * r.clientHeight}px) translate(-50%,-130%)`; } }); requestAnimationFrame(tick);
}
(async () => {
  try { const buf = await unpack(); PALC = K.palette.map(h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; });
    groups = K.groups.map(r => { const m = newMat(), l = lineMat(); return { asm: r.asm, chain: r.chain, m, l, o: obj(build(buf, r.g), m, l) }; });
    const bm = newMat(), bl = lineMat(), bg = build(buf, K.box), pg = build(buf, K.pallet); bm.roughness = .85; boxes = Array.from({ length: K.nb }, () => obj(bg, bm, bl)); pallets = Array.from({ length: 8 }, () => obj(pg, bm, bl));
    lamp = Live.lamps(scene); Live.buildJoints(); Air.build(); $('#air').addEventListener('scroll', size); Live.buildMap(K.nb, i => { const q = Live.SENSORS[i], c = q.p.map((v, k) => v + q.cam[k]); view = 'sensor'; goTo(fit(c, q.p), q.p, 1.2); marks(); });
    const small = matchMedia('(max-width:820px)'), place = () => (small.matches ? $('#seq') : $('#dock')).prepend($('#joints')); small.addEventListener('change', place); place();
    size(); cam.position.set(6400, -5200, 3200); ctl.target.set(560, 0, 1330); setPart(1); $('#load').remove(); window.__ready = true; window.__app = { set: (p, t, v) => { if (part !== p) setPart(p); if (p === 2) { time = t; play = false; if (v) document.querySelector(`[data-view="${v}"]`).click(); } else { auto = false; show(t); } if (fly) fly.t = .999; }, info: () => ({ part, time, beat, tcp, groups: groups.length }) }; requestAnimationFrame(t => { prev = t; tick(t); });
  } catch (e) { $('#load').textContent = 'The 3D view could not start in this browser. Try a current version of Chrome, Edge or Firefox. (' + e.message + ')'; }
})();
