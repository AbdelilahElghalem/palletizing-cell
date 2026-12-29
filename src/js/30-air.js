// Live pneumatic circuit with ISO 1219 symbols: valves shift, cylinders move, lines show pressure
const NS = 'http://www.w3.org/2000/svg', clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const el = (p, n, a = {}, txt) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; p.append(e); return e; };
let S, U = {};                                   // svg root, everything that moves or changes colour
const text = (x, y, s, c = 'tx', a = 'start') => el(S, 'text', { x, y, class: c, 'text-anchor': a }, s);
const line = (id, d) => { (U[id] ||= []).push(el(S, 'path', { d, class: 'ln' })); };
const dot = (x, y) => el(S, 'circle', { cx: x, cy: y, r: 3, class: 'dot' });
const sil = (x, y) => el(S, 'path', { d: `M${x} ${y}V${y + 8}M${x - 6} ${y + 8}H${x + 6}L${x} ${y + 18}Z`, class: 'sy' });   // exhaust

/* directional valve: the actuated box is on the left, the rest box on the right stands on the ports */
function valve(id, x, y, w, name, coil, act, rest, ports) {
  const g = el(S, 'g', { class: 'vb' }), h = 34, bx = (x0, paths) => { el(g, 'rect', { x: x0, y, width: w, height: h, class: 'sy bx' }); for (const [a, b, arrow] of paths) {
    if (arrow) { const A = [x0 + a[0], y + a[1] * h], B = [x0 + b[0], y + b[1] * h], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], q = [B[0] - u[0] * 9, B[1] - u[1] * 9]; el(g, 'path', { d: `M${A}L${B}`, class: 'sy' }); el(g, 'path', { d: `M${B}L${q[0] - u[1] * 3.6} ${q[1] + u[0] * 3.6}L${q[0] + u[1] * 3.6} ${q[1] - u[0] * 3.6}Z`, class: 'fl' }); }
    else { const px = x0 + a[0], s = a[1] ? -1 : 1; el(g, 'path', { d: `M${px} ${y + a[1] * h}v${s * 9}M${px - 5} ${y + a[1] * h + s * 9}h10`, class: 'sy' }); } } };
  bx(x - w, act); bx(x, rest);
  const c = coil ? el(g, 'rect', { x: x - w - 18, y: y + 9, width: 18, height: 17, class: 'sy coil' }) : null; if (coil) el(g, 'path', { d: `M${x - w - 14} ${y + 26}L${x - w - 4} ${y + 9}`, class: 'sy' });
  el(g, 'path', { d: `M${x + w} ${y + 17}l3 -6 4 12 4 -12 4 12 3 -6`, class: 'sy' });
  text(x - w - 18, y - 7, name, 'id'); if (coil) text(x - w - 18, y + h + 14, coil, 'id'); for (const [n, px, top] of ports) text(x + px + 3, top ? y - 3 : y + h + 11, n, 'pn');
  U[id] = { g, c, w }; }
const T32 = [[[[9, 1], [9, 0], 1], [[23, 1]]], [[[9, 0], [23, 1], 1], [[9, 1]]]], P32 = [['2', 9, 1], ['1', 9], ['3', 23]];

/* cylinder: rod to the right, or mirrored; e = 0 in, 1 out */
function cyl(id, x, y, spring, mirror, name, sw) {
  const g = el(S, 'g', mirror ? { transform: `translate(${2 * x + 100} 0) scale(-1 1)` } : {});
  el(g, 'rect', { x, y, width: 100, height: 30, class: 'sy bx' }); const air = el(g, 'rect', { x: x + 1, y: y + 1, height: 28, class: 'fill' }), r = el(g, 'g'); el(r, 'rect', { x, y, width: 8, height: 30, class: 'sy pist' }); el(r, 'path', { d: `M${x + 8} ${y + 12}H${x + 106}V${y + 18}H${x + 8}`, class: 'sy bx' });
  const sp = spring ? el(g, 'path', { class: 'sy sp' }) : null; const mx = v => mirror ? 2 * x + 100 - v : v;
  const air2 = spring ? null : el(g, 'rect', { y: y + 1, height: 28, class: 'fill' }); if (air2) g.insertBefore(air2, r); U[id] = { x, y, r, sp, air, air2, sw: sw.map(([n, e]) => { const q = mx(x + 12 + e * 70); el(S, 'path', { d: `M${q} ${y}v-9`, class: 'sy' }); return [text(q, y - 13, n, 'sw', 'middle'), e]; }) };
  text(x + 50, y + 46, name, 'id', 'middle'); }
