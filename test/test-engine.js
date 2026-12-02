const RG = require('../src/engine.js');

function synth(bpm, dur, sr, phase, seed) {
  const n = Math.floor(dur * sr), x = new Float32Array(n);
  let s = seed || 1; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  const beat = 60 / bpm, onsets = [];
  const add = (t, kind) => {
    const i0 = Math.floor(t * sr);
    for (let i = 0; i < sr * 0.25 && i0 + i < n; i++) {
      const tt = i / sr;
      let v = 0;
      if (kind === 'kick') v = Math.sin(2 * Math.PI * (60 + 80 * Math.exp(-tt * 30)) * tt) * Math.exp(-tt * 12) * 0.9;
      if (kind === 'snare') v = rnd() * Math.exp(-tt * 20) * 0.5;
      if (kind === 'hat') v = rnd() * Math.exp(-tt * 60) * 0.25;
      x[i0 + i] += v;
    }
  };
  for (let k = 0; phase + k * beat < dur - 0.5; k++) {
    const t = phase + k * beat;
    const sec = Math.floor(t / 15) % 2; // alternate calm / busy sections
    if (k % 2 === 0) add(t, 'kick'); else add(t, 'snare');
    onsets.push(t);
    add(t + beat / 2, 'hat'); onsets.push(t + beat / 2);
    if (sec === 1) { add(t + beat / 4, 'hat'); add(t + 3 * beat / 4, 'hat'); }
  }
  // pad
  for (let i = 0; i < n; i++) { const t = i / sr; if (Math.floor(t / 15) % 2 === 1) x[i] += 0.08 * Math.sin(2 * Math.PI * 220 * t); }
  return { x, onsets };
}

(async () => {
  for (const [bpm, phase] of [[128, 0.37], [174, 0.81], [95, 0.12], [150, 1.05]]) {
    const sr = 44100, { x, onsets } = synth(bpm, 60, sr, phase, bpm);
    const t0 = Date.now();
    const A = await RG.analyze([x], sr);
    const tempo = RG.estimateTempo(A);
    const beat = 60 / bpm;
    const phErr = (((tempo.offset - phase) % beat) + beat * 1.5) % beat - beat / 2;
    console.log(`BPM true ${bpm} est ${tempo.bpm} offset ${tempo.offset} phaseErr ${(phErr * 1000).toFixed(1)}ms analyze ${Date.now() - t0}ms`);
    for (const keys of [4, 5, 6]) for (const d of ['EASY', 'HARD', 'MAXIMUM']) {
      const ch = RG.generate(A, tempo, keys, d, 42);
      const iss = RG.validate(ch, keys, d, tempo.bpm);
      // timing error to nearest onset
      let err = 0; for (const nn of ch.notes) { let m = 9; for (const o of onsets) m = Math.min(m, Math.abs(o - nn.t)); err += m; }
      if (keys === 4 || iss.length) console.log(`  ${keys}B ${d.padEnd(7)} notes ${ch.stats.count} LN ${ch.stats.ln} peakNPS ${ch.stats.peakNPS} lv ${ch.level} meanErr ${(err / ch.notes.length * 1000).toFixed(1)}ms issues ${iss.length} ${iss.slice(0, 3)}`);
    }
  }
})();
