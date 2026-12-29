// Timing, positions, program and sensors of the cell. Also used by the tests, so nothing here needs a browser.
const sm = s => s * s * (3 - 2 * s), RAD = Math.PI / 180;
// joint value at time t. T column, E elbow, W wrist (deg), L lift, C side plates, X stopper (mm), S pallet clamps (deg)
export const motion = K => (k, t) => { let v = K.start[k]; for (const [a, d, to] of K.tr[k] || []) { if (t >= a + d) v = to; else if (t > a) return v + (to - v) * sm((t - a) / d); else break; } return v; };
// place of box b on the conveyor: [y, has it arrived?, does it roll?]
export const conveyor = K => (b, t) => { let y = K.ENTRY, on = false; for (const [kd, a, d, to] of K.track[b]) { if (t >= a) on = true; if (t >= a + d) y = to; else if (t > a) { const s = (t - a) / d; return [y + (to - y) * (kd === 'lin' ? s : sm(s)), true, true]; } else break; } return [y, on, false]; };
// suction cups from the joints: th1, th3, th4 in deg, d2 in mm
export const fk = (th1, d2, th3, th4) => [800 * Math.cos(th1 * RAD) + 850 * Math.cos((th1 + th3) * RAD), 800 * Math.sin(th1 * RAD) + 850 * Math.sin((th1 + th3) * RAD), 340 + d2, th1 + th3 + th4];
export function ik(x, y, z, phi) {
  const c = (x * x + y * y - 800 ** 2 - 850 ** 2) / (2 * 800 * 850); if (Math.abs(c) > 1) return null;
  const th3 = Math.acos(c) / RAD, th1 = (Math.atan2(y, x) - Math.atan2(850 * Math.sin(th3 * RAD), 800 + 850 * c)) / RAD; return [th1, z - 340, th3, phi - th1 - th3];
}

/* ---------- program, cut from the real motion schedule ---------- */
export function program(K) {
  const R = [], C = [...K.marks.cyc, K.marks.out], segs = (a, b) => K.tr.L.filter(s => s[0] >= a - 1e-3 && s[0] < b - 1e-3), end = s => s[0] + s[1];
  const f = K.marks.fetch, [a, b, c, d] = segs(f, C[0]);
  R.push({ phase: 0, name: 'Load an empty pallet', a: 0, b: C[0], lines: [
    ['Wait', 'Boxes arrive on the conveyor', 0, f], ['Move', 'Above the pallet magazine', f, a[0]], ['Move', 'Down to the top pallet', a[0], end(a)], ['Grip', 'Pallet clamps close', end(a), b[0]],
    ['Move', 'Lift it, turn to the conveyor', b[0], c[0]], ['Move', 'Down onto the rollers', c[0], end(c)], ['Grip', 'Pallet clamps open', end(c), d[0]], ['Check', 'Pallet in place, move up', d[0], C[0]]] });
  for (let k = 0; k < 18; k++) { const [s0, s1, s2, s3] = segs(C[k], C[k + 1]), z = K.place[k][3], row = Math.floor(k % 6 / 2) + 1;
    R.push({ phase: 1, k, name: `Stack box ${k + 1} of 18`, a: C[k], b: C[k + 1], lines: [
      ['Check', 'Box ready to pick', C[k], C[k] + .35], ['Move', 'Above the box', C[k] + .35, s0[0]], ['Move', 'Down to the box', s0[0], end(s0)], ['Grip', 'Suction on, side plates close', end(s0), s1[0]], ['Move', 'Lift the box', s1[0], end(s1)],
      ['Move', `Turn to layer ${Math.floor(k / 6) + 1}, row ${row}, ${k % 2 ? 'near' : 'far'} side`, end(s1), s2[0]], ['Move', `Down to ${Math.round(z[2])} mm`, s2[0], end(s2)], ['Grip', 'Let go of the box', end(s2), s3[0]], ['Move', 'Back up', s3[0], C[k + 1]]] }); }
  const o = K.OUT[0], oe = o + K.OUT[1];
  R.push({ phase: 2, name: 'Send the full pallet out', a: C[18], b: 1e9, lines: [['Check', '18 boxes stacked', C[18], o], ['Roll', 'Rollers run to the exit', o, oe], ['Check', 'Full pallet at the exit', oe, 1e9], ['Move', 'Meanwhile: fetch the next pallet', C[18], K.tend]] });
  return R;
}

/* ---------- signals ---------- */
export function signals(K, t, st, val, boxes) {
  const box = y => boxes.some(o => { const m = o.matrix.elements; return o.visible && Math.abs(m[12]) < 80 && Math.abs(m[13] - y) < 165 && m[14] < 1135; });
  const so = st.so, [, td] = K.PAL[0], block = y => [-527, 0, 527].some(b => Math.abs(y - so - b) < 73), down = t >= td - .15, C = val('C', t), S = val('S', t), held = K.place.find(p => t >= p[1] - .12 && t < p[2]);
  return { pick: box(-1015), next: box(-1420), fill: down && block(-527), exit: down && block(1927), last: true, refill: true, stopper: val('X', t) < 70, suction: !!held, plates: !!held && C < 3, clamps: S < 8, stack: t < K.PAL[0][0] ? 8 : 7 };
}
