// License lease storage + machine fingerprint for the Electron main process.
//
// The lease file lives in userData and is encrypted with Electron's safeStorage
// (DPAPI on Windows) when available, so it cannot be pasted into another machine.
// The fingerprint itself is never written to disk: it is recomputed from hardware
// ids on every launch, which is what makes a copied %APPDATA% folder useless.
const path = require("path");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");

const FINGERPRINT_SCRIPT = `
$guid = (Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Cryptography' -Name MachineGuid -ErrorAction SilentlyContinue).MachineGuid
$cpu = (Get-CimInstance Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1).ProcessorId
$disk = (Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'" -ErrorAction SilentlyContinue).VolumeSerialNumber
[pscustomobject]@{ machineGuid = $guid; processorId = $cpu; volumeSerial = $disk } | ConvertTo-Json -Compress
`;

function createLicense({ app, safeStorage, psJson, log = () => {} }) {
  const file = () => path.join(app.getPath("userData"), "license.json");
  let devicePromise = null;

  async function computeFingerprint() {
    let material = "";
    try {
      const raw = await psJson(FINGERPRINT_SCRIPT, 20000);
      material = [raw.machineGuid, raw.processorId, raw.volumeSerial]
        .filter((part) => typeof part === "string" && part.trim())
        .join("|");
    } catch (error) {
      log(`license fingerprint: ${error.message}`);
    }
    if (!material) {
      // Weak but stable fallback: never leave the app without an identity.
      material = [os.hostname(), os.cpus()[0]?.model, os.userInfo().username, os.arch()].join("|");
    }
    const digest = crypto.createHash("sha256").update(`softbit|${material}`).digest("hex");
    return `win-${digest.slice(0, 32)}`;
  }

  function device() {
    devicePromise ??= computeFingerprint().then((id) => ({
      id,
      name: os.hostname(),
      platform: process.platform,
    }));
    return devicePromise;
  }

  function sanitize(input) {
    if (!input || typeof input !== "object") return null;
    const token = typeof input.token === "string" ? input.token : "";
    const deviceId = typeof input.deviceId === "string" ? input.deviceId : "";
    const email = typeof input.email === "string" ? input.email : "";
    const expiresAt = Number(input.expiresAt);
    if (!/^sb_[A-Za-z0-9_-]{10,160}$/.test(token)) return null;
    if (!/^[a-z0-9][a-z0-9-]{7,127}$/i.test(deviceId)) return null;
    if (!email || !Number.isFinite(expiresAt)) return null;
    return {
      token,
      deviceId,
      email,
      plan: String(input.plan || "lifetime").slice(0, 32),
      expiresAt,
      seats: Number(input.seats) || 1,
    };
  }

  function read() {
    try {
      const parsed = JSON.parse(fs.readFileSync(file(), "utf8"));
      if (parsed?.enc) {
        if (!safeStorage?.isEncryptionAvailable?.()) return null;
        return sanitize(JSON.parse(safeStorage.decryptString(Buffer.from(parsed.enc, "base64"))));
      }
      return sanitize(parsed?.license);
    } catch {
      return null;
    }
  }

  function write(input) {
    const license = sanitize(input);
    if (!license) return { ok: false, error: "Invalid license payload" };
    const json = JSON.stringify(license);
    const payload = safeStorage?.isEncryptionAvailable?.()
      ? { v: 1, enc: safeStorage.encryptString(json).toString("base64") }
      : { v: 1, license };
    try {
      fs.mkdirSync(path.dirname(file()), { recursive: true });
      fs.writeFileSync(file(), JSON.stringify(payload), { mode: 0o600 });
      return { ok: true };
    } catch (error) {
      log(`license write: ${error.message}`);
      return { ok: false, error: error.message };
    }
  }

  function clear() {
    try {
      fs.unlinkSync(file());
    } catch {}
    return { ok: true };
  }

  return { device, read, write, clear };
}

module.exports = { createLicense };
