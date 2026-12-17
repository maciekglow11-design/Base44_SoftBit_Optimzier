import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { getDesktop } from "@/lib/desktop";
import {
  LicenseError,
  activateAccount,
  deactivateLease,
  listSessions,
  refreshLease,
  revokeSession,
} from "@/lib/license/api";
import { LICENSE_REFRESH_HOURS, LICENSE_REQUIRED_IN_DESKTOP } from "@/lib/license/config";
import { LicenseContext, type LicenseContextValue, type LicenseState } from "@/lib/license/context";
import { evaluateLicense, licenseAllowsUse } from "@/lib/license/status";
import { clearLicense, getDevice, readLicense, writeLicense } from "@/lib/license/storage";
import type { DeviceInfo, LicenseSession, StoredLicense } from "@/lib/license/types";

/** Errors that mean the stored lease is worthless — clear it instead of retrying. */
const DEAD_LEASE_CODES = new Set([
  "invalid_token",
  "device_mismatch",
  "no_purchase",
  "unauthorized",
  "invalid_credentials",
]);

export function LicenseProvider({ children }: { children: ReactNode }) {
  const [state, setStateRaw] = useState<LicenseState>({ kind: "loading", license: null });
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [packaged, setPackaged] = useState(false);
  const [busy, setBusy] = useState(false);

  const stateRef = useRef<LicenseState>(state);
  const deviceRef = useRef<DeviceInfo | null>(null);

  const setState = useCallback((next: LicenseState) => {
    stateRef.current = next;
    setStateRaw(next);
  }, []);

  const ensureDevice = useCallback(async () => {
    if (deviceRef.current) return deviceRef.current;
    const resolved = await getDevice();
    deviceRef.current = resolved;
    setDevice(resolved);
    return resolved;
  }, []);

  const syncing = useRef<Promise<void> | null>(null);

  const sync = useCallback(async () => {
    if (syncing.current) return syncing.current;
    const run = (async () => {
      const current = await ensureDevice();
      const stored = await readLicense();
      if (!stored) {
        setState({ kind: "none", license: null });
        return;
      }
      const evaluation = evaluateLicense(stored, { deviceId: current.id });
      setState({ kind: evaluation.kind, license: stored });
      if (evaluation.kind === "device_mismatch") return;

      // The launch check is the enforcement point: the server decides whether this
      // machine still holds a seat. A network failure keeps the offline state.
      try {
        const result = await refreshLease(stored.token, current);
        const next: StoredLicense = {
          ...stored,
          token: result.token,
          expiresAt: result.expiresAt,
          seats: result.account.seats,
          plan: result.account.plan,
        };
        await writeLicense(next);
        setState({ kind: "active", license: next });
      } catch (error) {
        if (error instanceof LicenseError && DEAD_LEASE_CODES.has(error.code)) {
          await clearLicense();
          setState({ kind: "none", license: null });
        }
      }
    })().finally(() => {
      syncing.current = null;
    });
    syncing.current = run;
    return run;
  }, [ensureDevice, setState]);

  useEffect(() => {
    const api = getDesktop();
    if (api?.appInfo) {
      void api
        .appInfo()
        .then((info) => setPackaged(!!info.isPackaged))
        .catch(() => setPackaged(false));
    }
    void sync();
    const timer = window.setInterval(() => void sync(), LICENSE_REFRESH_HOURS * 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [sync]);

  const activate = useCallback(
    async (email: string, password: string) => {
      const current = await ensureDevice();
      setBusy(true);
      try {
        const result = await activateAccount({ email, password, device: current });
        const stored: StoredLicense = {
          token: result.token,
          email: result.account.email,
          plan: result.account.plan,
          deviceId: current.id,
          expiresAt: result.expiresAt,
          seats: result.account.seats,
        };
        await writeLicense(stored);
        setState({ kind: "active", license: stored });
      } finally {
        setBusy(false);
      }
    },
    [ensureDevice, setState],
  );

  const signOut = useCallback(async () => {
    const token = stateRef.current.license?.token;
    if (token) {
      try {
        await deactivateLease(token);
      } catch {
        // Releasing the seat is best effort; the local lease is cleared regardless.
      }
    }
    await clearLicense();
    setState({ kind: "none", license: null });
  }, [setState]);

  const devices = useCallback(async (): Promise<LicenseSession[]> => {
    const token = stateRef.current.license?.token;
    if (!token) return [];
    const result = await listSessions(token);
    return result.devices;
  }, []);

  const revokeDevice = useCallback(async (sessionId: string) => {
    const token = stateRef.current.license?.token;
    if (!token) return;
    await revokeSession(token, sessionId);
  }, []);

  const value = useMemo<LicenseContextValue>(
    () => ({
      state,
      device,
      required: LICENSE_REQUIRED_IN_DESKTOP && packaged,
      busy,
      hasAccess: licenseAllowsUse(state.kind),
      refresh: sync,
      activate,
      signOut,
      devices,
      revokeDevice,
    }),
    [state, device, packaged, busy, sync, activate, signOut, devices, revokeDevice],
  );

  return <LicenseContext.Provider value={value}>{children}</LicenseContext.Provider>;
}