function setCyl(id, e, press, press2) { const c = U[id], p = 5 + e * 70; c.r.setAttribute('transform', `translate(${p.toFixed(1)} 0)`); c.air.setAttribute('width', Math.max(0, p - 1).toFixed(1)); c.air.classList.toggle('on', press); if (c.air2) { c.air2.setAttribute('x', c.x + p + 8); c.air2.setAttribute('width', Math.max(0, 91 - p)); c.air2.classList.toggle('on', press2); }
  if (c.sp) { const a = c.x + p + 8, b = c.x + 100, n = 9; let d = `M${a} ${c.y + 15}`; for (let i = 1; i < n; i++) d += `L${(a + (b - a) * i / n).toFixed(1)} ${c.y + (i % 2 ? 5 : 25)}`; c.sp.setAttribute('d', d + `L${b} ${c.y + 15}`); }
  c.sw.forEach(([t, v]) => t.classList.toggle('on', Math.abs(e - v) < .03)); }
const check = (x, y) => el(S, 'path', { d: `M${x - 9} ${y - 7}L${x} ${y + 5}L${x + 9} ${y - 7}`, class: 'sy' }) && el(S, 'circle', { cx: x, cy: y - 5, r: 5.5, class: 'sy bx' });   // free flow upwards

const frame = (x, y, w, h, s) => { el(S, 'rect', { x, y, width: w, height: h, class: 'fr' }); text(x + 2, y < 100 ? y - 6 : y + h - 8, s, 'loc'); };
const head = (x, s, id) => { text(x, 24, s, 'hd'); U[id] = text(x, 42, '', 'st'); };

