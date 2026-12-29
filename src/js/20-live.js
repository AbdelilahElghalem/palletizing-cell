// The control room: live station map, running program, joint gauges
import * as THREE from 'three';
const el = (n, a = {}, p) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); p && p.append(e); return e; };
const $ = s => document.querySelector(s), RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export { program, signals } from './10-logic.js';
export const SENSORS = [
  { id: 'pick', n: 'Box ready to pick', p: [150, -1015, 850], d: [-1, 0, 0], beam: 25, cam: [900, -900, 900] },
  { id: 'next', n: 'Next box waiting', p: [150, -1420, 850], d: [-1, 0, 0], beam: 25, cam: [900, -900, 900] },
  { id: 'fill', n: 'Pallet in place', p: [893, -527, 265], d: [1, 0, 0], beam: 57, cam: [350, -1300, 850] },
  { id: 'exit', n: 'Full pallet at exit', p: [893, 1927, 265], d: [1, 0, 0], beam: 57, cam: [350, 1500, 1000] },
  { id: 'last', n: 'Empty pallets left', p: [-441, 990, 271], d: [1, 0, 0], beam: 41, cam: [-1300, -900, 700] },
  { id: 'refill', n: 'More than 2 left', p: [-441, 990, 559], d: [1, 0, 0], beam: 41, cam: [-1300, -900, 700] }];
const OUTS = [['stopper', 'Box stopper'], ['suction', 'Suction'], ['plates', 'Side plates'], ['clamps', 'Pallet clamps']];

