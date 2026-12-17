import { getDesktop } from "@/lib/desktop";
import type { DeviceInfo, StoredLicense } from "./types";

const LICENSE_KEY = "softbit.license";
const DEVICE_KEY = "softbit.device-id";

function randomHex(bytes = 16): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (b) => b.toString(16).padStart(2, "0")).join("");
}

function browserDevice(): DeviceInfo {
  if (typeof window === "undefined")
    return { id: "web-unavailable", name: "Browser", platform: "web" };
  let id = window.localStorage.getItem(DEVICE_KEY);
  if (!id || !/^[a-z0-9][a-z0-9-]{7,}$/i.test(id)) {
    id = `web-${randomHex()}`;
    window.localStorage.setItem(DEVICE_KEY, id);
  }
  return { id, name: `${navigator.platform || "Browser"} (web preview)`, platform: "web" };
}

/** Machine id the license is bound to. Electron hashes real Windows hardware ids. */
export async function getDevice(): Promise<DeviceInfo> {
  const api = getDesktop();
  if (api?.license) {
    try {
      const device = await api.license.device();
      if (device?.id) return device;
    } catch {
      // Fall through to the browser identity rather than blocking the app.
    }
  }
  return browserDevice();
}

function isStoredLicense(value: unknown): value is StoredLicense {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row["token"] === "string" &&
    row["token"].length > 8 &&
    typeof row["deviceId"] === "string" &&
    typeof row["expiresAt"] === "number" &&
    Number.isFinite(row["expiresAt"]) &&
    typeof row["email"] === "string"
  );
}

export async function readLicense(): Promise<StoredLicense | null> {
  const api = getDesktop();
  if (api?.license) {
    try {
      const stored = await api.license.read();
      return isStoredLicense(stored) ? stored : null;
    } catch {
      return null;
    }
  }
  if (typeof window === "undefined") return null;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LICENSE_KEY) ?? "null");
    return isStoredLicense(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeLicense(license: StoredLicense): Promise<void> {
  const api = getDesktop();
  if (api?.license) {
    const result = await api.license.write(license);
    if (result && result.ok === false) {
      throw new Error(result.error ?? "Could not save the license on this device.");
    }
    return;
  }
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LICENSE_KEY, JSON.stringify(license));
}

export async function clearLicense(): Promise<void> {
  const api = getDesktop();
  if (api?.license) {
    await api.license.clear();
    return;
  }
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LICENSE_KEY);
}