export function build() {
  S = document.querySelector('#air svg'); const V = 330, B = V + 34, M = 430;
  frame(6, 4, 192, 412, 'On the box conveyor'); frame(204, 4, 906, 412, 'On the gripper'); frame(1116, 4, 160, 412, 'On the lift'); frame(6, 446, 560, 160, 'Air unit on the column');
  // main line
  line('main', `M66 ${M}H1240`);
  // 1 box stopper: double acting, 5/2 valve, held up by a pilot-operated check valve
  head(16, 'Box stopper', 's1'); cyl('c1', 90, 72, false, true, '1A1', [['1S1', 0], ['1S2', 1]]);
  line('up2', 'M180 102V262H118V330'); line('up1', ''); line('dn', 'M100 102V240H98V330'); check(180, 190); el(S, 'path', { d: 'M100 200H140V190H168', class: 'pil' }); text(146, 214, '1V2', 'id');
  valve('v1', 88, V, 40, '1V1', '1M1', [[[20, 1], [10, 0], 1], [[30, 0], [34, 1], 1], [[6, 1]]], [[[20, 1], [30, 0], 1], [[10, 0], [6, 1], 1], [[34, 1]]], [['4', 10, 1], ['2', 30, 1], ['5', 6], ['1', 20], ['3', 34]]); line('main', `M108 ${B}V${M}`); sil(94, B); sil(122, B); dot(108, M);
  // 2 side plates, 3 pallet clamps: spring closes, air opens
  head(214, 'Side plates', 's2'); cyl('c2', 214, 72, true, false, '2A1', [['2S1', 0], ['2S2', 1]]); line('p2', `M224 102V262H283V${V}`); valve('v2', 274, V, 32, '2V1', '2M1', ...T32, P32); line('main', `M283 ${B}V${M}`); sil(297, B); dot(283, M);
  head(412, 'Pallet clamps', 's3'); cyl('c3', 418, 72, true, false, '3A1', [['3S1', 0], ['3S2', 1]]); cyl('c3b', 418, 162, true, false, '3A2', [['3S3', 0], ['3S4', 1]]); line('p3', `M428 192V262H479V${V}M428 215H408V120H428V102`); dot(428, 215); valve('v3', 470, V, 32, '3V1', '3M1', ...T32, P32); line('main', `M479 ${B}V${M}`); sil(493, B); dot(479, M);
  // 4 and 5 suction circuits: ejector, check valve, vacuum switch, blow-off
  [[4, 612, 'Suction A'], [5, 856, 'Suction B']].forEach(([n, x, s]) => { head(x, s, 's' + n);
    U['bx' + n] = el(S, 'rect', { x: x + 8, y: 50, width: 128, height: 14, class: 'crt' });
    for (const c of [32, 72, 112]) { el(S, 'path', { d: `M${x + c - 14} 66L${x + c - 6} 80H${x + c + 6}L${x + c + 14} 66`, class: 'sy' }); line('vac' + n, `M${x + c} 80V130`); } text(x + 136, 80, `${n}Z2`, 'id');
    line('vac' + n, `M${x + 32} 130H${x + 218}M${x + 72} 130V176`); line('vac' + n, `M${x + 218} 130V146`); el(S, 'rect', { x: x + 206, y: 146, width: 24, height: 24, class: 'sy bx' }); U['vs' + n] = text(x + 218, 186, `${n}S1`, 'sw', 'middle'); el(S, 'path', { d: `M${x + 212} 164L${x + 224} 152M${x + 224} 152l-7 1.5 5.5 5.5z`, class: 'sy' });
    el(S, 'path', { d: `M${x + 63} 194L${x + 72} 182L${x + 81} 194`, class: 'sy' }); el(S, 'circle', { cx: x + 72, cy: 192, r: 5.5, class: 'sy bx' }); text(x + 86, 194, `${n}V3`, 'id');
    line('ej' + n, `M${x + 72} 198V228`); el(S, 'rect', { x: x + 40, y: 228, width: 64, height: 32, class: 'sy bx' }); el(S, 'path', { d: `M${x + 46} 236L${x + 66} 242V246L${x + 46} 252M${x + 98} 236L${x + 76} 242V246L${x + 98} 252`, class: 'sy' }); text(x + 32, 224, `${n}Z1`, 'id', 'end'); line('sp' + n, `M${x + 49} ${V}V278H${x + 30}V244H${x + 46}`); el(S, 'path', { d: `M${x + 104} 244H${x + 112}M${x + 112} 238V250L${x + 122} 244Z`, class: 'sy' });
    valve('va' + n, x + 40, V, 32, `${n}V1`, `${n}M1`, ...T32, P32); line('main', `M${x + 49} ${B}V${M}`); sil(x + 63, B); dot(x + 49, M);
    valve('vb' + n, x + 170, V, 28, `${n}V2`, `${n}M2`, [[[14, 1], [14, 0], 1]], [[[14, 1]], [[14, 0]]], [['2', 14, 1], ['1', 14]]); line('vac' + n, `M${x + 184} 130V216`); line('bl' + n, `M${x + 184} 233V${V}`); check(x + 184, 226); text(x + 170, 232, `${n}V4`, 'id', 'end'); dot(x + 184, 130); dot(x + 72, 130); line('main', `M${x + 184} ${B}V${M}`); dot(x + 184, M); });
  // 6 rail brakes: spring grips the rail, air releases it
  head(1126, 'Rail brakes', 's6'); cyl('c6', 1136, 72, true, false, '6A1', []); cyl('c6b', 1136, 162, true, false, '6A2', []); line('p6', `M1146 192V262H1185V${V}M1146 215H1126V120H1146V102`); dot(1146, 215); valve('v6', 1176, V, 32, '6V1', '6M1', ...T32, P32); line('main', `M1185 ${B}V${M}`); sil(1199, B); dot(1185, M);
  // air supply
  const Y = 492; el(S, 'path', { d: `M24 ${Y - 9}L42 ${Y}L24 ${Y + 9}Z`, class: 'sy' }); text(18, Y + 26, '0P1', 'id'); line('sup', `M42 ${Y}H76M104 ${Y}H146M226 ${Y}H258V580H309V562`); el(S, 'path', { d: `M76 ${Y - 9}V${Y + 9}L104 ${Y - 9}V${Y + 9}ZM90 ${Y}V${Y - 16}M82 ${Y - 16}H98`, class: 'sy' }); text(76, Y + 26, '0V1 lockable', 'id');
  el(S, 'rect', { x: 146, y: Y - 18, width: 80, height: 36, class: 'sy bx' }); el(S, 'path', { d: `M146 ${Y}H226M166 ${Y - 14}L180 ${Y}L166 ${Y + 14}L152 ${Y}ZM166 ${Y - 14}V${Y + 14}M190 ${Y - 11}h20v22h-20zM195 ${Y + 14}L206 ${Y - 14}`, class: 'sy' }); el(S, 'circle', { cx: 216, cy: Y - 28, r: 10, class: 'sy bx' }); el(S, 'path', { d: `M216 ${Y - 18}V${Y}M211 ${Y - 23}L221 ${Y - 34}`, class: 'sy' }); text(176, Y - 25, '6 bar', 'sw on', 'middle'); text(146, Y + 34, '0Z1 filter regulator', 'id');
  valve('v0', 300, 528, 32, '', '0M1', ...T32, P32); text(326, 520, '0V2 soft start', 'id'); sil(323, 562); line('main', `M309 528V${Y}H420M476 ${Y}H520V${M}`); el(S, 'rect', { x: 420, y: Y - 13, width: 56, height: 26, rx: 13, class: 'sy bx' }); text(420, Y + 30, '0Z2 tank 10 L', 'id'); dot(520, M);
  // legend
  [['p', 'Pressure, 6 bar'], ['', 'No pressure'], ['v', 'Vacuum'], ['pil', 'Pilot line']].forEach(([c, s], i) => { el(S, 'path', { d: `M590 ${472 + i * 26}h40`, class: c === 'pil' ? 'pil' : 'ln ' + c }); text(640, 477 + i * 26, s, 'tx'); }); el(S, 'rect', { x: 602, y: 567, width: 18, height: 16, class: 'sy coil on' }); text(640, 580, 'Coil has power', 'tx');
}

