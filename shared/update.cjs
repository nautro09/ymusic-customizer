'use strict';

const { createHash, verify } = require('node:crypto');
const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);
const VERSION = '0.15.11';
const attachRecap = /* YMC_RECAP */ null;
const attachPlugins = /* YMC_PLUGINS */ null;
const localCatalog = /* YMC_LOCAL_CATALOG */ null;
const pluginKey = /* YMC_PLUGIN_KEY */ null;
const attachMornye = /* YMC_MORNYE_MAIN */ null;
const RELEASES = 'https://github.com/nautro09/ymusic-customizer/releases';
const LATEST = RELEASES + '/latest/download/';
const KEY = '__YMC_UPDATE_PUBLIC_KEY__';
const PACKAGE = {
  darwin: 'YMusic-Customizer-macOS.zip',
  win32: 'YMusic-Customizer-Windows.zip'
};

async function download(url, maxSize) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!response.ok || !response.body) throw Error('Файл обновления недоступен.');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxSize) throw Error('Файл обновления превышает допустимый размер.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

function readManifest(payload, signature) {
  if (!verify('sha256', payload, KEY, signature)) throw Error('Подпись обновления не совпадает.');
  const manifest = JSON.parse(payload.toString('utf8'));
  const version = manifest?.version;
  if (typeof version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)) throw Error('Неизвестный формат версии.');
  const installed = VERSION.split('.').map(Number);
  const difference = version.split('.').map((part, i) => Number(part) - installed[i]).find(Boolean);
  const sha256 = manifest.sha256?.[process.platform];
  if (typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(sha256)) throw Error('Сборка для этой системы недоступна.');
  return { version, sha256, available: difference > 0, notes: typeof manifest.notes === 'string' ? manifest.notes.slice(0, 1200) : '' };
}

const quitAndInstallMac = async (app, installer, stage, hostUpdate = false) => {
  const bundle = path.resolve(process.execPath, '../../..');
  const profile = app.commandLine?.getSwitchValue('user-data-dir') || '';
  const log = path.join(app.getPath('userData'), 'ymc-update.log');
  const handle = await fs.open(log, 'a', 0o600);
  try {
    const worker = spawn('/bin/bash', ['-c', `
stage="$1"
if [[ -n "$stage" ]]; then trap 'rm -rf -- "$stage"' EXIT; fi
for ((attempt=0; attempt<40; attempt++)); do
  if ! kill -0 "$2" 2>/dev/null; then
    "$3" "$5" "$6"
    if [[ -n "$7" ]]; then /usr/bin/open "$4" --args "--user-data-dir=$7"
    else /usr/bin/open "$4"; fi
    exit
  fi
  sleep 1
done
echo 'Яндекс Музыка не завершилась. Установка отложена.'
`, 'ymc-update', stage, String(process.pid), installer, bundle,
      hostUpdate ? '--host-update' : '--online-update', hostUpdate ? path.dirname(bundle) : bundle, profile], {
      detached: true, stdio: ['ignore', handle.fd, handle.fd]
    });
    await new Promise((resolve, reject) => {
      worker.once('spawn', resolve);
      worker.once('error', reject);
    });
    worker.unref();
  } finally {
    await handle.close();
  }
  setTimeout(() => app.quit(), 250);
};

async function updateMacHost(app) {
  const bundle = path.resolve(process.execPath, '../../..');
  const installer = path.join(bundle, 'Contents', 'Resources', 'YMusic Customizer.app', 'Contents', 'MacOS', 'YMusicCustomizer');
  const attempt = path.join(app.getPath('userData'), 'ymc-host-update-attempt');
  try {
    const { stdout } = await run(installer, ['--host-update-build', path.dirname(bundle)], { timeout: 15000 });
    const build = stdout.trim();
    if (!build) return;
    // A failed rebuild may reopen the old bundle. Retry later, or immediately for a different client build.
    const stamp = await fs.stat(attempt).catch(() => null);
    if (stamp && Date.now() - stamp.mtimeMs < 60 * 60 * 1000 && await fs.readFile(attempt, 'utf8') === build) return;
    await fs.writeFile(attempt, build, { mode: 0o600 });
    await quitAndInstallMac(app, installer, '', true);
  } catch (error) {
    await fs.appendFile(path.join(app.getPath('userData'), 'ymc-update.log'),
      'Проверка версии Яндекс Музыки: ' + String(error.stderr || error.message).trim() + '\n', { mode: 0o600 }).catch(() => {});
  }
}

function powershell(script, args, extraEnv = {}) {
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  return run(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', script, ...args],
    { windowsHide: true, timeout: 180000, env: { ...process.env, ...extraEnv } });
}

// The optional macOS companion lives outside the application and the profile.
// No command, arguments, credentials or message text come from the WebView.
function attachCompanion(app, ipcMain, trusted) {
  if (process.platform !== 'darwin') return;
  const folder=path.join(app.getPath('appData'),'YMusic Customizer','Owner');
  const executable=path.join(folder,'Console');
  let active=false;
  async function available() {
    const [dir,file,sig]=await Promise.all([folder,executable,executable+'.sig'].map(p=>fs.lstat(p)));
    if(!dir.isDirectory() || !file.isFile() || !sig.isFile() || file.size>8*1024*1024 || sig.size>1024 ||
       [dir,file,sig].some(s=>s.uid!==process.getuid() || (s.mode & 0o077))) return false;
    const digest=createHash('sha256').update(await fs.readFile(executable)).digest('hex');
    return verify('sha256',Buffer.from('ymc-local-console-v1:'+digest),KEY,await fs.readFile(executable+'.sig'));
  }
  ipcMain.handle('ymc:local-tools',async(event,action)=>{
    if(!trusted(event) || active || !['available','open'].includes(action)) return false;
    active=true;
    try {
      if(!await available()) return false;
      if(action==='available') return true;
      if(!event.sender.isFocused()) return false;
      const {stdout}=await run(executable,[],{cwd:folder,maxBuffer:4096,
        env:{HOME:app.getPath('home'),PATH:'/usr/bin:/bin',TMPDIR:app.getPath('temp')}});
      if(!trusted(event)) return false;
      return stdout.trim()==='story'?'story':'closed';
    } catch {return false;}
    finally {active=false;}
  });
}

