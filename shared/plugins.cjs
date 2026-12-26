'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const { createHash, verify, randomUUID } = require('node:crypto');

const supported = new Set(['fckcensor']);
const bundled = /* YMC_BUNDLED_PLUGIN */ null;
function newer(a,b) {
  const x=a.split('.').map(Number), y=b.split('.').map(Number);
  for (let i=0;i<3;i++) if (x[i]!==y[i]) return x[i]>y[i];
  return false;
}
const maxBytes = 2 * 1024 * 1024;

function unpack(raw, id, publicKey) {
  if (raw.length > maxBytes) throw Error('Слишком большой пакет.');
  const { manifest, signature, source } = JSON.parse(raw);
  if (typeof manifest !== 'string' || typeof source !== 'string' ||
      !verify('sha256', Buffer.from(manifest), publicKey, Buffer.from(signature, 'base64'))) {
    throw Error('Подпись пакета не совпадает.');
  }
  const meta = JSON.parse(manifest);
  if (meta.id !== id || meta.api !== 1 || !/^\d+\.\d+\.\d+$/.test(meta.version)) {
    throw Error('Несовместимая версия плагина.');
  }
  if (createHash('sha256').update(source).digest('hex') !== meta.sha256) {
    throw Error('Контрольная сумма пакета не совпадает.');
  }
  return { source, version: meta.version };
}

function attachPlugins(app, ipcMain, trusted, { key, local, download, releases }) {
  const root = path.join(app.getPath('userData'), 'ymc-plugins');
  const catalog = local && (process.platform === 'win32' ? path.join(process.env.APPDATA, 'YandexMusic', 'ymc-plugins', 'catalog') : local);
  let queue = Promise.resolve();
  async function handle(event, action, id) {
    if (!trusted(event) || !supported.has(id)) throw Error('Нет доступа к плагину.');
    const frame = event.senderFrame;
    const name = id + '.ymcp';
    const target = path.join(root, name);
    if (action === 'remove') {
      await fs.rm(target, { force: true });
      return { installed: false };
    }
    if (action === 'database') {
      await fs.access(target);
      if (catalog) {
        return fs.readFile(path.join(catalog, 'list_v2.json'), 'utf8');
      }
      const url = 'https://raw.githubusercontent.com/fcensor-data/FkCensorData/refs/heads/main/list_v2.json';
      return (await download(url, 32 * 1024 * 1024)).toString('utf8');
    }
    if (action !== 'load' && action !== 'install') throw Error('Неизвестная команда.');
    let raw;
    try {
      raw = action === 'load' ? await fs.readFile(target) : catalog
        ? await fs.readFile(path.join(catalog, name))
        : await download(releases + '/latest/download/' + name, maxBytes);
    } catch (error) {
      if (action === 'load' && error.code === 'ENOENT') return { installed: false };
      if (action!=='install' || catalog || !bundled) throw Error('Не удалось получить пакет плагина.');
      raw=Buffer.from(bundled,'base64');
    }
    // Upgrade only a previously installed package, never opt a new user in.
    // The local package and the embedded copy must both pass verification.
    let verified=unpack(raw,id,key);
    let upgrade=false;
    if (bundled && !catalog) {
      const bytes=Buffer.from(bundled,'base64');
      const embedded=unpack(bytes,id,key);
      if (newer(embedded.version,verified.version)) {
        raw=bytes;
        verified=embedded;
        upgrade=true;
      }
    }
    const {source,version}=verified;
    if (action === 'install' || upgrade) {
      await fs.mkdir(root, { recursive: true, mode: 0o700 });
      const tmp = target + '.' + randomUUID();
      try {
        await fs.writeFile(tmp, raw, { flag: 'wx', mode: 0o600 });
        await fs.rename(tmp, target);
      } finally { await fs.rm(tmp, { force: true }); }
    }
    if (!trusted(event) || frame !== event.sender.mainFrame) throw Error('Окно закрыто.');
    await frame.executeJavaScript(source);
    return { installed: true, version };
  }
  ipcMain.handle('ymc:plugin', (event, action, id) => {
    const run = () => handle(event, action, id).catch(error => ({
      error: action === 'database' ? (catalog ? 'Проверьте list_v2.json в локальном каталоге.' : 'Не удалось обновить базу замен.') : error.message
    }));
    if (action === 'database') return run();
    queue = queue.then(run, run);
    return queue;
  });
}
module.exports = { attachPlugins, unpack };
