// =====================================================================
// Per-game profiles (v1.4.0)
// Each profile is a curated selection of catalog tweaks for one title —
// the same reversible set the presets use, only narrowed to what that
// game actually benefits from. Nothing here lowers security or needs
// anti-cheat-risky changes (no IFEO, no VBS/mitigation off).
// =====================================================================

export interface GamePreset {
  id: string;
  game: string;
  /** Process name used by the automatic per-game profiles in Safety Center. */
  exe: string;
  genre: string;
  blurb: string;
  tweakIds: string[];
  note?: string;
}

/** Latency-first set shared by competitive shooters. */
const LATENCY = [
  "game-mode-on",
  "game-disable-capture",
  "game-timer-resolution",
  "game-win32-priority-separation",
  "game-mouse-data-queue",
  "game-core-parking-off",
  "game-disable-fth",
  "game-power-plan-custom",
  "game-sticky-keys-off",
];

export const GAME_PRESETS: GamePreset[] = [
  {
    id: "game-cs2",
    game: "Counter-Strike 2",
    exe: "cs2.exe",
    genre: "Competitive FPS",
    blurb:
      "Source 2 is CPU-bound and latency-sensitive: timer resolution, input path and core parking matter more than any GPU switch.",
    tweakIds: [
      ...LATENCY,
      "game-raw-input-pref",
      "game-disable-fullscreen-optimizations",
      "perf-network-throttling",
    ],
    note: "Leave VBS and CPU mitigations alone if you play on Vanguard/FACEIT/EAC-protected servers.",
  },
  {
    id: "game-valorant",
    game: "VALORANT",
    exe: "VALORANT-Win64-Shipping.exe",
    genre: "Competitive FPS",
    blurb:
      "Vanguard already keeps the machine locked down, so the profile stays on user-level latency and background load.",
    tweakIds: [...LATENCY, "game-defender-low-impact"],
    note: "Never disable VBS/HVCI for Vanguard — the game may refuse to launch.",
  },
  {
    id: "game-fortnite",
    game: "Fortnite",
    exe: "FortniteClient-Win64-Shipping.exe",
    genre: "Battle royale",
    blurb:
      "Unreal Engine 5 with heavy shader work — windowed optimizations and Defender throttling keep frame times steadier.",
    tweakIds: [
      "game-mode-on",
      "game-disable-capture",
      "game-timer-resolution",
      "game-windowed-optimizations",
      "game-win32-priority-separation",
      "game-core-parking-off",
      "game-power-plan-custom",
      "game-disable-fth",
      "game-defender-low-impact",
      "game-mouse-data-queue",
    ],
  },
  {
    id: "game-warzone",
    game: "Call of Duty: Warzone",
    exe: "cod.exe",
    genre: "Battle royale",
    blurb:
      "Huge RAM footprint and frequent map streaming — the focus is on background downloads and driver swaps mid-session.",
    tweakIds: [
      "game-mode-on",
      "game-disable-capture",
      "game-timer-resolution",
      "game-win32-priority-separation",
      "game-core-parking-off",
      "game-power-plan-custom",
      "game-disable-fth",
      "game-defender-low-impact",
      "maint-store-no-auto-updates",
      "maint-no-auto-reboot",
      "maint-wu-no-driver-updates",
      "perf-disable-toast-notifications",
    ],
    note: "Skip this on 8 GB RAM — the launcher alone is heavy.",
  },
  {
    id: "game-apex",
    game: "Apex Legends",
    exe: "r5apex.exe",
    genre: "Battle royale",
    blurb:
      "The Source engine ticks in the background; cutting the dynamic tick and background services smooths out dips.",
    tweakIds: [
      "game-mode-on",
      "game-disable-capture",
      "game-timer-resolution",
      "game-win32-priority-separation",
      "game-core-parking-off",
      "game-power-plan-custom",
      "game-disable-fth",
      "game-defender-low-impact",
      "game-disable-dynamic-tick",
    ],
  },
  {
    id: "game-lol",
    game: "League of Legends",
    exe: "League of Legends.exe",
    genre: "MOBA",
    blurb:
      "Light on the GPU, but teamfights hammer one or two cores — priority separation and TCP tweaks cut the input delay.",
    tweakIds: [
      "game-mode-on",
      "game-disable-capture",
      "game-timer-resolution",
      "game-win32-priority-separation",
      "game-core-parking-off",
      "game-power-plan-custom",
      "net-disable-nagle",
      "net-tcp-global",
    ],
  },
  {
    id: "game-dota2",
    game: "Dota 2",
    exe: "dota2.exe",
    genre: "MOBA",
    blurb:
      "Same CPU shape as League, plus a QoS reserve that Windows keeps back from the network stack.",
    tweakIds: [
      "game-mode-on",
      "game-disable-capture",
      "game-timer-resolution",
      "game-win32-priority-separation",
      "game-core-parking-off",
      "game-power-plan-custom",
      "net-qos-reserve",
      "net-disable-nagle",
    ],
  },
  {
    id: "game-gta5",
    game: "GTA V / FiveM",
    exe: "GTA5.exe",
    genre: "Open world",
    blurb:
      "Streams assets off the disk constantly — disk timeout, content delivery and capture are the ones that matter here.",
    tweakIds: [
      "game-mode-on",
      "game-disable-capture",
      "game-disk-timeout-off",
      "game-timer-resolution",
      "game-win32-priority-separation",
      "game-power-plan-custom",
      "game-disable-fth",
      "perf-stop-content-delivery",
    ],
  },
  {
    id: "game-tarkov",
    game: "Escape from Tarkov",
    exe: "EscapeFromTarkov.exe",
    genre: "Extraction shooter",
    blurb:
      "Notoriously memory- and CPU-hungry: memory compression, core parking and priority separation are the real levers.",
    tweakIds: [
      "game-core-parking-off",
      "game-win32-priority-separation",
      "game-timer-resolution",
      "game-disable-capture",
      "game-memory-compression-off",
      "game-power-plan-custom",
      "game-disable-fth",
      "game-defender-low-impact",
    ],
    note: "Needs 16 GB RAM or more to feel the difference.",
  },
  {
    id: "game-minecraft",
    game: "Minecraft (Java)",
    exe: "javaw.exe",
    genre: "Sandbox",
    blurb:
      "Single-threaded Java: one fast core, a stable power plan and no background capture. Set the RAM in the launcher, not here.",
    tweakIds: [
      "game-mode-on",
      "game-win32-priority-separation",
      "game-timer-resolution",
      "game-core-parking-off",
      "game-power-plan-custom",
      "game-disable-fth",
      "game-disable-capture",
    ],
    note: "javaw.exe is shared by other Java apps — the per-game profile in Safety Center then also triggers for them.",
  },
  {
    id: "game-r6",
    game: "Rainbow Six Siege",
    exe: "RainbowSix.exe",
    genre: "Competitive FPS",
    blurb:
      "BattlEye-protected tactical shooter: same latency set as CS2, minus anything touching CPU protections.",
    tweakIds: [...LATENCY, "game-defender-low-impact", "game-windowed-optimizations"],
  },
];
