import { LICENSE_API_URL } from "./config";
import type { DeviceInfo, LicenseAccountSummary, LicenseSession } from "./types";

export class LicenseError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly devices: LicenseSession[] = [],
  ) {
    super(message);
    this.name = "LicenseError";
  }
}

export interface ActivationResult {
  token: string;
  deviceId: string;
  expiresAt: number;
  account: LicenseAccountSummary;
}

interface RawActivation {
  token: string;
  session: { id: string; deviceId: string; expiresAt: string };
  account: {
    email: string;
    plan: string;
    seats: number;
    seatsUsed: number;
    expiresAt: string | null;
  };
}

function toMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function normalizeSessions(input: unknown): LicenseSession[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((row): row is Record<string, unknown> => !!row && typeof row === "object")
    .map((row) => ({
      id: String(row["id"] ?? ""),
      deviceId: String(row["deviceId"] ?? ""),
      deviceName: String(row["deviceName"] ?? "Windows PC"),
      platform: String(row["platform"] ?? "win32"),
      lastSeenAt: Number(row["lastSeenAt"]) || 0,
      current: row["current"] === true,
    }));
}

async function post<T>(route: string, body: unknown): Promise<T> {
  if (!LICENSE_API_URL) {
    throw new LicenseError(
      "not_configured",
      "This build has no license server configured, so activation is unavailable.",
    );
  }
  let response: Response;
  try {
    response = await fetch(`${LICENSE_API_URL}${route}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new LicenseError(
      "network",
      "Cannot reach the license server. Check your connection and try again.",
    );
  }

  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new LicenseError(
      String(payload?.["error"] ?? `http_${response.status}`),
      String(payload?.["message"] ?? "The license server rejected the request."),
      normalizeSessions(payload?.["devices"]),
    );
  }
  if (!payload)
    throw new LicenseError("server_error", "Unexpected response from the license server.");
  return payload as T;
}

function normalizeActivation(raw: RawActivation, fallbackDeviceId: string): ActivationResult {
  const expiresAt = toMs(raw.session?.expiresAt);
  if (!raw.token || !expiresAt) {
    throw new LicenseError("server_error", "The license server returned an incomplete lease.");
  }
  return {
    token: raw.token,
    deviceId: raw.session.deviceId || fallbackDeviceId,
    expiresAt,
    account: {
      email: raw.account?.email ?? "",
      plan: raw.account?.plan ?? "lifetime",
      seats: Number(raw.account?.seats) || 1,
      seatsUsed: Number(raw.account?.seatsUsed) || 1,
      expiresAt: toMs(raw.account?.expiresAt),
    },
  };
}

export async function activateAccount(input: {
  email: string;
  password: string;
  device: DeviceInfo;
}): Promise<ActivationResult> {
  const raw = await post<RawActivation>("/v1/activate", {
    email: input.email,
    password: input.password,
    device: input.device,
  });
  return normalizeActivation(raw, input.device.id);
}

export async function refreshLease(token: string, device: DeviceInfo): Promise<ActivationResult> {
  const raw = await post<RawActivation>("/v1/refresh", { token, device });
  return normalizeActivation(raw, device.id);
}

export async function deactivateLease(token: string): Promise<void> {
  await post("/v1/deactivate", { token });
}

export async function listSessions(
  token: string,
): Promise<{ seats: number; devices: LicenseSession[] }> {
  const raw = await post<{ seats?: unknown; devices?: unknown }>("/v1/sessions", { token });
  return { seats: Number(raw.seats) || 1, devices: normalizeSessions(raw.devices) };
}

export async function revokeSession(token: string, sessionId: string): Promise<void> {
  await post("/v1/sessions/revoke", { token, sessionId });
}