/* ---------- live map: seen from above, the box conveyor on the left ---------- */
const X = y => (y + 2720) * .0655, Y = x => (x + 640) * .0655;
let M;
export function buildMap(nb, onSensor) {
  const s = $('#map2'); const v = (x0, y0, x1, y1, c, p = s) => el('rect', { x: X(y0), y: Y(x0), width: (y1 - y0) * .0655, height: (x1 - x0) * .0655, class: c, rx: 1 }, p);
  v(-200, -2700, 200, -850, 'way'); for (let y = -2620; y < -860; y += 105) el('path', { d: `M${X(y)} ${Y(-170)}V${Y(170)}`, class: 'rol' }, s);
  v(850, -760, 1870, 2110, 'way'); for (let y = -640; y < 2100; y += 155) el('path', { d: `M${X(y)} ${Y(890)}V${Y(1820)}`, class: 'rol' }, s);
  v(-440, 870, 440, 2130, 'way'); v(-400, 900, 400, 2100, 'pal');
  M = { stack: el('text', { x: X(1500), y: Y(0) + 6, class: 'num', 'text-anchor': 'middle' }, s) };
  for (const [x, y, a, n] of [[-300, -2690, 'start', 'Boxes in'], [-500, 2125, 'end', 'Pallets'], [1990, 2110, 'end', 'Exit']]) el('text', { x: X(y), y: Y(x) + (n === 'Exit' ? 7 : 0), class: 'lab', 'text-anchor': a }, s).textContent = n;
  el('circle', { cx: X(0), cy: Y(0), r: 1650 * .0655, class: 'reach' }, s); el('circle', { cx: X(0), cy: Y(0), r: 21, class: 'base' }, s);
  M.stop = el('path', { d: `M${X(-1330)} ${Y(-215)}V${Y(215)}`, class: 'stop' }, s);
  M.pal = v(-400, -600, 400, 600, 'pal');
  M.box = Array.from({ length: nb }, () => el('rect', { x: -10.8, y: -8.2, width: 21.6, height: 16.4, class: 'crt' }, s));
  M.grip = el('g', { class: 'grip' }, s); el('rect', { x: -21, y: -15, width: 42, height: 30, rx: 2 }, M.grip);
  M.trail = el('path', { class: 'trail' }, s); M.a1 = el('path', { class: 'arm' }, s); M.a2 = el('path', { class: 'arm two' }, s); M.j = [0, 0, 0].map(() => el('circle', { r: 3.2, class: 'jnt' }, s));
  M.sen = SENSORS.map((q, i) => { const g = el('g', { class: 'sen' }, s), x = X(q.p[1]) + (q.id === 'refill' ? 13 : 0), y = Y(q.p[0]) - (i > 3 ? 1 : 0); el('circle', { cx: x, cy: y, r: 7.5, class: 'halo' }, g); el('circle', { cx: x, cy: y, r: 3.4 }, g); return g; });
  $('#sens').innerHTML = SENSORS.map((q, i) => `<button type="button" data-s="${i}"><i></i>${q.n}</button>`).join(''); [...$('#sens').children].forEach((b, i) => { b.onclick = () => onSensor(i); b.onmouseenter = () => M.sen[i].classList.add('hot'); b.onmouseleave = () => M.sen[i].classList.remove('hot'); });
  $('#outs').innerHTML = OUTS.map(([k, n]) => `<div data-o="${k}">${n}<b></b></div>`).join('');
}
const tr = (o) => { const m = o.matrix.elements, a = Math.atan2(m[1], m[0]) / RAD; return `translate(${X(m[13]).toFixed(1)} ${Y(m[12]).toFixed(1)}) rotate(${(-a).toFixed(1)})`; };
export function drawMap(t, st, sg, tcp, boxes, pallet, trail) {
  boxes.forEach((o, b) => { const e = M.box[b], m = o.matrix.elements, on = o.visible && m[13] > -2700; e.style.display = on ? '' : 'none'; if (on) { e.setAttribute('transform', tr(o)); e.style.fillOpacity = m[14] > 1150 || m[13] < -800 && m[12] < 400 ? 1 : m[14] > 900 ? .85 : .65; } });
  M.pal.style.display = t >= st.tg ? '' : 'none'; const pm = pallet.matrix.elements; M.pal.setAttribute('transform', `translate(${X(pm[13]).toFixed(1)} ${Y(pm[12]).toFixed(1)}) rotate(${(-Math.atan2(pm[1], pm[0]) / RAD).toFixed(1)}) translate(${-X(0)} ${-Y(0)})`);
  const p = [[X(0), Y(0)], [X(tcp.ey), Y(tcp.ex)], [X(tcp.y), Y(tcp.x)]], f = q => q.map(v => v.toFixed(1)).join(' ');
  M.a1.setAttribute('d', `M${f(p[0])}L${f(p[1])}`); M.a2.setAttribute('d', `M${f(p[1])}L${f(p[2])}`); M.j.forEach((c, i) => { c.setAttribute('cx', p[i][0]); c.setAttribute('cy', p[i][1]); }); M.grip.setAttribute('transform', `translate(${f(p[2])}) rotate(${(-tcp.phi).toFixed(1)})`);
  M.trail.setAttribute('d', 'M' + trail.map(q => f([X(q[1]), Y(q[0])])).join('L')); M.stop.classList.toggle('up', sg.stopper); M.stack.textContent = sg.stack;
  M.sen.forEach((g, i) => g.classList.toggle('on', sg[SENSORS[i].id])); [...$('#sens').children].forEach((b, i) => { b.classList.toggle('on', sg[SENSORS[i].id]); });
  const w = { stopper: sg.stopper ? 'Up' : 'Down', suction: sg.suction ? 'On' : 'Off', plates: sg.plates ? 'Closed' : 'Open', clamps: sg.clamps ? 'Closed' : 'Open' };
  document.querySelectorAll('#outs div').forEach(d => { const k = d.dataset.o, b = d.lastChild; if (b.textContent !== w[k]) b.textContent = w[k]; d.classList.toggle('on', /Up|On|Closed/.test(w[k])); });
}

/* ---------- program panel ---------- */
let cur = -1;
export function drawProgram(R, t, jump) {
  let i = R.length - 1; while (i > 0 && t < R[i].a) i--; const r = R[i];
  if (i !== cur) { cur = i; $('#pname').textContent = r.name; [...$('#phase').children].forEach((e, n) => { e.className = n < r.phase ? 'done' : n === r.phase ? 'on' : ''; });
    $('#prog').innerHTML = r.lines.map(([k, s], n) => `<li><button type="button" class="k${k}" data-n="${n}"><u></u><em>${k}</em><span>${s}</span></button></li>`).join(''); $('#prog').querySelectorAll('button').forEach((b, n) => b.onclick = () => jump(r.lines[n][2] + .01)); }
  r.lines.forEach(([, , a, b], n) => { const e = $('#prog').children[n], on = t >= a && t < b, li = e.firstChild; e.className = on ? 'on' : t >= b ? 'done' : ''; if (on) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); li.firstChild.style.transform = `scaleX(${on ? clamp((t - a) / (Math.min(b, a + 60) - a), 0, 1).toFixed(3) : 0})`; });
}

