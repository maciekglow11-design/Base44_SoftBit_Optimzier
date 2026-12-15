const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const appDir = path.resolve(process.argv[2] || path.join(root, 'release', 'SoftBit Optimizer-win32-x64'));
const outputDir = path.resolve(process.argv[3] || path.join(root, 'release'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Installer requires a numeric release version');
for (const file of ['SoftBit Optimizer.exe', 'resources/app.asar', 'icudtl.dat', 'resources.pak', 'v8_context_snapshot.bin', 'libEGL.dll', 'libGLESv2.dll', 'ffmpeg.dll', 'locales/en-US.pak']) {
  if (!fs.existsSync(path.join(appDir, file))) throw new Error(`Missing packaged runtime: ${file}. Run package:desktop first.`);
  if (!fs.statSync(path.join(appDir, file)).isFile() || fs.statSync(path.join(appDir, file)).size === 0) throw new Error(`Invalid packaged runtime: ${file}. Run package:desktop first.`);
}
fs.mkdirSync(outputDir, { recursive: true });
const output = path.join(outputDir, `SoftBit-Optimizer-${version}-Setup.exe`);

// Optional Authenticode signing (Windows only). Configure one of:
//   SIGN_CERT_FILE + SIGN_CERT_PASSWORD   (PFX file)
//   SIGN_CERT_THUMBPRINT                  (certificate in the Windows store / HSM token)
//   SIGN_TRUSTED_SIGNING_DLIB + SIGN_TRUSTED_SIGNING_METADATA   (Azure Trusted Signing)
// SIGN_TIMESTAMP_URL defaults to DigiCert's RFC 3161 server. Secrets only come from the environment.
const env = process.env;
const signingConfigured = Boolean(env.SIGN_CERT_FILE || env.SIGN_CERT_THUMBPRINT || env.SIGN_TRUSTED_SIGNING_DLIB);
function signFile(file) {
  const tool = env.SIGNTOOL || 'signtool';
  const args = ['sign', '/fd', 'SHA256', '/tr', env.SIGN_TIMESTAMP_URL || 'http://timestamp.digicert.com', '/td', 'SHA256', '/d', 'SoftBit Optimizer'];
  if (env.SIGN_TRUSTED_SIGNING_DLIB) args.push('/dlib', env.SIGN_TRUSTED_SIGNING_DLIB, '/dmdf', env.SIGN_TRUSTED_SIGNING_METADATA);
  else if (env.SIGN_CERT_FILE) args.push('/f', env.SIGN_CERT_FILE, '/p', env.SIGN_CERT_PASSWORD || '');
  else args.push('/sha1', env.SIGN_CERT_THUMBPRINT);
  args.push(file);
  const r = spawnSync(tool, args, { stdio: 'inherit' });
  if (r.error || r.status !== 0) throw new Error(`Signing failed for ${file}. Is signtool.exe (Windows SDK) on PATH?`);
  const v = spawnSync(tool, ['verify', '/pa', file], { stdio: 'inherit' });
  if (v.error || v.status !== 0) throw new Error(`Signature verification failed for ${file}`);
}
if (signingConfigured && process.platform !== 'win32') throw new Error('Code signing requires Windows (signtool.exe). Build the signed installer on Windows.');
if (signingConfigured) {
  for (const exe of ['SoftBit Optimizer.exe']) signFile(path.join(appDir, exe));
}

const args = ['-WX', `-DAPP_DIR=${appDir}`, `-DOUTPUT_FILE=${output}`, `-DAPP_VERSION=${version}`, ...(signingConfigured ? ['-DSIGNED_BUILD'] : []), 'installer.nsi'];
const result = spawnSync(process.env.MAKENSIS || 'makensis', process.platform === 'win32' ? args.map(a => a.startsWith('-') ? '/' + a.slice(1) : a) : args, { cwd: path.join(root, 'electron'), stdio: 'inherit' });
if (result.error) { console.error('Install NSIS 3 and put makensis on PATH (or set MAKENSIS).', result.error.message); process.exit(1); }
if (result.status !== 0) process.exit(result.status ?? 1);
if (signingConfigured) signFile(output);
const sha256 = require('node:crypto').createHash('sha256').update(fs.readFileSync(output)).digest('hex');
fs.writeFileSync(`${output}.sha256`, `${sha256}  ${path.basename(output)}\n`);
console.log(`${signingConfigured ? 'Signed' : 'Unsigned beta'} installer: ${output}\nSHA256: ${sha256}`);
if (!signingConfigured) console.log('Not signed: Windows SmartScreen will warn users. See docs/microsoft-readiness.md. Automatic updates remain disabled.');
