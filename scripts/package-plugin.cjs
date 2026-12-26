// Local builds use a dedicated test key. Release signing is an explicit separate operation.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..', 'plugins', 'fckcensor');
const out = path.resolve(process.argv[2] || 'dist/plugins-local/catalog');
fs.mkdirSync(out, { recursive: true });
const local = !process.argv.includes('--release');
const privateKey = local ? crypto.generateKeyPairSync('rsa', { modulusLength: 3072 }).privateKey :
  crypto.createPrivateKey(fs.readFileSync(process.env.YMC_SIGNING_KEY));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const parts = ['catalog.js', 'restore.js', 'player.js', 'discovery.js', 'playlists.js', 'runtime.js'].map(read);
const source = '/*\n' + read('LICENSE') + '\n*/\nwindow.ymcRegisterPlugin("fckcensor", function(host) {\n' +
  '"use strict";\n' + parts.join('\n') + '\n});\nvoid 0;';
new (require('node:vm').Script)(source);
const manifest = JSON.stringify({ id: 'fckcensor', api: 1, version: '0.3.1',
  sha256: crypto.createHash('sha256').update(source).digest('hex') });
const signature = crypto.sign('sha256', Buffer.from(manifest), privateKey).toString('base64');
if (local) fs.writeFileSync(path.join(out, 'public.pem'), crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }));
fs.writeFileSync(path.join(out, 'fckcensor.ymcp'), JSON.stringify({ manifest, signature, source }));
