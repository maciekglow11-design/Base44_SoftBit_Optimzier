import { useEffect, useState, type FormEvent } from "react";
import { Check, KeyRound, Laptop, LogOut, Mail, ShieldCheck, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLicense } from "@/lib/license/context";
import { LicenseError } from "@/lib/license/api";
import { DEMO_ACCOUNT, STORE_URL } from "@/lib/license/config";
import { formatLicenseDate } from "@/lib/license/status";
import type { LicenseSession } from "@/lib/license/types";
import logoAsset from "@/assets/softbit-logo.png.asset.json";

/**
 * Sign-in / activation screen. It is the whole app while a packaged build has no
 * valid lease, and a closable overlay when opened from the sidebar.
 */
export function LicenseGate({ onClose }: { onClose?: () => void }) {
  const license = useLicense();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [justActivated, setJustActivated] = useState(false);
  const [error, setError] = useState<{ message: string; devices: LicenseSession[] } | null>(null);
  const [sessions, setSessions] = useState<LicenseSession[] | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const manage = license.hasAccess;
  const listDevices = license.devices;
  const demoAccount = DEMO_ACCOUNT;

  useEffect(() => {
    if (justActivated && manage) onClose?.();
  }, [justActivated, manage, onClose]);

  useEffect(() => {
    if (!manage) return;
    let cancelled = false;
    listDevices()
      .then((rows) => {
        if (!cancelled) setSessions(rows);
      })
      .catch(() => {
        if (!cancelled) setSessions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [manage, listDevices]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await license.activate(email.trim(), password);
      setPassword("");
      setJustActivated(true);
    } catch (err) {
      if (err instanceof LicenseError) {
        setError({ message: err.message, devices: err.devices });
      } else {
        setError({
          message: err instanceof Error ? err.message : "Activation failed.",
          devices: [],
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const removeDevice = async (sessionId: string) => {
    setRemoving(sessionId);
    try {
      await license.revokeDevice(sessionId);
      setSessions((rows) => rows?.filter((row) => row.id !== sessionId) ?? null);
      setError(null);
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : "Could not release that device.",
        devices: [],
      });
    } finally {
      setRemoving(null);
    }
  };

  const lease = license.state.license;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-background/95 px-4 py-8 backdrop-blur">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <img
              src={logoAsset.url}
              alt="SoftBit"
              className="h-9 w-auto max-w-[110px] object-contain"
            />
            <div>
              <h1 className="text-base font-semibold tracking-tight">
                {manage ? "Your SoftBit license" : "Activate SoftBit Optimizer"}
              </h1>
              <p className="text-[11px] text-muted-foreground">
                {manage
                  ? "Account and activated devices"
                  : "Sign in with your SoftBit store account"}
              </p>
            </div>
          </div>
          {onClose && !license.required && (
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-muted-foreground"
              onClick={onClose}
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {manage ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>License active{lease ? ` for ${lease.email}` : ""}. This PC holds a seat.</span>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-border/70 bg-background/40 p-3">
                <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Plan</dt>
                <dd className="mt-1 font-medium capitalize">{lease?.plan ?? "—"}</dd>
              </div>
              <div className="rounded-lg border border-border/70 bg-background/40 p-3">
                <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Seats</dt>
                <dd className="mt-1 font-medium">
                  {lease?.seats ?? 1} device{(lease?.seats ?? 1) === 1 ? "" : "s"}
                </dd>
              </div>
              <div className="col-span-2 rounded-lg border border-border/70 bg-background/40 p-3">
                <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Offline access until
                </dt>
                <dd className="mt-1 font-medium">
                  {lease ? formatLicenseDate(lease.expiresAt) : "—"}
                  {license.state.kind === "grace" && (
                    <span className="ml-2 text-warning">connect to renew</span>
                  )}
                </dd>
              </div>
            </dl>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Laptop className="h-3.5 w-3.5" /> Activated devices
              </p>
              {sessions === null && <p className="text-xs text-muted-foreground">Loading…</p>}
              {sessions?.length === 0 && (
                <p className="text-xs text-muted-foreground">No devices reported yet.</p>
              )}
              <ul className="space-y-1.5">
                {sessions?.map((session) => (
                  <li
                    key={session.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">
                        {session.deviceName}
                        {session.current && (
                          <span className="ml-1.5 text-[10px] text-primary">this PC</span>
                        )}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {session.platform} · seen {formatLicenseDate(session.lastSeenAt)}
                      </p>
                    </div>
                    {!session.current && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 shrink-0 text-[11px] text-destructive"
                        disabled={removing === session.id}
                        onClick={() => void removeDevice(session.id)}
                      >
                        Release
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {error && <p className="text-xs text-destructive">{error.message}</p>}

            <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-4">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs text-muted-foreground"
                onClick={() => void license.signOut()}
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out this PC
              </Button>
              {onClose && (
                <Button size="sm" className="h-8 text-xs" onClick={onClose}>
                  Done
                </Button>
              )}
            </div>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <p className="text-xs leading-relaxed text-muted-foreground">
              SoftBit Optimizer is licensed per account, not per file. Sign in with the e-mail and
              password you used in the store — the app then works on the devices your license
              covers, and nowhere else.
            </p>

            {license.state.kind === "expired" && (
              <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                Your offline lease has ended. Connect to the internet and sign in again.
              </p>
            )}
            {license.state.kind === "device_mismatch" && (
              <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                This copy was activated on a different PC. Sign in to bind it to this one.
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="license-email" className="text-xs">
                E-mail
              </Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="license-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="pl-8"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="license-password" className="text-xs">
                Password
              </Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="license-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  className="pl-8"
                />
              </div>
            </div>

            {error && (
              <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2">
                <p className="text-xs text-destructive">{error.message}</p>
                {error.devices.length > 0 && (
                  <ul className="space-y-1">
                    {error.devices.map((device) => (
                      <li
                        key={device.id}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="truncate text-muted-foreground">{device.deviceName}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-6 shrink-0 text-[11px]"
                          disabled={removing === device.id}
                          onClick={() => void removeDevice(device.id)}
                        >
                          Release
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <Button type="submit" className="w-full gap-2" disabled={submitting || license.busy}>
              {submitting ? "Signing in…" : "Sign in & activate this PC"}
              {!submitting && <Check className="h-4 w-4" />}
            </Button>

            {demoAccount && (
              <button
                type="button"
                className="w-full text-[11px] text-muted-foreground underline decoration-dotted"
                onClick={() => {
                  setEmail(demoAccount.email);
                  setPassword(demoAccount.password);
                }}
              >
                Dev build: fill the demo account ({demoAccount.email})
              </button>
            )}

            <p className="border-t border-border/60 pt-3 text-center text-[11px] text-muted-foreground">
              No account yet?{" "}
              <a
                href={STORE_URL}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-primary hover:underline"
              >
                Buy SoftBit Optimizer
              </a>
            </p>
            <p className="text-center text-[10px] text-muted-foreground">
              Device ID {license.device?.id.slice(0, 18) ?? "…"}
              {license.device?.name ? ` · ${license.device.name}` : ""}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