/* state from the motion schedule */
export function state(K, t, val) {
  const tgt = k => { let v = K.start[k]; for (const [a, , to] of K.tr[k]) if (t >= a) v = to; else break; return v; };
  const h = K.place.find(p => t >= p[1] - .4 && t < p[2] + .35) || [0, 1e9, 1e9];
  return { stop: 1 - val('X', t) / 145, down: tgt('X') > 70, C: val('C', t) / 103.5, plates: tgt('C') > 1, S: val('S', t) / 120, clamps: tgt('S') > 60, suck: t >= h[1] - .4 && t < h[2], vac: t >= h[1] - .15 && t < h[2], blow: t >= h[2] && t < h[2] + .35, held: t >= h[1] - .15 && t < h[2] };
}
export function draw(K, t, val) {
  const q = state(K, t, val), old = state(K, Math.max(0, t - .1), val), mv = (a, b) => Math.abs(a - b) > .002;
  const ln = (id, c, flow) => U[id].forEach(p => { const k = 'ln' + (c ? ' ' + c : '') + (flow ? ' f' : ''); if (p.getAttribute('class') !== k) p.setAttribute('class', k); if (flow) p.style.strokeDashoffset = flow * t * 60; else p.style.strokeDashoffset = ''; });
  const sw = (id, on) => { const v = U[id]; v.g.setAttribute('transform', on ? `translate(${v.w} 0)` : ''); v.c && v.c.classList.toggle('on', on); }, st = (id, s) => { if (U[id].textContent !== s) U[id].textContent = s; };
  const m1 = mv(q.stop, old.stop), m2 = mv(q.C, old.C), m3 = mv(q.S, old.S);
  ln('main', 'p'); ln('sup', 'p'); sw('v0', true);
  sw('v1', q.down); setCyl('c1', q.stop, !q.down, q.down); ln('up2', q.down ? '' : 'p', m1 && !q.down ? 1 : 0); ln('dn', q.down ? 'p' : '', m1 && q.down ? -1 : 0); st('s1', m1 ? (q.down ? 'Going down' : 'Going up') : q.down ? 'Down, a box passes' : 'Up, boxes wait');
  sw('v2', q.plates); setCyl('c2', q.C, q.plates); ln('p2', q.plates ? 'p' : '', m2 ? 1 : 0); st('s2', m2 ? (q.plates ? 'Opening' : 'Closing') : q.C < .02 ? 'Closed by the spring' : q.C < .1 ? 'Slightly open' : 'Open');
  sw('v3', q.clamps); for (const c of ['c3', 'c3b']) setCyl(c, q.S, q.clamps); ln('p3', q.clamps ? 'p' : '', m3 ? 1 : 0); st('s3', m3 ? (q.clamps ? 'Opening' : 'Closing') : q.S < .02 ? 'Closed by the springs' : 'Folded up by air');
  for (const n of [4, 5]) { sw('va' + n, q.suck); sw('vb' + n, q.blow); ln('sp' + n, q.suck ? 'p' : '', q.suck ? 1 : 0); ln('ej' + n, q.vac ? 'v' : '', q.vac ? -1 : 0); ln('vac' + n, q.vac ? 'v' : q.blow ? 'p' : '', q.blow ? 1 : 0); ln('bl' + n, q.blow ? 'p' : '', q.blow ? 1 : 0); U['vs' + n].classList.toggle('on', q.vac); U['bx' + n].style.display = q.held ? '' : 'none'; st('s' + n, q.vac ? 'Holding the box' : q.suck ? 'Suction starts' : q.blow ? 'Blow off, let go' : 'Off'); }
  sw('v6', true); for (const c of ['c6', 'c6b']) setCyl(c, .3, true); ln('p6', 'p'); st('s6', 'Released by air');
}
