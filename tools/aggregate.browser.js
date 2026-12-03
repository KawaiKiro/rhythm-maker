// Runs inside the browser on ez2pattern.kr after window.__data is filled.
// Produces ONLY aggregate pattern statistics (no chart is stored or reproduced).
(() => {
  const EDGES = [8, 11, 16, 21, 31, 46, 61];           // gap buckets in units (60 units = 1 beat)
  const gb = g => { for (let i = 0; i < EDGES.length; i++) if (g <= EDGES[i]) return i; return 7; };
  const tierOf = (cls, lv) => cls === 'NM' ? 0 : cls === 'HD' ? (lv <= 6 ? 0 : 1) : cls === 'MX' ? (lv <= 11 ? 1 : 2) : (lv <= 3 ? 1 : 2);
  const M = {};
  for (const mode of ['4B', '5B', '6B']) {
    const K = +mode[0];
    M[mode] = { t1: [{}, {}, {}], t2: [{}, {}, {}], size: [[], [], []], gap: [[], [], []], ln: [[0, 0], [0, 0], [0, 0]], lnLen: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], lvl: {}, charts: [0, 0, 0] };
  }
  const inc = (o, k, v) => { o[k] = (o[k] || 0) + (v || 1); };
  for (const [u, c] of Object.entries(window.__data)) {
    const S = M[c.mode]; if (!S || !c.notes || !c.notes.length) continue;
    const K = +c.mode[0], tier = tierOf(c.cls, c.lv);
    S.charts[tier]++;
    // dedupe tap+LN at same tick/lane
    const key = n => Math.round(n[0]) + ':' + n[1];
    const best = new Map();
    for (const n of c.notes) { if (n[1] < 0 || n[1] >= K) continue; const k = key(n); const p = best.get(k); if (!p || n[2] > p[2]) best.set(k, n); }
    const notes = [...best.values()].sort((a, b) => a[0] - b[0]);
    // events
    const ev = [];
    for (const n of notes) {
      const t = Math.round(n[0]);
      let e = ev[ev.length - 1];
      if (!e || e.t !== t) { e = { t, m: 0 }; ev.push(e); }
      e.m |= 1 << n[1];
      S.ln[tier][0]++;
      if (n[2] > 0) { S.ln[tier][1]++; const b = n[2] / 60; S.lnLen[tier][b <= 1 ? 0 : b <= 2 ? 1 : b <= 4 ? 2 : 3]++; }
    }
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i], sz = popc(e.m);
      S.size[tier][sz] = (S.size[tier][sz] || 0) + 1;
      if (i === 0) continue;
      const g = gb(e.t - ev[i - 1].t);
      S.gap[tier][g] = (S.gap[tier][g] || 0) + 1;
      const p1 = ev[i - 1].m;
      const t1 = S.t1[tier][g] = S.t1[tier][g] || {};
      inc(t1[p1] = t1[p1] || {}, e.m);
      if (i >= 2 && g <= 4 && popc(p1) === 1 && popc(ev[i - 2].m) === 1 && gb(ev[i - 1].t - ev[i - 2].t) === g) {
        const t2 = S.t2[tier][g] = S.t2[tier][g] || {};
        const k2 = ev[i - 2].m + ',' + p1;
        inc(t2[k2] = t2[k2] || {}, e.m);
      }
    }
    // density -> level table (beats-based, plus NPS when bpm is fixed)
    if (c.bpm[0] && c.bpm[0] === c.bpm[1] && ev.length > 20) {
      const spb = 60 / c.bpm[0];
      const W = 4 * 60, counts = [];
      let j = 0;
      for (let i = 0; i < notes.length; i++) { while (notes[j][0] < notes[i][0] - W) j++; counts.push(i - j + 1); }
      counts.sort((a, b) => b - a);
      const top = counts.slice(0, Math.max(1, Math.floor(counts.length * 0.15)));
      const peakNPB = top.reduce((a, b) => a + b, 0) / top.length / 4;
      const peakNPS = peakNPB / spb;
      const k = c.cls + c.lv;
      (S.lvl[k] = S.lvl[k] || []).push(Math.round(peakNPS * 100) / 100);
    }
  }
  function popc(x) { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; }
  // prune rare transitions (keeps the model statistical, not a copy of any chart)
  for (const S of Object.values(M)) {
    for (const tb of ['t1', 't2']) for (const tier of S[tb]) for (const g in tier) for (const p in tier[g]) {
      const row = tier[g][p];
      for (const n in row) if (row[n] < 3) delete row[n];
      if (!Object.keys(row).length) delete tier[g][p];
    }
    for (const k in S.lvl) { const a = S.lvl[k].sort((x, y) => x - y); S.lvl[k] = [a.length, a[Math.floor(a.length / 2)]]; }
  }
  window.__model = M;
  return JSON.stringify(M).length;
})();
