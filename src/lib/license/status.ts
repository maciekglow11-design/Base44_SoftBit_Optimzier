import { LICENSE_GRACE_DAYS } from "./config";
import type { LicenseEvaluation, StoredLicense } from "./types";

const DAY = 24 * 60 * 60 * 1000;

/**
 * Decides what the locally stored license allows right now. Pure, so the rules
 * are testable without a browser, a clock or a license server.
 *
 * - no lease -> none
 * - lease issued to another machine id -> device_mismatch (copied %APPDATA%)
 * - lease valid -> active
 * - lease expired, still inside the offline grace window -> grace
 * - lease expired beyond grace -> expired
 */
export function evaluateLicense(
  stored: StoredLicense | null | undefined,
  options: { deviceId: string; now?: number; graceDays?: number },
): LicenseEvaluation {
  const now = options.now ?? Date.now();
  const graceDays = options.graceDays ?? LICENSE_GRACE_DAYS;
  if (!stored?.token || !stored.expiresAt) return { kind: "none", daysLeft: 0 };
  if (stored.deviceId !== options.deviceId) return { kind: "device_mismatch", daysLeft: 0 };

  const daysLeft = Math.ceil((stored.expiresAt - now) / DAY);
  if (now < stored.expiresAt) return { kind: "active", daysLeft };
  if (now < stored.expiresAt + graceDays * DAY) return { kind: "grace", daysLeft };
  return { kind: "expired", daysLeft };
}

/** True when the app may run in this state. */
export function licenseAllowsUse(kind: LicenseEvaluation["kind"]): boolean {
  return kind === "active" || kind === "grace";
}

export function formatLicenseDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
