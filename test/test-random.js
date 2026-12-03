const RG = require('../src/engine.js');
const assert = require('assert');
// fake analysis from synthetic engine test: build a chart directly
function fakeChart(keys) {
  const notes = []; let t = 1;
  for (let i = 0; i < 400; i++) {
    t += [0.1, 0.2, 0.25][i % 3];
    if (i % 17 === 0) notes.push({ t, lane: i % keys, e: t + 0.8 });
    else if (i % 5 === 0) { notes.push({ t, lane: 0, e: null }); notes.push({ t, lane: keys - 1, e: null }); }
    else notes.push({ t, lane: (i * 7) % keys, e: null });
  }
  return notes;
}
function check(orig, out, keys, mode) {
  assert.strictEqual(out.length, orig.length, 'count');
  const times = {}; for (const n of out) { const k = n.t.toFixed(6); times[k] = times[k] || new Set(); assert(!times[k].has(n.lane), mode + ' chord overlap'); times[k].add(n.lane); }
  for (const n of out) if (n.e) for (const m of out) if (m !== n && m.lane === n.lane && m.t > n.t - 1e-9 && m.t <= n.e) assert.fail(mode + ' note inside LN');
  for (const n of out) assert(n.lane >= 0 && n.lane < keys);
}
let r = 1; const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
for (const keys of [4, 5, 6]) {
  // make orig itself valid regarding LN (generator guarantees this); filter fake conflicts
  let orig = fakeChart(keys);
  orig = orig.filter(n => !orig.some(m => m !== n && m.e && m.lane === n.lane && n.t > m.t && n.t <= m.e));
  for (const mode of ['RANDOM', 'HALF', 'MAX']) {
    const out = RG.applyRandom(orig, keys, mode, rand, 0.15);
    if (mode !== 'MAX') {
      const perm = {}; orig.forEach((n, i) => { const o = out[i].lane; if (perm[n.lane] !== undefined) assert.strictEqual(perm[n.lane], o); perm[n.lane] = o; });
      if (mode === 'HALF') { const h = Math.floor(keys / 2); for (const a in perm) { const left = a < h, mid = keys === 5 && +a === 2; if (mid) assert.strictEqual(perm[a], 2); else assert.strictEqual(perm[a] < h, left, 'half side'); } }
    }
    const sorted = out.slice().sort((a, b) => a.t - b.t);
    check(orig, sorted, keys, mode);
    console.log(keys + 'B', mode, 'ok');
  }
}