function attachUpdater(app, ipcMain, trusted) {
  const packageName = PACKAGE[process.platform];
  if (!packageName) return;
  attachCompanion(app, ipcMain, trusted);
  attachRecap?.(app, ipcMain, trusted);
  let nextCheck=0;
  ipcMain.handle('ymc:admin-notice',async event=>{
    if(!trusted(event) || localCatalog || Date.now()<nextCheck) return null;
    nextCheck=Date.now()+29*60*1000;
    try {
      const bytes=await download('https://raw.githubusercontent.com/nautro09/ymusic-customizer/main/notices/current.json',16384);
      const envelope=JSON.parse(bytes.toString('utf8'));
      if (!envelope || typeof envelope.payload!=='string' || typeof envelope.signature!=='string' ||
          !verify('sha256',Buffer.from(envelope.payload),KEY,Buffer.from(envelope.signature,'base64'))) return null;
      const {type,id,title,body,expires}=JSON.parse(envelope.payload);
      if(type!=='ymc-admin-v1' || typeof id!=='string' || !/^[a-z0-9-]{1,64}$/i.test(id) ||
          !Number.isSafeInteger(expires) || expires<=Date.now() ||
          typeof title!=='string' || !title.trim() || title.length>100 ||
          typeof body!=='string' || !body.trim() || body.length>2000) return null;
      return {id,title,body,expires};
    } catch {return null;}
  });
  attachMornye?.(app, ipcMain, trusted);
  attachPlugins?.(app, ipcMain, trusted, { key: pluginKey || KEY, local: localCatalog, download, releases: RELEASES });
  if (localCatalog) {
    ipcMain.handle('ymc:update:check', () => ({ available: false, version: VERSION }));
    ipcMain.handle('ymc:update:install', () => ({ error: 'Локальная сборка' }));
    return;
  }
  let request;
  let installing = false;
  let selected;
  if (process.platform === 'darwin') {
    app.once('ready', async () => {
      if (installing) return;
      installing = true;
      try { await updateMacHost(app); }
      finally { installing = false; }
    });
  }
  async function check() {
    if (!request) {
      request = Promise.all([
        download(LATEST + 'update.json', 8192),
        download(LATEST + 'update.sig', 1024)
      ]).then(([payload, signature]) => readManifest(payload, signature)).finally(() => { request = null; });
    }
    selected = await request;
    const { available, version, notes } = selected;
    return { available, version, notes };
  }

  ipcMain.handle('ymc:update:check', async event => {
    if (!trusted(event)) return { error: 'Проверка обновлений недоступна.' };
    try { return await check(); }
    catch { return { error: 'Не удалось проверить подписанный релиз. Попробуйте позже.' }; }
  });
  ipcMain.handle('ymc:update:install', async event => {
    if (!trusted(event) || !selected?.available || installing) return { error: 'Обновление недоступно.' };
    const { version, sha256 } = selected;
    installing = true;
    let stage;
    let handedOff = false;
    try {
      const zip = await download(RELEASES + '/download/v' + version + '/' + packageName, 32 * 1024 * 1024);
      if (createHash('sha256').update(zip).digest('hex') !== sha256) throw Error('Контрольная сумма файла не совпадает.');
      stage = await fs.mkdtemp(path.join(app.getPath('temp'), 'ymc-update-'));
      const archive = path.join(stage, packageName);
      await fs.writeFile(archive, zip);
      if (process.platform === 'darwin') {
        await run('/usr/bin/ditto', ['-x', '-k', archive, stage]);
        const installer = path.join(stage, 'YMusic Customizer.app', 'Contents', 'MacOS', 'YMusicCustomizer');
        await run(installer, ['--check-online-update', path.resolve(process.execPath, '../../..')]);
        await quitAndInstallMac(app, installer, stage);
        handedOff = true;
      } else {
        await powershell('-Command', [
          'Expand-Archive -LiteralPath $env:YMC_UPDATE_ZIP -DestinationPath $env:YMC_UPDATE_STAGE -ErrorAction Stop'
        ], { YMC_UPDATE_ZIP: archive, YMC_UPDATE_STAGE: stage });
        await powershell('-File', [path.join(stage, 'scripts', 'install.ps1')]);
        app.relaunch();
        setTimeout(() => app.quit(), 250);
      }
      selected = null;
      return { restarting: true };
    } catch (error) {
      const message = String(error.stdout || error.stderr || error.message).trim();
      return { error: message.slice(0, 500) || 'Не удалось установить обновление.' };
    } finally {
      if (stage && !handedOff) await fs.rm(stage, { recursive: true, force: true }).catch(() => {});
      installing = false;
    }
  });
}

module.exports = { attachUpdater };
