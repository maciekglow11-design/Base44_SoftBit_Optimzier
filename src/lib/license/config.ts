// License configuration. Values are baked at build time; the desktop installer must
// be built with VITE_LICENSE_API_URL pointing at the deployed license server,
// otherwise enforcement stays off (see docs/licensing.md).

const rawApiUrl = (import.meta.env["VITE_LICENSE_API_URL"] as string | undefined)?.replace(
  /\/+$/,
  "",
);

/** Base URL of the license API. Dev uses the license server mounted in Vite. */
export const LICENSE_API_URL = rawApiUrl || (import.meta.env.DEV ? "/license-api" : "");

/** Set VITE_LICENSE_ENFORCE=0 for an internal build that must run without a license. */
export const LICENSE_ENFORCE = import.meta.env["VITE_LICENSE_ENFORCE"] !== "0";

/**
 * The app is locked only in a packaged desktop build that knows where to verify a
 * license. The web preview and `--dev` desktop runs stay usable.
 */
export const LICENSE_REQUIRED_IN_DESKTOP = LICENSE_ENFORCE && LICENSE_API_URL !== "";

/** Days the app keeps working offline after the lease expires. */
export const LICENSE_GRACE_DAYS = 3;

/** Re-check an active lease in the background at most this often. */
export const LICENSE_REFRESH_HOURS = 6;

/** Store the app is sold from (also where an account is created). */
export const STORE_URL = "https://softbit.pl";

/** Shown in dev builds so the activation screen can be tested end to end. */
export const DEMO_ACCOUNT = import.meta.env.DEV
  ? { email: "demo@softbit.pl", password: "Softbit-Demo-2026" }
  : null;
