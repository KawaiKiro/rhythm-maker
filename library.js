// Song library stored on disk: <dir>/songs/<id>.<ext> + <dir>/library.json
const fs = require('fs/promises');
const path = require('path');

function createLibrary(dir) {
  const songsDir = path.join(dir, 'songs');
  const indexFile = path.join(dir, 'library.json');
  let queue = Promise.resolve();
  const serial = fn => (queue = queue.then(fn, fn));

  async function load() {
    try { const a = JSON.parse(await fs.readFile(indexFile, 'utf8')); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  async function save(list) {
    await fs.mkdir(dir, { recursive: true });
    const tmp = indexFile + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(list, null, 1));
    await fs.rename(tmp, indexFile);
  }
  const safeExt = ext => (/^[a-z0-9]{1,5}$/i.test(ext) ? ext.toLowerCase() : 'mp3');
  const fileOf = e => path.join(songsDir, e.id + '.' + safeExt(e.ext));
  const ALLOWED = ['name', 'duration', 'bpm', 'offset'];

  return {
    songsDir,
    list: () => serial(async () => {
      const list = await load();
      const ok = [];
      for (const e of list) { try { await fs.access(fileOf(e)); ok.push(e); } catch (_) {} }
      return ok.sort((a, b) => b.added - a.added);
    }),
    add: (name, ext, bytes) => serial(async () => {
      const list = await load();
      const size = bytes.byteLength;
      const dup = list.find(e => e.name === name && e.size === size);
      if (dup) return dup;
      const e = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name).slice(0, 200), ext: safeExt(ext), size, added: Date.now() };
      await fs.mkdir(songsDir, { recursive: true });
      await fs.writeFile(fileOf(e), Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
      list.push(e); await save(list);
      return e;
    }),
    read: id => serial(async () => {
      const e = (await load()).find(x => x.id === id);
      if (!e) throw new Error('not found');
      return fs.readFile(fileOf(e));
    }),
    update: (id, patch) => serial(async () => {
      const list = await load();
      const e = list.find(x => x.id === id);
      if (!e) return null;
      for (const k of ALLOWED) if (patch && k in patch) e[k] = patch[k];
      await save(list);
      return e;
    }),
    remove: id => serial(async () => {
      const list = await load();
      const e = list.find(x => x.id === id);
      if (!e) return false;
      try { await fs.unlink(fileOf(e)); } catch (_) {}
      await save(list.filter(x => x.id !== id));
      return true;
    })
  };
}
module.exports = { createLibrary };
