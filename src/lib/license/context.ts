import { createContext, useContext } from "react";

import type { DeviceInfo, LicenseSession, LicenseStateKind, StoredLicense } from "./types";

export interface LicenseState {
  kind: LicenseStateKind;
  license: StoredLicense | null;
}

export interface LicenseContextValue {
  state: LicenseState;
  device: DeviceInfo | null;
  /** True only in a packaged desktop build that has a license server configured. */
  required: boolean;
  busy: boolean;
  hasAccess: boolean;
  /** Re-check the lease with the server (keeps working offline). */
  refresh: () => Promise<void>;
  /** Throws LicenseError with a user-facing message on failure. */
  activate: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  devices: () => Promise<LicenseSession[]>;
  revokeDevice: (sessionId: string) => Promise<void>;
}

export const LicenseContext = createContext<LicenseContextValue | null>(null);

export function useLicense(): LicenseContextValue {
  const value = useContext(LicenseContext);
  if (!value) throw new Error("useLicense must be used inside <LicenseProvider>");
  return value;
}