/* ---------- joints ---------- */
const JN = [['J1', 'Column', -260, 80, 0], ['J2', 'Lift', 0, 1300], ['J3', 'Elbow', -110, 110, 90], ['J4', 'Wrist', -185, 185, 90]]; let JE;
const pol = (a, r) => [36 + r * Math.cos(a * RAD), 36 - r * Math.sin(a * RAD)], arc = (a, b, r) => { const p = pol(a, r), q = pol(b, r); return `M${p[0].toFixed(2)} ${p[1].toFixed(2)}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 0 : 1} ${q[0].toFixed(2)} ${q[1].toFixed(2)}`; };
export function buildJoints() {
  JE = JN.map(([j, n, lo, hi, z]) => { const d = document.createElement('div'); d.className = 'jt'; d.innerHTML = `<svg viewBox="0 0 72 72" aria-hidden="true"></svg><div><span>${j} ${n}</span><b></b></div>`; $('#jrow').append(d); const s = d.firstChild, e = { v: d.querySelector('b'), d };
    if (j === 'J2') { el('rect', { x: 31, y: 5, width: 10, height: 62, rx: 2, class: 'trk' }, s); e.t = el('rect', { x: 31, width: 10, rx: 2, class: 'swp' }, s); e.n = el('rect', { x: 22, width: 28, height: 7, rx: 2, class: 'ndl' }, s); }
    else { const h = j === 'J4' ? 179.9 : hi, l = j === 'J4' ? -179.9 : lo; el('path', { d: arc(l + z, h + z, 29), class: 'arcb' }, s); e.t = el('path', { class: 'arcs' }, s); e.n = el('path', { class: 'ndl' }, s); el('circle', { cx: 36, cy: 36, r: 4.5, class: 'hub' }, s); }
    return e; });
}
export function drawJoints(q, old, tcp) {
  q.forEach((v, i) => { const e = JE[i], o = old[i], [, , , , z] = JN[i], mv = Math.abs(v - o) > (i === 1 ? 4 : .6); e.d.classList.toggle('mv', mv); e.v.textContent = i === 1 ? `${Math.round(v)} mm` : `${v.toFixed(1).replace('-', '−')}°`;
    if (i === 1) { const y = 60 - v / 1300 * 55, y0 = 60 - o / 1300 * 55; e.n.setAttribute('y', y); e.t.setAttribute('y', Math.min(y, y0) + 3); e.t.setAttribute('height', Math.abs(y - y0)); }
    else { const p = pol(v + z, 29), r = pol(v + z, 8); e.n.setAttribute('d', `M${r[0]} ${r[1]}L${p[0]} ${p[1]}`); e.t.setAttribute('d', mv ? arc(o + z, v + z, 29) : ''); } });
  const f = v => Math.round(v).toString().replace('-', '−'), a = ((tcp.phi - 90) % 360 + 540) % 360 - 180; $('#tcp').innerHTML = `<span>X</span><b>${f(tcp.x)}</b><span>Y</span><b>${f(tcp.y)}</b><span>Z</span><b>${f(tcp.z)}</b><span>Turn</span><b>${f(a) === '−180' ? '180' : f(a)}°</b>`;
}

/* ---------- lamps on the 3D sensors ---------- */
export function lamps(scene) {
  const S = new THREE.SphereGeometry(1, 16, 12);
  return SENSORS.map(q => { const on = new THREE.Color('#63e08f'), off = new THREE.Color('#d9402f'), a = new THREE.Mesh(S, new THREE.MeshBasicMaterial({ color: off })), h = new THREE.Mesh(S, new THREE.MeshBasicMaterial({ color: on, transparent: true, opacity: .28, depthWrite: false }));
    a.position.set(...q.p); a.scale.setScalar(9); h.position.copy(a.position); h.scale.setScalar(34); const e = new THREE.Vector3(...q.p).addScaledVector(new THREE.Vector3(...q.d), q.beam), l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a.position, e]), new THREE.LineBasicMaterial({ color: on })); scene.add(a, h, l);
    return (vis, v) => { a.visible = vis; h.visible = l.visible = vis && v; a.material.color.copy(v ? on : off); }; });
}
