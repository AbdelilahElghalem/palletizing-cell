// Checks of the work cycle, the robot formulas and the strength results. Run: node tests/run.mjs
// With --perturb the stopper never goes down. The stopper check must then fail.
import fs from 'node:fs';
import {motion, conveyor, fk, ik, program, signals} from '../src/js/10-logic.js';
const read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const {META: K} = read('../src/data/geometry.json'), R = read('results.json');
const real = motion(K), val = (k, t) => k === 'X' && process.argv.includes('--perturb') ? 0 : real(k, t), boxY = conveyor(K), P = program(K);
let bad = 0;
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, info); if (!ok) bad++; };
const T = Array.from({length: Math.floor(K.tend * 20)}, (_, i) => i / 20), HB = 165;
const joints = t => [val('T', t) - 90, val('L', t), val('E', t), val('W', t)], near = (a, b, e) => Math.abs(a - b) <= e;
const waiting = t => Array.from({length: K.nb}, (_, b) => b).filter(b => !(K.place[b] && t >= K.place[b][1])).map(b => boxY(b, t)).filter(q => q[1]).map(q => q[0]).sort((a, b) => a - b);

// 1. boxes on the conveyor
check('boxes on the conveyor never overlap', T.every(t => waiting(t).every((y, i, a) => !i || y - a[i - 1] >= 2 * HB - 1)));
check('no box crosses the raised stopper', T.every(t => val('X', t) > 100 || waiting(t).every(y => y + HB <= -1329 || y - HB >= -1331.5)));

// 2. the pallet
const S = K.place.map(p => p[3]);
check('18 boxes in 3 layers of 6', S.length === 18 && [629, 914, 1199].every(z => S.filter(s => near(s[2], z, 1)).length === 6));
check('stacked boxes do not overlap', S.every((a, i) => S.every((b, j) => i >= j || Math.abs(a[0] - b[0]) >= 329 || Math.abs(a[1] - b[1]) >= 249 || Math.abs(a[2] - b[2]) >= 284)));
check('every box is inside the pallet', S.every(s => Math.abs(s[0] - 1350) + HB <= 400 && Math.abs(s[1]) + 125 <= 600));

// 3. the robot
const miss = Math.max(...K.place.map(p => { const c = fk(...joints(p[2] - .1)); return Math.hypot(c[0] - p[3][0], c[1] - p[3][1], c[2] - p[3][2]); }));
check('the robot lets go of every box at its place', miss < 1, `largest miss ${miss.toFixed(2)} mm`);
const back = Math.max(...S.map(s => { const c = fk(...ik(s[0], s[1], s[2], 0)); return Math.hypot(c[0] - s[0], c[1] - s[1], c[2] - s[2]); }));
check('inverse and forward kinematics agree', back < 1e-6 && near(ik(...S[0], 0)[0], -31.73, .01) && ik(1700, 0, 629, 0) === null);
check('no joint goes past its limit', T.every(t => { const [a, b, c, d] = joints(t); return a >= -260 && a <= 80 && b >= 0 && b <= 1300 && Math.abs(c) <= 110 && Math.abs(d) <= 185; }));
check('a carried box passes over the stack', K.place.every((p, k) => T.filter(t => t > p[1] && t < p[2]).every(t => { const c = fk(...joints(t)); return Math.hypot(c[0] - p[3][0], c[1] - p[3][1]) < 1 || c[0] < 800 || c[2] - 285 >= 344 + 285 * Math.ceil(k / 6) - 1; })));

// 4. program and sensors
const sg = t => { const held = K.place.findIndex(p => t >= p[1] && t < p[2]), out = Math.min(1, Math.max(0, (t - K.OUT[0]) / K.OUT[1]));
  const boxes = Array.from({length: K.nb}, (_, b) => { const e = Array(16).fill(0), p = K.place[b]; if (p && t >= p[2]) [e[12], e[13], e[14]] = p[3]; else if (b === held) [e[12], e[13], e[14]] = fk(...joints(t)); else { const [y] = boxY(b, t); e[13] = y; e[14] = 1035.5; } return {visible: !!(p && t >= p[1]) || boxY(b, t)[1], matrix: {elements: e}}; });
  return signals(K, t, {so: 1400 * out * out * (3 - 2 * out)}, val, boxes); };
const lines = P.flatMap(r => r.lines), at = s => lines.filter(l => l[1].startsWith(s));
check('one program line is always active', T.every(t => lines.some(l => t >= l[2] && t < l[3])), `${lines.length} lines`);
check('a box is ready each time the robot comes for it', at('Box ready').length === 18 && at('Box ready').every(l => sg(l[2]).pick));
check('a pallet is in place while boxes are stacked', K.place.every(p => sg(p[2]).fill));
check('the full pallet reaches the exit sensor', !sg(K.OUT[0]).exit && sg(K.OUT[0] + K.OUT[1]).exit);
check('suction is on while a box is carried', K.place.every(p => sg((p[1] + p[2]) / 2).suction && !sg(p[2] + .6).suction));

// 5. strength
for (const [n, r] of Object.entries(R.strength)) check(`${n}: safety factor`, r.limit_mpa / r.stress_mpa >= R.limits.safety_factor, (r.limit_mpa / r.stress_mpa).toFixed(0));
const bend = Object.values(R.strength).reduce((a, r) => a + r.bending_mm, 0);
check('bending at the gripper', bend < R.limits.bending_mm, `${bend.toFixed(2)} mm of ${R.limits.bending_mm} mm`);
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
