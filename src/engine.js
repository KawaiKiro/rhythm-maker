/* RhythmMaker engine: audio analysis + rule-based chart generation (no DOM). */
(function (root) {
  'use strict';
  const RG = {};

  // ---------- FFT ----------
  function makeFFT(n) {
    const levels = Math.round(Math.log2(n));
    const rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      let x = i, r = 0;
      for (let b = 0; b < levels; b++) { r = (r << 1) | (x & 1); x >>= 1; }
      rev[i] = r;
    }
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    return function (re, im) {
      for (let i = 0; i < n; i++) {
        const j = rev[i];
        if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
      }
      for (let size = 2; size <= n; size <<= 1) {
        const half = size >> 1, step = n / size;
        for (let i = 0; i < n; i += size) {
          for (let j = i, k = 0; j < i + half; j++, k += step) {
            const l = j + half;
            const tre = re[l] * cos[k] + im[l] * sin[k];
            const tim = -re[l] * sin[k] + im[l] * cos[k];
            re[l] = re[j] - tre; im[l] = im[j] - tim;
            re[j] += tre; im[j] += tim;
          }
        }
      }
    };
  }

  function percentile(arr, p) {
    const a = Array.from(arr).filter(v => v > 0).sort((x, y) => x - y);
    if (!a.length) return 1;
    return a[Math.min(a.length - 1, Math.floor(a.length * p))] || 1;
  }
  function smooth(arr, radius) {
    const n = arr.length, out = new Float32Array(n);
    let sum = 0, cnt = 0;
    for (let i = 0; i < Math.min(n, radius); i++) { sum += arr[i]; cnt++; }
    for (let i = 0; i < n; i++) {
      const add = i + radius, rem = i - radius - 1;
      if (add < n) { sum += arr[add]; cnt++; }
      if (rem >= 0) { sum -= arr[rem]; cnt--; }
      out[i] = sum / cnt;
    }
    return out;
  }

  const tick = () => new Promise(r => setTimeout(r, 0));

  // ---------- Analysis ----------
  // channels: array of Float32Array, sr: sample rate
  RG.analyze = async function (channels, sr, onProgress) {
    const d = Math.max(1, Math.round(sr / 22050));
    const sr2 = sr / d;
    const len = Math.floor(channels[0].length / d);
    const mono = new Float32Array(len);
    const nc = channels.length;
    for (let i = 0; i < len; i++) {
      let s = 0;
      for (let k = 0; k < d; k++) for (let c = 0; c < nc; c++) s += channels[c][i * d + k];
      mono[i] = s / (d * nc);
    }
    const N = 1024, hop = Math.round(sr2 / 100), fps = sr2 / hop;
    const nF = Math.max(1, Math.floor((len - N) / hop) + 1);
    const fft = makeFFT(N);
    const win = new Float64Array(N);
    for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
    const binHz = sr2 / N;
    const bLow = Math.max(2, Math.round(150 / binHz)), bMid = Math.round(2500 / binHz), bTop = Math.min(N / 2, Math.round(11000 / binHz));
    const low = new Float32Array(nF), mid = new Float32Array(nF), high = new Float32Array(nF), rms = new Float32Array(nF);
    let prev = new Float64Array(N / 2), cur = new Float64Array(N / 2);
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let f = 0; f < nF; f++) {
      const o = f * hop;
      let e = 0;
      for (let i = 0; i < N; i++) { const v = mono[o + i] || 0; e += v * v; re[i] = v * win[i]; im[i] = 0; }
      rms[f] = Math.sqrt(e / N);
      fft(re, im);
      let l = 0, m = 0, h = 0;
      for (let b = 1; b < bTop; b++) {
        const mag = Math.log(1 + 100 * Math.sqrt(re[b] * re[b] + im[b] * im[b]));
        cur[b] = mag;
        const df = mag - prev[b];
        if (df > 0) { if (b < bLow) l += df; else if (b < bMid) m += df; else h += df; }
      }
      low[f] = l; mid[f] = m; high[f] = h;
      const t = prev; prev = cur; cur = t;
      if ((f & 2047) === 0) { if (onProgress) onProgress(f / nF); await tick(); }
    }
    // normalize each band & combine
    function norm(a, wt) {
      const sm = smooth(a, 25);
      const out = new Float32Array(a.length);
      for (let i = 0; i < a.length; i++) out[i] = Math.max(0, a[i] - sm[i]);
      const p = percentile(out, 0.985);
      for (let i = 0; i < a.length; i++) out[i] = Math.min(1.5, out[i] / p) * wt;
      return out;
    }
    const nl = norm(low, 1), nm = norm(mid, 1), nh = norm(high, 1);
    const env = new Float32Array(nF);
    for (let i = 0; i < nF; i++) env[i] = 0.45 * nl[i] + 0.35 * nm[i] + 0.2 * nh[i];
    const pe = percentile(env, 0.985);
    for (let i = 0; i < nF; i++) env[i] = Math.min(1.5, env[i] / pe);
    const rp = percentile(rms, 0.95);
    const rmsN = new Float32Array(nF);
    for (let i = 0; i < nF; i++) rmsN[i] = Math.min(1.2, rms[i] / rp);
    const inten = smooth(rmsN, Math.round(fps));
    if (onProgress) onProgress(1);
    return {
      fps, t0: (N / 2) / sr2 - RG.LATENCY_FIX, nF, duration: channels[0].length / sr,
      env, low: nl, mid: nm, high: nh, rms: rmsN, intensity: inten
    };
  };
  RG.LATENCY_FIX = -0.011; // calibrated by tests (flux peak lag)

  function frameOf(A, t) { return (t - A.t0) * A.fps; }
  function timeOf(A, f) { return A.t0 + f / A.fps; }
  function interp(arr, x) {
    const i = Math.floor(x);
    if (i < 0 || i + 1 >= arr.length) return 0;
    const fr = x - i;
    return arr[i] * (1 - fr) + arr[i + 1] * fr;
  }
  function peakNear(arr, A, t, radiusSec) {
    const c = frameOf(A, t), r = radiusSec * A.fps;
    let best = 0;
    for (let i = Math.max(0, Math.floor(c - r)); i <= Math.min(arr.length - 1, Math.ceil(c + r)); i++) if (arr[i] > best) best = arr[i];
    return best;
  }

  // ---------- Tempo ----------
  RG.estimateTempo = function (A) {
    const env = A.env, n = env.length, fps = A.fps;
    let mean = 0; for (let i = 0; i < n; i++) mean += env[i]; mean /= n;
    const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = env[i] - mean;
    const minLag = Math.floor(60 * fps / 210), maxLag = Math.ceil(60 * fps / 60);
    const ac = new Float64Array(maxLag * 2 + 2);
    for (let lag = minLag; lag <= Math.min(maxLag * 2, n - 1); lag++) {
      let s = 0; for (let i = 0; i + lag < n; i++) s += x[i] * x[i + lag];
      ac[lag] = s / (n - lag);
    }
    let bestLag = minLag, bestS = -Infinity;
    for (let lag = minLag; lag <= maxLag; lag++) {
      const bpm = 60 * fps / lag;
      const w = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 140) / 0.85, 2));
      const s = (ac[lag] + 0.5 * (ac[2 * lag] || 0)) * w;
      if (s > bestS) { bestS = s; bestLag = lag; }
    }
    const bpm0 = 60 * fps / bestLag;
    function comb(bpm) {
      const P = 60 * fps / bpm;
      let best = -1, bestPh = 0;
      for (let ph = 0; ph < P; ph += 0.5) {
        let s = 0, c = 0;
        for (let p = ph; p < n - 1; p += P) { s += interp(env, p); c++; }
        s /= c;
        if (s > best) { best = s; bestPh = ph; }
      }
      return { score: best, phase: bestPh };
    }
    let best = { bpm: bpm0, score: -1, phase: 0 };
    for (let b = bpm0 * 0.965; b <= bpm0 * 1.035; b += 0.02) {
      const r = comb(b);
      if (r.score > best.score) best = { bpm: b, score: r.score, phase: r.phase };
    }
    const rb = Math.round(best.bpm);
    if (Math.abs(rb - best.bpm) < 0.7) {
      const r = comb(rb);
      if (r.score >= best.score * 0.97) best = { bpm: rb, score: r.score, phase: r.phase };
    }
    if (best.bpm < 90) {
      const r2 = comb(best.bpm * 2);
      if (r2.score >= best.score * 0.55) best = { bpm: best.bpm * 2, score: r2.score, phase: r2.phase };
    }
    const beat = 60 / best.bpm;
    let first = timeOf(A, best.phase);
    first = ((first % beat) + beat) % beat;
    // downbeat by low band energy
    let bestO = 0, bestL = -1;
    for (let o = 0; o < 4; o++) {
      let s = 0;
      for (let t = first + o * beat; t < A.duration; t += 4 * beat) s += peakNear(A.low, A, t, 0.03);
      if (s > bestL) { bestL = s; bestO = o; }
    }
    let offset = first + bestO * beat;
    while (offset - 4 * beat >= 0) offset -= 4 * beat;
    return { bpm: Math.round(best.bpm * 100) / 100, offset: Math.round(offset * 1000) / 1000 };
  };

  // ---------- RNG ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- Difficulty presets ----------
  RG.DIFFS = {
    EASY: { thr: [0.32, 0.8, 9], fill: 9, maxNPS: 4.2, minGapBeat: 0.5, minGapMs: 230, chordMax: 2, chordThr: 0.95, chordP: 0.45,
      jackMs: 480, lnP: 0.3, lnMinBeat: 1.5, overlapLN: false, sameHandMs: 0 },
    HARD: { thr: [0.17, 0.42, 0.95], fill: 0.5, maxNPS: 9, minGapBeat: 0.25, minGapMs: 95, chordMax: 2, chordThr: 0.62, chordP: 0.55,
      jackMs: 230, lnP: 0.32, lnMinBeat: 1, overlapLN: true, sameHandMs: 120 },
    MAXIMUM: { thr: [0.07, 0.2, 0.42], fill: 0.3, maxNPS: 16, minGapBeat: 0.25, minGapMs: 60, chordMax: 3, chordThr: 0.45, chordP: 0.65,
      jackMs: 150, lnP: 0.36, lnMinBeat: 1, overlapLN: true, sameHandMs: 75 }
  };

  RG.LAYOUTS = {
    4: { hands: ['L', 'L', 'R', 'R'], keys: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'], labels: ['D', 'F', 'J', 'K'] },
    5: { hands: ['L', 'L', 'C', 'R', 'R'], keys: ['KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK'], labels: ['D', 'F', 'SPACE', 'J', 'K'] },
    6: { hands: ['L', 'L', 'L', 'R', 'R', 'R'], keys: ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'], labels: ['S', 'D', 'F', 'J', 'K', 'L'] }
  };

  // ---------- Generator ----------
  // returns { notes:[{t,lane,e}], level, stats }
  RG.generate = function (A, tempo, keys, diffName, seed) {
    const P = RG.DIFFS[diffName];
    const L = RG.LAYOUTS[keys];
    const R = rng((seed || 1) * 7919 + keys * 31 + diffName.length * 101);
    const beat = 60 / tempo.bpm, q = beat / 4;
    const start = Math.max(0.6, tempo.offset);
    const end = A.duration - 0.3;

    // 1) candidates on 16th grid
    let cands = [];
    let g0 = Math.ceil((start - tempo.offset) / q - 1e-6);
    for (let g = g0; ; g++) {
      const t = tempo.offset + g * q;
      if (t > end) break;
      const lvl = g % 4 === 0 ? 0 : g % 2 === 0 ? 1 : 2;
      const s = peakNear(A.env, A, t, 0.028);
      const inten = interp(A.intensity, frameOf(A, t));
      if (inten < 0.06) continue; // silence
      const scale = 1.3 - 0.6 * Math.min(1, inten);
      let ok = s >= P.thr[lvl] * scale;
      if (!ok && lvl === 0 && inten > P.fill && s > 0.03) ok = true;
      if (diffName === 'EASY' && lvl === 0 && g % 8 === 0 && inten > 0.35 && s > 0.12) ok = true;
      if (ok) cands.push({ t, g, lvl, s, inten,
        lo: peakNear(A.low, A, t, 0.028), hi: peakNear(A.high, A, t, 0.028), score: s + (2 - lvl) * 0.12 + (g % 16 === 0 ? 0.1 : 0) });
    }
    // 2) min gap (keep stronger)
    const minGap = Math.max(P.minGapBeat * beat, P.minGapMs / 1000) - 1e-4;
    let kept = [];
    for (const c of cands) {
      const last = kept[kept.length - 1];
      if (last && c.t - last.t < minGap) { if (c.score > last.score) kept[kept.length - 1] = c; }
      else kept.push(c);
    }
    // also remove isolated 16ths in HARD (keep 16th only as part of pairs) - comfort
    // 3) density cap (sliding 1s window)
    let changed = true, guard = 0;
    while (changed && guard++ < 5000) {
      changed = false;
      let j = 0;
      for (let i = 0; i < kept.length; i++) {
        while (kept[j].t < kept[i].t - 1) j++;
        const cnt = i - j + 1;
        const cap = P.maxNPS * (0.55 + 0.45 * Math.min(1, kept[i].inten));
        if (cnt > cap) {
          let w = j;
          for (let k = j; k <= i; k++) if (kept[k].score < kept[w].score) w = k;
          kept.splice(w, 1); changed = true; break;
        }
      }
    }

    // 4) lanes, chords, long notes
    const LM = RG.patternModel(keys, diffName);
    const notes = [];
    const laneLast = new Array(keys).fill(-99);
    const laneBusy = new Array(keys).fill(-1);
    let prev = null, prev2 = null, prevGap = 0, runMode = null, runDir = 1;
    const handOf = l => L.hands[l];
    for (let i = 0; i < kept.length; i++) {
      const c = kept[i];
      const t = c.t;
      const next = kept[i + 1];
      const gapPrev = prev ? t - prev.t : 9;
      const gapNext = next ? next.t - t : 9;
      // chord size
      let size = 1;
      const strongEnough = c.s >= P.chordThr * (1.15 - 0.3 * Math.min(1, c.inten));
      if (strongEnough && R() < (LM ? LM.chordP : P.chordP)) {
        if (diffName === 'EASY') { if (c.lvl === 0 && c.g % 8 === 0) size = 2; }
        else if (diffName === 'HARD') { if (c.lvl <= 1 && gapPrev >= beat / 2 - 1e-4) size = 2; }
        else {
          if (c.lvl <= 1) size = 2;
          if (c.lvl === 0 && c.lo > 0.7 && c.s > 0.8 && R() < 0.5) size = 3;
          if (keys === 6 && size === 3 && c.s > 1.1 && R() < 0.3) size = 4;
        }
      }
      size = Math.min(size, P.chordMax + (keys === 6 && diffName === 'MAXIMUM' ? 1 : 0));
      // run tracking
      const inRun = prev && gapPrev <= beat / 2 + 1e-4 && Math.abs(gapPrev - prevGap) < 1e-3;
      if (!inRun) { runMode = R() < 0.45 ? 'stair' : R() < 0.5 ? 'trill' : 'free'; runDir = R() < 0.5 ? 1 : -1; }
      // busy hands
      const busyHands = new Set();
      for (let l = 0; l < keys; l++) if (laneBusy[l] > t - 1e-4) busyHands.add(handOf(l));
      const pitch = (c.hi + 0.01) / (c.lo + c.hi + 0.02); // 0 low .. 1 high
      const chosen = [];
      if (LM) {
        // learned pattern model: sample a lane set given the previous events and the gap
        const allowed = [];
        for (let l = 0; l < keys; l++) {
          if (laneBusy[l] > t - 1e-4) continue;
          if (busyHands.has(handOf(l)) && !(keys === 6 && diffName === 'MAXIMUM')) continue;
          if ((t - laneLast[l]) * 1000 < P.jackMs) continue;
          allowed.push(l);
        }
        const pick = LM.pick({ allowed, size, gapBeats: gapPrev / beat, prev: prev && prev.mask, prev2: prev2 && prev2.mask,
          prevGapBeats: prevGap / beat, pitch, rand: R, easy: diffName === 'EASY', hands: L.hands, recent: laneLast.map(x => t - x) });
        if (pick) for (let l = 0; l < keys; l++) if (pick & (1 << l)) chosen.push(l);
      }
      if (!chosen.length) for (let k = 0; k < size; k++) {
        let bestL = -1, bestSc = -Infinity;
        for (let l = 0; l < keys; l++) {
          if (chosen.includes(l)) continue;
          if (laneBusy[l] > t - 1e-4) continue;
          const h = handOf(l);
          if (busyHands.has(h) && !(keys === 6 && diffName === 'MAXIMUM')) continue;
          const lg = (t - laneLast[l]) * 1000;
          if (lg < P.jackMs) continue;
          let sc = R() * 0.7;
          const pos = keys === 1 ? 0.5 : l / (keys - 1);
          sc -= 1.2 * Math.pow(pos - pitch, 2);
          if (lg < P.jackMs * 2) sc -= 1;
          if (prev && prev.lanes.includes(l) && gapPrev < beat) sc -= 0.9;
          if (prev && gapPrev * 1000 < Math.max(P.sameHandMs, 1) * 1.6 && h !== 'C') {
            const ph = prev.lanes.map(handOf);
            if (ph.includes(h)) sc -= (gapPrev * 1000 < P.sameHandMs ? 6 : 1.4);
          }
          if (h === 'C') { sc += c.lvl === 0 && c.lo > 0.5 ? 0.6 : -0.4; if (prev && prev.lanes.includes(l)) sc -= 1; }
          if (inRun && prev && prev.lanes.length === 1) {
            if (runMode === 'stair') { const tgt = prev.lanes[0] + runDir; if (l === tgt) sc += 1.6; }
            if (runMode === 'trill' && prev2 && prev2.lanes.length === 1 && l === prev2.lanes[0]) sc += 1.6;
          }
          if (k > 0) {
            const hs = chosen.map(handOf);
            if (size === 2 && !hs.includes(h)) sc += diffName === 'EASY' ? 5 : 1.2;
            if (diffName === 'EASY' && hs.includes(h)) sc -= 5;
          }
          if (sc > bestSc) { bestSc = sc; bestL = l; }
        }
        if (bestL < 0) break;
        chosen.push(bestL);
      }
      if (runMode === 'stair' && chosen.length === 1 && prev && prev.lanes.length === 1) {
        const tgt = prev.lanes[0] + runDir;
        if (chosen[0] !== tgt || tgt <= 0 || tgt >= keys - 1) runDir = -runDir;
      }
      if (!chosen.length) continue;
      // long notes
      let e = null;
      if (chosen.length === 1 || diffName === 'MAXIMUM') {
        const sustainEnd = Math.min(end, t + 4 * beat);
        let sus = 0, cnt = 0;
        for (let tt = t + q; tt < sustainEnd; tt += q) { sus += interp(A.rms, frameOf(A, tt)); cnt++; }
        sus = cnt ? sus / cnt : 0;
        const r0 = Math.max(0.05, interp(A.rms, frameOf(A, t + 0.03)));
        const sustained = sus / r0 > 0.72 && c.inten > 0.25;
        if (sustained && gapNext >= P.lnMinBeat * beat - 1e-4 && R() < (LM ? LM.lnP : P.lnP)) {
          let len = Math.min(gapNext - beat / 2, 4 * beat);
          len = Math.floor(len / q + 1e-6) * q;
          if (len >= beat - 1e-4) e = t + len;
        } else if (P.overlapLN && sustained && c.lvl === 0 && R() < (LM ? LM.lnP : P.lnP) * 0.45) {
          e = t + (R() < 0.5 ? 1 : 2) * beat;
        }
      }
      const lanesOut = chosen.slice().sort((a, b) => a - b);
      lanesOut.forEach((l, idx) => {
        const ee = idx === 0 ? e : null; // only one LN per chord
        notes.push({ t, lane: l, e: ee });
        laneLast[l] = ee ? ee : t;
        if (ee) laneBusy[l] = ee + q * 0.5;
      });
      prev2 = prev; prevGap = gapPrev;
      prev = { t, lanes: lanesOut, mask: lanesOut.reduce((m, l) => m | (1 << l), 0) };
    }
    notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
    // stats & level
    const dur = Math.max(1, A.duration);
    const counts = [];
    for (let w = 0; w < dur; w += 1) {
      let c = 0; for (const n of notes) if (n.t >= w && n.t < w + 2) c++;
      counts.push(c / 2);
    }
    const sorted = counts.slice().sort((a, b) => b - a);
    const top = sorted.slice(0, Math.max(1, Math.floor(sorted.length * 0.15)));
    const peak = top.reduce((a, b) => a + b, 0) / top.length;
    const lnCount = notes.filter(n => n.e).length;
    let level = Math.max(1, Math.min(15, Math.round(1 + peak * 0.95 + (lnCount / Math.max(1, notes.length)) * 2)));
    const learnedLv = RG.levelFromModel(keys, notes, beat);
    if (learnedLv) level = learnedLv;
    return { notes, level, stats: { count: notes.length, ln: lnCount, peakNPS: Math.round(peak * 10) / 10, density: counts } };
  };

  RG.validate = function (chart, keys, diffName, bpm) {
    const P = RG.DIFFS[diffName];
    const issues = [];
    const byLane = {};
    for (const n of chart.notes) (byLane[n.lane] = byLane[n.lane] || []).push(n);
    for (const l in byLane) {
      const a = byLane[l];
      for (let i = 1; i < a.length; i++) {
        const prevEnd = a[i - 1].e || a[i - 1].t;
        if ((a[i].t - prevEnd) * 1000 < P.jackMs - 1) issues.push('jack lane ' + l + ' at ' + a[i].t.toFixed(3));
      }
    }
    const byT = {};
    for (const n of chart.notes) byT[n.t.toFixed(4)] = (byT[n.t.toFixed(4)] || 0) + 1;
    for (const k in byT) if (byT[k] > P.chordMax + (keys === 6 ? 1 : 0)) issues.push('chord ' + byT[k] + ' at ' + k);
    // notes inside LN on same lane
    for (const n of chart.notes) if (n.e) for (const m of chart.notes) if (m !== n && m.lane === n.lane && m.t > n.t && m.t <= n.e) issues.push('in-LN at ' + m.t);
    return issues;
  };

  // ---------- learned pattern model (aggregate statistics from public charts) ----------
  // RG.MODEL = { '4B': { t1:[tier]{gap:{prevMask:{nextMask:count}}}, t2:[tier]{gap:{"p2,p1":{next:count}}}, size, gap, ln, lnLen, lvl } }
  const GAP_EDGES = [8, 11, 16, 21, 31, 46, 61];
  const gapBucket = beats => { const u = beats * 60; for (let i = 0; i < GAP_EDGES.length; i++) if (u <= GAP_EDGES[i] + 0.5) return i; return 7; };
  const popc = x => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };
  const TIER = { EASY: 0, HARD: 1, MAXIMUM: 2 };
  const modelCache = {};
  RG.patternModel = function (keys, diffName) {
    const M = RG.MODEL && RG.MODEL[keys + 'B'];
    if (!M) return null;
    const ck = keys + diffName;
    if (modelCache[ck]) return modelCache[ck];
    const tier = TIER[diffName];
    // merged (all tiers) fallback tables
    const merge = tb => { const out = {}; for (const T of M[tb]) for (const g in T) for (const p in T[g]) for (const n in T[g][p]) {
      out[g] = out[g] || {}; out[g][p] = out[g][p] || {}; out[g][p][n] = (out[g][p][n] || 0) + T[g][p][n]; } return out; };
    const all1 = merge('t1'), all2 = merge('t2');
    const rowOf = (T, g, p) => { const r = T && T[g] && T[g][p]; if (!r) return null; let tot = 0; for (const k in r) tot += r[k]; return tot >= 8 ? r : null; };
    const sz = M.size[tier] || [], szTot = sz.reduce((a, b) => a + (b || 0), 0) || 1;
    const chordRate = sz.slice(2).reduce((a, b) => a + (b || 0), 0) / szTot;
    const ln = M.ln[tier] || [1, 0];
    const lnRate = ln[0] ? ln[1] / ln[0] : 0;
    const allMasks = [];
    for (let m = 1; m < (1 << keys); m++) allMasks.push(m);
    const api = {
      chordP: Math.max(0.1, Math.min(0.9, chordRate * 1.5)),
      lnP: Math.max(0.12, Math.min(0.6, lnRate * 6)),
      pick(o) {
        const allowedMask = o.allowed.reduce((m, l) => m | (1 << l), 0);
        const size = Math.min(o.size, o.allowed.length);
        if (!size) return 0;
        const cands = allMasks.filter(m => (m & ~allowedMask) === 0 && popc(m) === size);
        if (!cands.length) return 0;
        const g = gapBucket(o.gapBeats);
        let row = null;
        if (o.prev && o.prev2 && popc(o.prev) === 1 && popc(o.prev2) === 1 && g <= 4 && gapBucket(o.prevGapBeats) === g)
          row = rowOf(M.t2[tier], g, o.prev2 + ',' + o.prev) || rowOf(all2, g, o.prev2 + ',' + o.prev);
        let fromT2 = !!row;
        if (!row && o.prev) row = rowOf(M.t1[tier], g, o.prev) || rowOf(all1, g, o.prev);
        // first-order rows can't see stairs; when no second-order row exists, gently continue a running stair
        let stairNext = -1;
        if (!fromT2 && o.prev && o.prev2 && popc(o.prev) === 1 && popc(o.prev2) === 1 && g <= 4) {
          const a = Math.log2(o.prev2), b = Math.log2(o.prev);
          if (Math.abs(b - a) === 1) stairNext = 1 << (2 * b - a);
        }
        let tot = 0; if (row) for (const k in row) tot += row[k];
        const w = cands.map(m => {
          let p = row ? ((row[m] || 0) + 0.3) / (tot + 0.3 * cands.length) : 1 / cands.length;
          // light musical bias: low sounds lean left, high sounds lean right
          let pos = 0, n = 0; for (let l = 0; l < o.allowed.length + 8 && l < 8; l++) if (m & (1 << l)) { pos += l; n++; }
          pos = o.hands.length > 1 ? pos / n / (o.hands.length - 1) : 0.5;
          p *= Math.exp(-0.8 * Math.pow(pos - o.pitch, 2));
          if (m === stairNext) p *= 2.2;
          if (o.easy && n === 2) { const hs = []; for (let l = 0; l < 8; l++) if (m & (1 << l)) hs.push(o.hands[l]); if (hs[0] === hs[1]) p *= 0.05; }
          return p;
        });
        const sum = w.reduce((a, b) => a + b, 0);
        let r = o.rand() * sum;
        for (let i = 0; i < cands.length; i++) { r -= w[i]; if (r <= 0) return cands[i]; }
        return cands[cands.length - 1];
      }
    };
    modelCache[ck] = api;
    return api;
  };
  // level calibration: compare our chart's peak density with official charts' peak density per level (NM/HD/MX scale)
  RG.levelFromModel = function (keys, notes, beatSec) {
    const M = RG.MODEL && RG.MODEL[keys + 'B'];
    if (!M || !M.lvl || notes.length < 20) return 0;
    const pts = [];
    for (let lv = 1; lv <= 15; lv++) {
      let n = 0, s = 0;
      for (const cls of ['NM', 'HD', 'MX']) { const e = M.lvl[cls + lv]; if (e) { n += e[0]; s += e[0] * e[1]; } }
      if (n) pts.push([lv, s / n]);
    }
    if (pts.length < 4) return 0;
    for (let i = 1; i < pts.length; i++) pts[i][1] = Math.max(pts[i][1], pts[i - 1][1] + 0.01);
    const W = 4 * beatSec, counts = [];
    let j = 0;
    for (let i = 0; i < notes.length; i++) { while (notes[j].t < notes[i].t - W) j++; counts.push(i - j + 1); }
    counts.sort((a, b) => b - a);
    const top = counts.slice(0, Math.max(1, Math.floor(counts.length * 0.15)));
    const nps = top.reduce((a, b) => a + b, 0) / top.length / W;
    if (nps <= pts[0][1]) return pts[0][0];
    for (let i = 1; i < pts.length; i++) if (nps <= pts[i][1]) {
      const [l0, v0] = pts[i - 1], [l1, v1] = pts[i];
      return Math.round(l0 + (l1 - l0) * (nps - v0) / (v1 - v0));
    }
    return Math.min(15, pts[pts.length - 1][0] + Math.round((nps - pts[pts.length - 1][1]) / 1.5));
  };

  // ---------- DJMAX-style lane randomizers ----------
  // notes: [{t, lane, e}] (seconds or ms - only relative order matters; jackGap in same unit)
  RG.RANDOM_MODES = ['OFF', 'RANDOM', 'HALF', 'MAX'];
  RG.applyRandom = function (notes, keys, mode, rand, jackGap) {
    rand = rand || Math.random;
    const out = notes.map(n => Object.assign({}, n));
    if (mode === 'OFF' || !mode || keys < 2) return out;
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    const ident = p => p.every((v, i) => v === i);
    if (mode === 'RANDOM' || mode === 'HALF') {
      let perm, tries = 0;
      do {
        if (mode === 'RANDOM') perm = shuffle([...Array(keys).keys()]);
        else {
          const half = Math.floor(keys / 2), left = [...Array(half).keys()], right = left.map(i => keys - half + i);
          perm = [...Array(keys).keys()];
          const sl = shuffle(left.slice()), sr = shuffle(right.slice());
          left.forEach((l, i) => perm[l] = sl[i]); right.forEach((r, i) => perm[r] = sr[i]);
        }
      } while (ident(perm) && ++tries < 20);
      out.forEach(n => n.lane = perm[n.lane]);
      return out;
    }
    // MAX: every note (chord) gets new lanes; respects held long notes and avoids fast jacks when possible
    out.sort((a, b) => a.t - b.t || a.lane - b.lane);
    const busy = new Array(keys).fill(-Infinity), last = new Array(keys).fill(-Infinity);
    jackGap = jackGap || 0;
    for (let i = 0; i < out.length;) {
      let j = i; while (j < out.length && Math.abs(out[j].t - out[i].t) < 1e-6) j++;
      const t = out[i].t, used = [];
      for (let k = i; k < j; k++) {
        const free = [...Array(keys).keys()].filter(l => busy[l] < t && !used.includes(l));
        const comfy = free.filter(l => t - last[l] >= jackGap);
        const pool = comfy.length ? comfy : free;
        const l = pool.length ? pool[Math.floor(rand() * pool.length)] : out[k].lane;
        out[k].lane = l; used.push(l);
        last[l] = out[k].e || t;
        if (out[k].e) busy[l] = out[k].e;
      }
      i = j;
    }
    return out;
  };

  root.RG = RG;
  if (typeof module !== 'undefined') module.exports = RG;
})(typeof window !== 'undefined' ? window : globalThis);
