'use strict';

const { createHash } = require('node:crypto');
const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);
const PYTHON_RELEASE = '20261124';
const PYTHON_BUILDS = {
  'win32-x64': ['x86_64-pc-windows-msvc', '3e4a35e3c238e5090d36bf95c041d9052bc82d6e298cb912ba7f70f6c66cf81a'],
  'win32-arm64': ['aarch64-pc-windows-msvc', '44a179a8ec873993013b37c9f038887e16b8914d4d2d2c860eb31a81ce49891c'],
  'darwin-x64': ['x86_64-apple-darwin', '0ed706ae7467b9e6e3df827c2fb4043d6022aa8fa9f5cd9fb4b436ef4eb06ecf'],
  'darwin-arm64': ['aarch64-apple-darwin', '89ce773f5eb6f072ceea3a30d86258ecd5d02ea0f8e87fda0b940b9067aebf81']
};
const WHEEL = 'mornye-2.3.3-py3-none-any.whl';
const WHEEL_URL = 'https://files.pythonhosted.org/packages/d9/c7/7fca6930049bef0eb877491861fe01381fc7bb26b6a9e34a99e4187e75e8/' + WHEEL;
const WHEEL_HASH = 'cd545322b084c35049dc8940269c0669acdd9269f6152065f0c4146623040eb6';
const WORKER = /* YMC_MORNYE_WORKER */ '';

async function downloadVerified(url, hash, limit, destination, shutdown) {
  const response = await fetch(url, { signal: AbortSignal.any([shutdown, AbortSignal.timeout(90_000)]) });
  if (!response.ok || !response.body) throw Error('Download unavailable');
  const actual = createHash('sha256');
  const file = await fs.open(destination, 'wx', 0o600);
  let size = 0;
  try {
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > limit) throw Error('Download exceeds limit');
      actual.update(chunk);
      await file.writeFile(chunk);
    }
    if (actual.digest('hex') !== hash) throw Error('Download checksum mismatch');
  } finally { await file.close(); }
}

function trackInput(track) {
  if (!track || typeof track !== 'object') return null;
  const text = value => typeof value === 'string' ? value.trim().slice(0, 300) : '';
  const title = text(track.title), artist = text(track.artist);
  if (!title || !artist) return null;
  return { title, artist, album: text(track.album),
    duration: Number.isFinite(track.duration) && track.duration >= 0 && track.duration <= 86_400 ? Math.round(track.duration) : 0 };
}

function attachMornye(app, ipcMain, trusted) {
  const build = PYTHON_BUILDS[process.platform + '-' + process.arch];
  const profile = app.getPath('userData');
  const root = path.join(profile, 'ymc-lyrics-module');
  const destination = path.join(root, 'mornye-2.3.3');
  const marker = path.join(destination, 'ready');
  const python = directory => path.join(directory, 'python', ...(process.platform === 'win32' ? ['python.exe'] : ['bin', 'python3']));
  const env = { ...process.env, PYTHONUTF8: '1', PYTHONNOUSERSITE: '1', MORNYE_DATA_DIR: path.join(root, 'data') };
  const lifetime = new AbortController();
  const options = { windowsHide: true, cwd: profile, env, signal: lifetime.signal };
  const lookups = new Map();
  let installTask;
  async function ready() { return Boolean(await fs.stat(marker).catch(() => null)); }
  async function install() {
    if (!build || !WORKER) throw Error('Unsupported runtime');
    await fs.mkdir(root, { recursive: true, mode: 0o700 });
    const stage = await fs.mkdtemp(path.join(root, 'install-'));
    try {
      const [target, runtimeHash] = build;
      const runtimeUrl = 'https://github.com/astral-sh/python-build-standalone/releases/download/' + PYTHON_RELEASE +
        '/cpython-3.11.18%2B' + PYTHON_RELEASE + '-' + target + '-install_only.tar.gz';
      const archive = path.join(stage, 'python.tar.gz');
      const wheel = path.join(stage, WHEEL);
      const downloads = await Promise.allSettled([
        downloadVerified(runtimeUrl, runtimeHash, 64 * 1024 * 1024, archive, lifetime.signal),
        downloadVerified(WHEEL_URL, WHEEL_HASH, 4 * 1024 * 1024, wheel, lifetime.signal)
      ]);
      const failure = downloads.find(result => result.status === 'rejected');
      if (failure) throw failure.reason;
      const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : '/usr/bin/tar';
      await run(tar, ['-xzf', archive, '-C', stage], { ...options, timeout: 45_000 });
      await run(python(stage), ['-I', '-m', 'pip', '--isolated', 'install', '--disable-pip-version-check', '--no-input',
        '--index-url', 'https://pypi.org/simple', wheel], { ...options, timeout: 300_000, maxBuffer: 8 * 1024 * 1024 });
      await run(python(stage), ['-I', '-c', 'from mornye.core.lyrics import fetch_lyrics_async'],
        { ...options, timeout: 15_000 });
      await fs.unlink(archive);
      await fs.unlink(wheel);
      await fs.writeFile(path.join(stage, 'ready'), '', { mode: 0o600 });
      await fs.rename(stage, destination);
    } finally { await fs.rm(stage, { recursive: true, force: true }).catch(() => {}); }
  }
  function lookup(track) {
    return new Promise((resolve, reject) => {
      const child = execFile(python(destination), ['-I', '-X', 'utf8', '-c', WORKER],
        { ...options, timeout: 18_000, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
          if (error) { reject(error); return; }
          try { resolve(JSON.parse(stdout.trim())); } catch (failure) { reject(failure); }
        });
      child.stdin.on('error', () => {});
      child.stdin.end(JSON.stringify(track), 'utf8');
    });
  }
  app.once('will-quit', () => lifetime.abort());
  ipcMain.handle('ymc:mornye:status', async event =>
    trusted(event) ? { available: Boolean(build), ready: await ready(), installing: Boolean(installTask) } : null);
  ipcMain.handle('ymc:mornye:install', async event => {
    if (!trusted(event) || !build) return { error: 'Модуль недоступен для этой сборки.' };
    if (await ready()) return { ready: true };
    installTask ||= install().finally(() => { installTask = null; });
    try { await installTask; return { ready: true }; }
    catch { return { error: 'Не удалось установить Mornye. Проверь подключение и повтори установку.' }; }
  });
  ipcMain.handle('ymc:mornye:lookup', async (event, input) => {
    if (!trusted(event)) return {};
    const track = trackInput(input);
    if (!track || !await ready()) return {};
    const key = JSON.stringify(track);
    if (!lookups.has(key)) {
      if (lookups.size >= 2) return { error: 'Поиск Mornye занят. Повтори попытку через несколько секунд.' };
      lookups.set(key, lookup(track).catch(() => ({ error: 'Модуль Mornye временно недоступен.' }))
        .finally(() => lookups.delete(key)));
    }
    return lookups.get(key);
  });
}

module.exports = { attachMornye };
