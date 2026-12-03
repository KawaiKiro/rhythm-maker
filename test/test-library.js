const { createLibrary } = require('../library');
const os = require('os'), path = require('path'), fs = require('fs');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rmlib-'));
  let lib = createLibrary(dir);
  const a = await lib.add('Song A', 'mp3', new Uint8Array([1, 2, 3]));
  const dup = await lib.add('Song A', 'mp3', new Uint8Array([1, 2, 3]));
  const b = await lib.add('Song B', '../../evil', new Uint8Array([9, 9]));
  console.assert(a.id === dup.id, 'dedupe');
  console.assert(b.ext === 'mp3', 'ext sanitized');
  await lib.update(a.id, { bpm: 150, offset: 0.25, id: 'hack' });
  lib = createLibrary(dir); // simulate restart
  const list = await lib.list();
  console.assert(list.length === 2, 'persist count');
  const ea = list.find(e => e.id === a.id);
  console.assert(ea && ea.bpm === 150, 'persist meta');
  const buf = await lib.read(a.id);
  console.assert(buf.length === 3 && buf[2] === 3, 'read bytes');
  await lib.remove(b.id);
  console.assert((await lib.list()).length === 1, 'remove');
  console.log('library ok', JSON.stringify(await lib.list()));
})();
