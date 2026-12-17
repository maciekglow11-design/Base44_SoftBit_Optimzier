// Shared shapes for the license client. Mirrors the JSON returned by
// server/license-server.mjs (see docs/licensing.md).

export interface DeviceInfo {
  /** Stable per-machine id: hashed hardware ids on Windows, random in a browser. */
  id: string;
  name: string;
  platform: string;
}

/** What the app stores locally after a successful activation. */
export interface StoredLicense {
  token: string;
  email: string;
  plan: string;
  deviceId: string;
  /** Lease expiry in ms. The app works offline for LICENSE_GRACE_DAYS after this. */
  expiresAt: number;
  seats: number;
}

export interface LicenseAccountSummary {
  email: string;
  plan: string;
  seats: number;
  seatsUsed: number;
  expiresAt: number | null;
}

export interface LicenseSession {
  id: string;
  deviceId: string;
  deviceName: string;
  platform: string;
  lastSeenAt: number;
  current: boolean;
}

export type LicenseStateKind =
  "loading" | "none" | "active" | "grace" | "expired" | "device_mismatch";

export interface LicenseEvaluation {
  kind: LicenseStateKind;
  /** Whole days until the lease expires (negative once it has). */
  daysLeft: number;
}
