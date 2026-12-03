const RG = require('../src/engine.js');
const fs = require('fs');
const MODEL = JSON.parse(fs.readFileSync(__dirname + '/../src/model.json', 'utf8'));
const buf = fs.readFileSync('/tmp/song/s.f32');
const x = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
function stats(ch, keys) {
  const ev = []; for (const n of ch.notes) { const e = ev[ev.length - 1]; if (e && Math.abs(e.t - n.t) < 1e-6) e.l.push(n.lane); else ev.push({ t: n.t, l: [n.lane] }); }
  let chords = 0, rep = 0, stair = 0, trill = 0, singles3 = 0, handSwitch = 0, pairs = 0;
  for (let i = 0; i < ev.length; i++) {
    if (ev[i].l.length > 1) chords++;
    if (i && ev[i].l.some(l => ev[i - 1].l.includes(l))) rep++;
    if (i >= 2 && ev[i].l.length === 1 && ev[i - 1].l.length === 1 && ev[i - 2].l.length === 1) {
      singles3++;
      const a = ev[i - 2].l[0], b = ev[i - 1].l[0], c = ev[i].l[0];
      if (b - a === c - b && Math.abs(b - a) === 1) stair++;
      if (a === c && a !== b) trill++;
    }
    if (i && ev[i].l.length === 1 && ev[i - 1].l.length === 1) { pairs++; const h = l => RG.LAYOUTS[keys].hands[l]; if (h(ev[i].l[0]) !== h(ev[i - 1].l[0])) handSwitch++; }
  }
  const pct = (a, b) => (b ? (100 * a / b).toFixed(0) : '-') + '%';
  return `notes ${ch.notes.length} lv ${ch.level} | chord ${pct(chords, ev.length)} LN ${pct(ch.stats.ln, ch.notes.length)} | stair ${pct(stair, singles3)} trill ${pct(trill, singles3)} handSwitch ${pct(handSwitch, pairs)} repeatLane ${pct(rep, ev.length)}`;
}
(async () => {
  const A = await RG.analyze([x], 44100);
  const tempo = RG.estimateTempo(A);
  console.log('duration', A.duration.toFixed(1), 'bpm', tempo.bpm, 'offset', tempo.offset);
  for (const keys of [4, 5, 6]) for (const d of ['EASY', 'HARD', 'MAXIMUM']) {
    RG.MODEL = null; const a = RG.generate(A, tempo, keys, d, 7);
    RG.MODEL = MODEL; const b = RG.generate(A, tempo, keys, d, 7);
    const iss = RG.validate(b, keys, d);
    console.log(`${keys}B ${d.padEnd(7)}\n   규칙  ${stats(a, keys)}\n   학습  ${stats(b, keys)}  issues ${iss.length} ${iss.slice(0,2)}`);
  }
})();
