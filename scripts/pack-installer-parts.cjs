const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.join(__dirname, "..");
const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error("Installer parts require a numeric version");
const args = process.argv.slice(2);
const manifestOnly = args.includes("--manifest-only");
const sourceArg = args.find((arg) => !arg.startsWith("--"));
const source = path.resolve(
  sourceArg || path.join(root, "release", `SoftBit-Optimizer-${version}-Setup.exe`),
);
const outputDir = path.join(root, "public", "downloads", `softbit-${version}`);
const PART_SIZE = 8 * 1024 * 1024;

if (!fs.existsSync(source)) {
  throw new Error(`Missing installer: ${source}. Run package:installer first or pass its path.`);
}
const installer = fs.readFileSync(source);
if (installer.length === 0) throw new Error(`Empty installer: ${source}`);

const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

const parts = [];
if (!manifestOnly) {
  fs.rmSync(outputDir, { recursive: true, force: true });
  fs.mkdirSync(outputDir, { recursive: true });
  for (let offset = 0; offset < installer.length; offset += PART_SIZE) {
    const name = `installer.part${String(parts.length + 1).padStart(3, "0")}`;
    const bytes = installer.subarray(offset, Math.min(offset + PART_SIZE, installer.length));
    fs.writeFileSync(path.join(outputDir, name), bytes);
    parts.push({ name, size: bytes.length, sha256: sha256(bytes) });
  }
}

const manifest = {
  filename: path.basename(source),
  size: installer.length,
  sha256: sha256(installer),
  parts,
};
const manifestPath = path.join(root, "src", "lib", "installer-manifest.json");
fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

// Offline path for a repository ZIP: join the parts, then check the hash by hand.
if (!manifestOnly) {
  const joinScript = [
    "@echo off",
    "setlocal",
    'cd /d "%~dp0"',
    `copy /b ${parts.map((part) => part.name).join("+")} "${manifest.filename}" >nul`,
    `certutil -hashfile "${manifest.filename}" SHA256`,
    `echo Expected SHA256: ${manifest.sha256}`,
    "pause",
  ].join("\r\n");
  fs.writeFileSync(path.join(outputDir, "Polacz-instalator.cmd"), `${joinScript}\r\n`);
}

console.log(
  manifestOnly
    ? `Wrote ${path.relative(root, manifestPath)} for ${manifest.filename} (${(installer.length / 1024 / 1024).toFixed(1)} MiB)`
    : `Wrote ${parts.length} parts (${(installer.length / 1024 / 1024).toFixed(1)} MiB) to ${path.relative(root, outputDir)}`,
);
console.log(`SHA256: ${manifest.sha256}`);
