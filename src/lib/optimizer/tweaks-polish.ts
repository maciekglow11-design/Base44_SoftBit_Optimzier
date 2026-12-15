import type { Tweak } from "./tweaks";

// =====================================================================
// Polish tweaks (v1.3.1) — small, genuinely useful additions.
// Same rules as the rest of the catalog:
//  - literal registry writes only, so Safety Center can verify the state
//    and the automatic snapshot can undo it;
//  - anything that is not a literal write ships an explicit `revert`;
//  - nothing here lowers security or needs a reboot to take effect.
// =====================================================================

const R = String.raw;
const reg = (path: string, name: string, value: string | number, type = "DWord") =>
  `Set-ItemProperty -Path '${path}' -Name '${name}' -Value ${value} -Type ${type}`;

const EXPLORER_ADV = R`HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\Advanced`;
const ALL_FOLDERS = R`HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\Bags\AllFolders\Shell`;
const MULTIMEDIA_AUDIO = R`HKCU:\Software\Microsoft\Multimedia\Audio`;
const EXPLORER_POLICY = R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\Explorer`;

export const POLISH_TWEAKS: Tweak[] = [
  // ------------------------------------------------------------------
  // PERFORMANCE — File Explorer & Start
  // ------------------------------------------------------------------
  {
    id: "perf-folder-type-discovery-off",
    title: "Stop Explorer guessing folder types",
    description:
      "Windows opens every folder by first scanning its contents to guess whether it holds pictures, music or documents, then applies a matching view. On large or network folders that scan is what makes the first open feel slow. This pins the default view so Explorer skips the guess.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["explorer", "folders", "disk"],
    ps1: [
      `New-Item -Path '${ALL_FOLDERS}' -Force | Out-Null`,
      reg(ALL_FOLDERS, "FolderType", "'NotSpecified'", "String"),
    ],
    revert: [
      `Remove-ItemProperty -Path '${ALL_FOLDERS}' -Name 'FolderType' -ErrorAction SilentlyContinue`,
    ],
    note: "Existing folders keep their saved view. If one looks wrong, right-click it → Properties → Customize → Optimize this folder for → General items.",
  },
  {
    id: "perf-disable-thumbnail-previews",
    title: "Show icons instead of thumbnails",
    description:
      "Stops Explorer from decoding every photo, video and PDF to draw a preview. Folders with many media files open noticeably faster and Explorer uses less memory — useful on a hard drive, an older laptop or a low-RAM PC.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["explorer", "thumbnails", "disk"],
    ps1: [reg(EXPLORER_ADV, "IconsOnly", 1)],
    revert: [reg(EXPLORER_ADV, "IconsOnly", 0)],
    note: "You lose the picture previews in Explorer. Undo it on a fast SSD if you prefer them.",
  },
  {
    id: "perf-hide-start-recommended",
    title: "Hide the Recommended feed in Start",
    description:
      "Removes the Recommended section from the Windows 11 Start menu, so Start no longer loads a feed of recently installed apps, files and suggestions. Less work when Start opens and a cleaner menu.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["start menu", "windows 11", "ui"],
    ps1: [
      `New-Item -Path '${EXPLORER_POLICY}' -Force | Out-Null`,
      reg(EXPLORER_POLICY, "HideRecommendedSection", 1),
    ],
    revert: [
      `Remove-ItemProperty -Path '${EXPLORER_POLICY}' -Name 'HideRecommendedSection' -ErrorAction SilentlyContinue`,
    ],
    note: "Windows 11 22H2 and newer. Restart Explorer or sign out to apply; Windows 10 ignores the policy.",
  },

  // ------------------------------------------------------------------
  // GAMING — audio
  // ------------------------------------------------------------------
  {
    id: "game-audio-ducking-off",
    title: "Stop Windows lowering game volume on voice chat",
    description:
      "Windows' communications detection turns down every other sound when it thinks a call is active — including the game. This selects the do-nothing option so the game stays at full volume while Discord or a call runs.",
    category: "gaming",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["audio", "discord", "voice chat"],
    ps1: [
      `New-Item -Path '${MULTIMEDIA_AUDIO}' -Force | Out-Null`,
      reg(MULTIMEDIA_AUDIO, "UserDuckingPreference", 3),
    ],
    revert: [reg(MULTIMEDIA_AUDIO, "UserDuckingPreference", 1)],
    note: "You can still change this per device in Sound settings → Communications.",
  },
];
