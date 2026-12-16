// =====================================================================
// Startup diagnostics.
// A heuristic, not a measurement: it sorts autostart entries into
// "leave it", "worth a look" and "unknown" so a long list becomes readable.
// It never disables anything and never claims a boot-time saving.
// =====================================================================

export type StartupVerdict = "keep" | "review" | "neutral";

export interface StartupDiagnosis {
  verdict: StartupVerdict;
  reason: string;
}

interface Rule {
  re: RegExp;
  verdict: StartupVerdict;
  reason: string;
}

// Order matters: the first match wins, so "keep" patterns come first.
const RULES: Rule[] = [
  {
    re: /defender|securityhealth|windows security|antivirus|eset|kaspersky|bitdefender|malwarebytes|sophos/i,
    verdict: "keep",
    reason: "Security software — check it before disabling.",
  },
  {
    re: /nvidia|radeon|realtek|synaptics|elantech|touchpad|audio|intel.*(graphics|display)|logitech|razer|icue|corsair/i,
    verdict: "keep",
    reason: "Driver or vendor utility — usually needed for hardware features.",
  },
  {
    re: /vpn|wireguard|openvpn|tailscale|zerotier|forticlient/i,
    verdict: "keep",
    reason: "Network/VPN client — needed for that connection.",
  },
  {
    re: /updater|update service|autoupdate|installer|maintenanc|software ?update/i,
    verdict: "review",
    reason: "Background updater — safe to turn off if you update that app yourself.",
  },
  {
    re: /mcafee|norton|avast|avg|wildtangent|driver ?booster|pc ?optimizer|toolbar|search ?app|web ?companion/i,
    verdict: "review",
    reason: "Bundled trialware or its updater — keep only if you actually use it.",
  },
  {
    re: /steam|epicgameslauncher|battle\.net|riot|galaxyclient|origin|ea app|uplay|gog|discord|teams|slack|spotify|telegram|whatsapp|zoom|skype/i,
    verdict: "review",
    reason: "Launcher or chat app — open it when you need it instead of at every boot.",
  },
  {
    re: /cortana|onedrive|game ?bar|xbox|phone ?link|your ?phone|feedback|groove|movies|people|news|weather/i,
    verdict: "review",
    reason: "Optional Microsoft app — not needed at boot.",
  },
];

export function diagnoseStartup(item: { name: string; command: string }): StartupDiagnosis {
  const haystack = `${item.name} ${item.command}`;
  for (const rule of RULES) {
    if (rule.re.test(haystack)) return { verdict: rule.verdict, reason: rule.reason };
  }
  return { verdict: "neutral", reason: "Not recognised — decide by what it belongs to." };
}

export interface StartupSummary {
  enabled: number;
  review: number;
  keep: number;
}

export function summarizeStartup(
  items: { name: string; command: string; disabled?: boolean }[],
): StartupSummary {
  const summary: StartupSummary = { enabled: 0, review: 0, keep: 0 };
  for (const item of items) {
    if (item.disabled) continue;
    summary.enabled++;
    const { verdict } = diagnoseStartup(item);
    if (verdict === "review") summary.review++;
    if (verdict === "keep") summary.keep++;
  }
  return summary;
}
