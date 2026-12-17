import { describe, expect, it } from "vitest";

import { evaluateLicense, formatLicenseDate, licenseAllowsUse } from "@/lib/license/status";
import type { StoredLicense } from "@/lib/license/types";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-06-01T12:00:00Z");

const lease: StoredLicense = {
  token: "sb_abcdefghijklmnopqrstuvwxyz",
  email: "buyer@example.com",
  plan: "lifetime",
  deviceId: "win-aaaa",
  expiresAt: NOW + 10 * DAY,
  seats: 2,
};

describe("license status", () => {
  it("reports no license when nothing is stored", () => {
    expect(evaluateLicense(null, { deviceId: "win-aaaa", now: NOW }).kind).toBe("none");
  });

  it("accepts a lease that belongs to this machine and is still valid", () => {
    const result = evaluateLicense(lease, { deviceId: "win-aaaa", now: NOW });
    expect(result.kind).toBe("active");
    expect(result.daysLeft).toBe(10);
    expect(licenseAllowsUse(result.kind)).toBe(true);
  });

  it("rejects a lease copied to another machine", () => {
    expect(evaluateLicense(lease, { deviceId: "win-bbbb", now: NOW }).kind).toBe("device_mismatch");
  });

  it("keeps working during the offline grace window after the lease expires", () => {
    const expired = { ...lease, expiresAt: NOW - 2 * DAY };
    const result = evaluateLicense(expired, { deviceId: "win-aaaa", now: NOW, graceDays: 3 });
    expect(result.kind).toBe("grace");
    expect(licenseAllowsUse(result.kind)).toBe(true);
  });

  it("blocks use once the grace window has passed", () => {
    const expired = { ...lease, expiresAt: NOW - 4 * DAY };
    const result = evaluateLicense(expired, { deviceId: "win-aaaa", now: NOW, graceDays: 3 });
    expect(result.kind).toBe("expired");
    expect(licenseAllowsUse(result.kind)).toBe(false);
  });

  it("formats the offline deadline for the account panel", () => {
    expect(formatLicenseDate(NOW)).toMatch(/2026/);
  });
});
