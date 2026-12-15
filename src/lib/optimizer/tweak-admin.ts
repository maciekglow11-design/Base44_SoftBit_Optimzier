import type { Tweak } from "./tweaks";

/**
 * Does this tweak's generated PowerShell need an elevated session even when
 * its `admin` flag is unset? Machine-wide registry writes and system tools do;
 * per-user (HKCU) settings do not, so they must not trigger a UAC prompt.
 */
const ADMIN_PATTERNS =
  /HKLM|powercfg|netsh|dism|sfc\b|bcdedit|vssadmin|Set-Service|Stop-Service|\bsc(?:\.exe)?\s|schtasks|Disable-ScheduledTask|Enable-ScheduledTask|wevtutil|takeown|icacls|Remove-Item[^\n]*\$env:(?:ProgramData|windir|SystemRoot)/i;

export function needsAdmin(tweak: Pick<Tweak, "admin" | "ps1">): boolean {
  return tweak.admin || ADMIN_PATTERNS.test(tweak.ps1.join("\n"));
}
