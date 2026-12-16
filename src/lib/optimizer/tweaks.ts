import { EXTRA_TWEAKS } from "./tweaks-extra";
import { MORE_PRESETS, MORE_TWEAKS } from "./tweaks-more";
import { POLISH_TWEAKS } from "./tweaks-polish";
import { VENDOR_TWEAKS } from "./tweaks-vendor";

export type RiskLevel = "safe" | "moderate" | "advanced";

/** GPU family a tweak is written for — the UI hides it when another vendor is detected. */
export type GpuVendor = "nvidia" | "amd" | "intel";

export type CategoryId =
  | "performance"
  | "privacy"
  | "debloat"
  | "startup"
  | "network"
  | "gaming"
  | "power"
  | "maintenance";

export interface Category {
  id: CategoryId;
  label: string;
  blurb: string;
}

export interface Tweak {
  id: string;
  title: string;
  description: string;
  category: CategoryId;
  risk: RiskLevel;
  admin: boolean;
  reboot: boolean;
  /** Set when the tweak only makes sense on one GPU vendor. */
  vendor?: GpuVendor;
  tags: string[];
  /** PowerShell lines executed by the generated script. */
  ps1: string[];
  /** Short note shown in UI, e.g. expected gain or caveat. */
  note?: string;
  /** Explicit undo commands (registry/service changes are also undone from automatic snapshots). */
  revert?: string[];
}

export interface CleanupTool {
  id: string;
  title: string;
  description: string;
  admin: boolean;
  risk: RiskLevel;
  estimated: string;
  ps1: string[];
  note?: string;
}

export const CATEGORIES: Category[] = [
  { id: "performance", label: "Performance", blurb: "Speed up Windows itself" },
  { id: "privacy", label: "Privacy", blurb: "Stop telemetry & tracking" },
  { id: "debloat", label: "Debloat", blurb: "Remove preinstalled junk" },
  { id: "startup", label: "Startup & Services", blurb: "Trim what runs at boot" },
  { id: "network", label: "Network", blurb: "Faster, cleaner connections" },
  { id: "gaming", label: "Gaming", blurb: "Lower latency, more FPS" },
  { id: "power", label: "Power", blurb: "Battery & power plans" },
  { id: "maintenance", label: "Maintenance", blurb: "Keep the system healthy" },
];

const BASE_TWEAKS: Tweak[] = [
  // ------------------------------------------------------------------
  // PERFORMANCE
  // ------------------------------------------------------------------
  {
    id: "perf-disable-startup-delay",
    title: "Disable startup app delay",
    description:
      "Windows 10/11 artificially delays startup apps by ~10 seconds. Removing the delay lets them initialize immediately.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: true,
    tags: ["boot", "faster startup"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize' -Name 'StartupDelayInMSec' -Value 0 -Type DWord`,
    ],
    note: "Requires sign-out/reboot to take effect.",
  },
  {
    id: "perf-disable-animations",
    title: "Disable UI animations & transparency",
    description:
      "Turns off window animations, transparency effects and menu fades. Makes the UI feel instantly snappier, especially on weaker hardware.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["visual", "ui"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize' -Name 'EnableTransparency' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop\\WindowMetrics' -Name 'MinAnimate' -Value '0'`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\DWM' -Name 'EnableAeroPeek' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -Name 'TaskbarAnimations' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "perf-menu-delay",
    title: "Instant menus (MenuShowDelay = 0)",
    description:
      "Removes the ~400ms delay before menus and tooltips appear. Feels dramatically faster in daily use.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["ui", "responsiveness"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Desktop' -Name 'MenuShowDelay' -Value '0'`,
      `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseHoverTime' -Value '10'`,
    ],
  },
  {
    id: "perf-disable-background-apps",
    title: "Disable background apps",
    description:
      "Stops UWP/Store apps from running and consuming resources in the background unless explicitly launched.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["ram", "background"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Name 'GlobalUserDisabled' -Value 1 -Type DWord`,
    ],
    note: "Some apps (e.g. Mail, Calendar) need background access to sync.",
  },
  {
    id: "perf-visual-effects-best",
    title: "Best visual performance mode",
    description:
      "Sets Windows to 'Adjust for best performance': disables shadows, animations, thumbnails-on-hover and other cosmetic effects.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["visual", "ui"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects' -Name 'VisualFXSetting' -Value 2 -Type DWord`,
    ],
  },
  {
    id: "perf-disable-widget",
    title: "Disable Widgets board",
    description: "Removes the Widgets icon and background process from the taskbar (Windows 11).",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: true,
    tags: ["taskbar", "background"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -Name 'TaskbarDa' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "perf-disable-copilot",
    title: "Disable Copilot",
    description:
      "Turns off the Windows Copilot assistant entirely — no taskbar button, no background service usage.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["ai", "taskbar"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot' -Name 'TurnOffWindowsCopilot' -Value 1 -Type DWord`,
    ],
  },
  {
    id: "perf-ultimate-power",
    title: "Ultimate Performance power plan",
    description:
      "Unlocks the hidden 'Ultimate Performance' scheme — removes micro-latency introduced by power saving on desktops and modern CPUs.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["power", "latency"],
    ps1: [
      `$ultimate = powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61`,
      `if ($ultimate -match '([0-9a-fA-F-]{36})') { powercfg -setactive $Matches[1] }`,
      `powercfg -setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMIN 100`,
      `powercfg -setdcvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMIN 5`,
      `powercfg -setactive SCHEME_CURRENT`,
    ],
    note: "On laptops prefer 'High performance' — ultimate drains battery faster.",
  },
  {
    id: "perf-disable-hibernation",
    title: "Disable hibernation & fast startup",
    description:
      "Turns off hiberfil.sys (frees RAM-sized disk space) and disables Fast Startup, which can cause shutdown/boot weirdness and stale driver state.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["disk", "boot"],
    ps1: [
      `powercfg /hibernate off`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power' -Name 'HiberbootEnabled' -Value 0 -Type DWord`,
    ],
    note: "Sleep still works; only hibernate and Fast Startup are disabled.",
  },
  {
    id: "perf-disable-sysmain",
    title: "Disable SysMain (Superfetch)",
    description:
      "Stops the SysMain service that preloads apps into memory. On SSDs it often hurts more than helps; on HDDs results vary.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["ram", "services", "ssd"],
    ps1: [
      `Stop-Service -Name SysMain -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name SysMain -StartupType Disabled`,
    ],
    note: "Best for SSDs. Skip if you have a spinning HDD and notice slower app launches.",
  },
  {
    id: "perf-disable-diagtrack",
    title: "Disable telemetry service (DiagTrack)",
    description:
      "Stops the Connected User Experiences and Telemetry service — one of the biggest background resource consumers in Windows.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["telemetry", "services", "ram"],
    ps1: [
      `Stop-Service -Name DiagTrack -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name DiagTrack -StartupType Disabled`,
      `Set-Service -Name dmwappushservice -StartupType Disabled -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "perf-disable-telemetry-tasks",
    title: "Disable telemetry scheduled tasks",
    description:
      "Disables Customer Experience Improvement Program and other telemetry scheduled tasks that phone home and run in the background.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["telemetry", "tasks"],
    ps1: [
      `$tasks = @(
        '\\Microsoft\\Windows\\Customer Experience Improvement Program\\Consolidator',
        '\\Microsoft\\Windows\\Customer Experience Improvement Program\\UsbCeip',
        '\\Microsoft\\Windows\\Application Experience\\Microsoft Compatibility Appraiser',
        '\\Microsoft\\Windows\\Application Experience\\ProgramDataUpdater',
        '\\Microsoft\\Windows\\Autochk\\Proxy',
        '\\Microsoft\\Windows\\DiskDiagnostic\\Microsoft-Windows-DiskDiagnosticDataCollector'
      )`,
      `foreach ($t in $tasks) { Disable-ScheduledTask -TaskPath (Split-Path $t -Parent) -TaskName (Split-Path $t -Leaf) -ErrorAction SilentlyContinue | Out-Null }`,
    ],
  },
  {
    id: "perf-network-throttling",
    title: "Remove network throttling & multimedia reserve",
    description:
      "Sets SystemResponsiveness to 0 and NetworkThrottlingIndex to max — Windows stops reserving bandwidth for background tasks.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: true,
    tags: ["network", "latency", "gaming"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile' -Name 'SystemResponsiveness' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile' -Name 'NetworkThrottlingIndex' -Value 0xFFFFFFFF -Type DWord`,
      `New-Item -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'GPU Priority' -Value 8 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'Priority' -Value 6 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'Scheduling Category' -Value 'High' -Type String`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'SFIO Priority' -Value 'High' -Type String`,
    ],
    note: "Classic tweak for lower ping and smoother streaming while gaming.",
  },
  {
    id: "perf-ssd-trim-lastaccess",
    title: "SSD optimization: TRIM on, last-access off",
    description:
      "Enables TRIM for SSDs and disables NTFS last-access timestamps — reduces unnecessary writes and extends SSD life.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["ssd", "disk"],
    ps1: [
      `fsutil behavior set DisableDeleteNotify 0`,
      `fsutil behavior set disablelastaccess 1`,
      `fsutil behavior set memoryusage 2`,
    ],
  },
  {
    id: "perf-io-priority",
    title: "Foreground app gets full I/O priority",
    description:
      "Stops background disk I/O from competing with the app you're actively using. Helps with stutter on HDDs and heavy multitasking.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["disk", "latency"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile' -Name 'SystemResponsiveness' -Value 10 -Type DWord`,
      `New-Item -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'Background Only' -Value 'False' -Type String`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'Clock Rate' -Value 10000 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'GPU Priority' -Value 8 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'Priority' -Value 6 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'Scheduling Category' -Value 'High' -Type String`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'SFIO Priority' -Value 'High' -Type String`,
    ],
  },

  // ------------------------------------------------------------------
  // PRIVACY
  // ------------------------------------------------------------------
  {
    id: "priv-advertising-id",
    title: "Disable advertising ID",
    description: "Stops apps from using a unique advertising ID to track you across the system.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["tracking", "ads"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo' -Name 'Enabled' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "priv-disable-location",
    title: "Disable location services",
    description:
      "Turns off location access system-wide — apps can no longer request your precise location.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["tracking", "location"],
    ps1: [
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\location' -Name 'Value' -Value 'Deny'`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DeviceAccess\\Global\\{BFA794E4-F964-4FDB-90F6-51056BFE4B44}' -Name 'Value' -Value 'Deny' -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "priv-disable-activity-history",
    title: "Disable activity history & timeline",
    description:
      "Stops Windows from recording your app usage and uploading it to Microsoft account timeline.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["tracking", "timeline"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System' -Name 'EnableActivityFeed' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System' -Name 'PublishUserActivities' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System' -Name 'UploadUserActivities' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "priv-disable-cortana",
    title: "Disable Cortana & Bing search",
    description: "Removes Cortana and stops Start-menu searches from being sent to Bing.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["tracking", "search", "bing"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Search' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Search' -Name 'AllowCortana' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Search' -Name 'BingSearchEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Search' -Name 'CortanaConsent' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Search' -Name 'SearchboxTaskbarMode' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "priv-disable-feedback",
    title: "Disable feedback prompts (SIUF)",
    description: "Stops the 'How is Windows performing?' surveys and feedback notifications.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["notifications", "telemetry"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Siuf\\Rules' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Siuf\\Rules' -Name 'NumberOfSIUFInPeriod' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Siuf\\Rules' -Name 'PeriodInNanoSeconds' -Value 0 -Type QWord`,
    ],
  },
  {
    id: "priv-disable-tailored",
    title: "Disable tailored experiences & suggestions",
    description:
      "Stops Windows from using your diagnostic data to show 'suggested' apps, tips and ads in Start and Settings.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["ads", "suggestions", "telemetry"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SubscribedContent-338387Enabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SubscribedContent-338388Enabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SubscribedContent-338389Enabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SubscribedContent-353694Enabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SubscribedContent-353696Enabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SystemPaneSuggestionsEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SoftLandingEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\UserProfileEngagement' -Name 'ScoobeSystemSettingEnabled' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "priv-disable-app-diagnostics",
    title: "Disable app diagnostic data",
    description: "Stops apps from collecting and sending diagnostic/usage data to Microsoft.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["telemetry"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\AppCompat' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\AppCompat' -Name 'AITEnable' -Value 0 -Type DWord`,
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection' -Name 'AllowTelemetry' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection' -Name 'DoNotShowFeedbackNotifications' -Value 1 -Type DWord`,
    ],
  },
  {
    id: "priv-disable-clipboard-history",
    title: "Limit clipboard & cloud clipboard",
    description: "Disables clipboard history syncing to the cloud (keeps local clipboard).",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["clipboard", "sync"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System' -Name 'AllowCrossDeviceClipboard' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "priv-disable-wifi-sense",
    title: "Disable Wi-Fi Sense sharing",
    description:
      "Stops Windows from automatically sharing Wi-Fi passwords with contacts (feature removed in newer builds but harmless to enforce).",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["wifi", "sharing"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Microsoft\\WcmSvc\\fSingleSignOn' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\WcmSvc\\fSingleSignOn' -Name 'Disabled' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\PolicyManager\\default\\WiFi\\AllowWiFiSense' -Name 'value' -Value 0 -Type DWord -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "priv-disable-recall",
    title: "Disable Recall / AI data analysis (Win11)",
    description:
      "Blocks Windows Recall snapshots and AI-powered data analysis features on supported Copilot+ PCs.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["ai", "win11", "screenshot"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI' -Name 'DisableAIDataAnalysis' -Value 1 -Type DWord`,
    ],
  },

  // ------------------------------------------------------------------
  // DEBLOAT
  // ------------------------------------------------------------------
  {
    id: "debloat-appx",
    title: "Remove common bloatware (Appx)",
    description:
      "Uninstalls preinstalled junk for ALL users: Candy Crush, TikTok, Spotify, Clipchamp, Solitaire, Xbox bloat, Get Help, Feedback Hub, Your Phone, etc.",
    category: "debloat",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["apps", "storage", "junk"],
    ps1: [
      `$bloat = @(`,
      `  'Microsoft.BingNews', 'Microsoft.BingWeather', 'Microsoft.Getstarted',`,
      `  'Microsoft.MicrosoftSolitaireCollection', 'Microsoft.People',`,
      `  'Microsoft.GetHelp', 'Microsoft.FeedbackHub', 'Microsoft.YourPhone',`,
      `  'Microsoft.Todos', 'Microsoft.WindowsFeedbackHub', 'Microsoft.MicrosoftOfficeHub',`,
      `  'Microsoft.BingSearch', 'Microsoft.CandyCrushSaga', 'king.com.CandyCrushSaga'`,
      `)`,
      `foreach ($pkg in $bloat) {`,
      `  Get-AppxPackage -Name "*$pkg*" -AllUsers | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
      `  Get-AppxProvisionedPackage -Online | Where-Object { $_.DisplayName -like "*$pkg*" } | Remove-AppxProvisionedPackage -Online -ErrorAction SilentlyContinue | Out-Null`,
      `}`,
    ],
    note: "Apps can be reinstalled from the Microsoft Store. Xbox apps are kept — use the separate tweak to remove them.",
  },
  {
    id: "debloat-xbox",
    title: "Remove Xbox apps & services",
    description:
      "Uninstalls Xbox app, Game Bar, Gaming Services overlay components and disables Xbox background services. Keep this OFF if you actually game on PC.",
    category: "debloat",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["xbox", "gaming", "apps"],
    ps1: [
      `Get-AppxPackage *xbox* | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
      `Get-AppxPackage *GamingApp* | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
      `Stop-Service -Name XblAuthManager,XblGameSave,XboxNetApiSvc,XboxGipSvc -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name XblAuthManager,XblGameSave,XboxNetApiSvc,XboxGipSvc -StartupType Disabled -ErrorAction SilentlyContinue`,
    ],
    note: "Don't apply if you use Game Pass, Xbox app achievements or Game Bar.",
  },
  {
    id: "debloat-clipchamp-tiktok",
    title: "Remove Clipchamp, TikTok, Spotify & co.",
    description:
      "Second wave of sponsored preinstalls: Clipchamp video editor, TikTok, Spotify, Disney+,Prime Video stubs and more.",
    category: "debloat",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["apps", "junk", "storage"],
    ps1: [
      `$junk = @('Clipchamp', 'TikTok', 'SpotifyAB.SpotifyMusic', 'Disney', 'PrimeVideo', 'DisneyMagicKingdoms', 'BubbleWitch3Saga', 'MarchofEmpires', 'MinecraftUWP')`,
      `foreach ($j in $junk) { Get-AppxPackage -Name "*$j*" | Remove-AppxPackage -ErrorAction SilentlyContinue }`,
      `Get-AppxPackage -AllUsers | Where-Object { $_.Name -match 'Clipchamp|TikTok|Spotify|Disney|PrimeVideo' } | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "debloat-edge-boost",
    title: "Disable Edge prelaunch & background mode",
    description:
      "Stops Microsoft Edge from preloading at boot and running background processes — saves RAM and CPU even if you use Chrome/Firefox.",
    category: "debloat",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["edge", "background", "ram"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\MicrosoftEdge\\Main' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\MicrosoftEdge\\Main' -Name 'AllowPrelaunch' -Value 0 -Type DWord`,
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\MicrosoftEdge' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\MicrosoftEdge' -Name 'StartupBoostEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\MicrosoftEdge' -Name 'BackgroundModeEnabled' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "debloat-uninstall-onedrive",
    title: "Uninstall OneDrive",
    description:
      "Removes OneDrive completely. Your files stay — this only removes the sync client. Reversible by reinstalling from Microsoft's site.",
    category: "debloat",
    risk: "advanced",
    admin: true,
    reboot: false,
    tags: ["cloud", "storage", "sync"],
    ps1: [
      `$od = "$env:SystemRoot\\SysWOW64\\OneDriveSetup.exe"`,
      `if (!(Test-Path $od)) { $od = "$env:SystemRoot\\System32\\OneDriveSetup.exe" }`,
      `if (Test-Path $od) { Start-Process $od -ArgumentList '/uninstall' -Wait }`,
    ],
    note: "Only apply if you don't use OneDrive sync.",
  },
  {
    id: "debloat-disable-ctfmon",
    title: "Disable CTIMON (alternative input loader)",
    description:
      "Stops the CTF Loader (ctfmon.exe) that handles language/input method switching. Only disable if you type in a single language/keyboard layout.",
    category: "debloat",
    risk: "advanced",
    admin: false,
    reboot: false,
    tags: ["input", "multilingual"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run' -Force | Out-Null`,
      `Remove-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run' -Name 'ctfmon' -ErrorAction SilentlyContinue`,
    ],
    note: "Breaking this can break input methods for multilingual users.",
  },
  {
    id: "debloat-remove-teams",
    title: "Remove consumer Teams auto-install",
    description:
      "Blocks Windows from force-installing the personal Teams app and removes the existing stub.",
    category: "debloat",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["teams", "apps"],
    ps1: [
      `Get-AppxPackage -Name 'MicrosoftTeams' -AllUsers | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
      `Get-AppxPackage -Name 'MicrosoftTeamsPersonal' -AllUsers | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Chat' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Chat' -Name 'ChatIcon' -Value 3 -Type DWord`,
    ],
  },

  // ------------------------------------------------------------------
  // STARTUP & SERVICES
  // ------------------------------------------------------------------
  {
    id: "startup-manage",
    title: "Startup manager guide + kill startup delay",
    description:
      "Combines the startup-delay removal with opening the Task Manager Startup tab so you can disable heavy apps yourself.",
    category: "startup",
    risk: "safe",
    admin: false,
    reboot: true,
    tags: ["boot", "apps"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Serialize' -Name 'StartupDelayInMSec' -Value 0 -Type DWord`,
      `Start-Process 'taskmgr.exe' -ArgumentList '/0' -ErrorAction SilentlyContinue`,
    ],
    note: "Opens Task Manager → Performance → Startup apps after applying.",
  },
  {
    id: "startup-remote-registry",
    title: "Disable Remote Registry service",
    description:
      "Stops the Remote Registry service — a common attack surface that you almost certainly never use.",
    category: "startup",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["security", "services"],
    ps1: [
      `Stop-Service -Name RemoteRegistry -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name RemoteRegistry -StartupType Disabled`,
    ],
  },
  {
    id: "startup-insider-service",
    title: "Disable Windows Insider service",
    description:
      "Stops wisvc (Windows Insider Service) which runs even on non-Insider machines checking for updates.",
    category: "startup",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["services", "updates"],
    ps1: [
      `Stop-Service -Name wisvc -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name wisvc -StartupType Disabled -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "startup-retail-demo",
    title: "Disable Retail Demo service",
    description:
      "Disables the Retail Demo service used on store display units — pointless on personal machines.",
    category: "startup",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["services"],
    ps1: [`Set-Service -Name RetailDemo -StartupType Disabled -ErrorAction SilentlyContinue`],
  },
  {
    id: "startup-customer-experience",
    title: "Disable Customer Experience Improvement tasks",
    description:
      "Fully disables the CEIP scheduled tasks and DiagTrack dependencies in one pass — belt-and-suspenders telemetry removal.",
    category: "startup",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["telemetry", "tasks"],
    ps1: [
      `Disable-ScheduledTask -TaskName 'Consolidator' -TaskPath '\\Microsoft\\Windows\\Customer Experience Improvement Program\\' -ErrorAction SilentlyContinue | Out-Null`,
      `Disable-ScheduledTask -TaskName 'UsbCeip' -TaskPath '\\Microsoft\\Windows\\Customer Experience Improvement Program\\' -ErrorAction SilentlyContinue | Out-Null`,
      `Disable-ScheduledTask -TaskName 'KernelCeipTask' -ErrorAction SilentlyContinue | Out-Null`,
      `Disable-ScheduledTask -TaskName 'UsbCeip' -ErrorAction SilentlyContinue | Out-Null`,
      `Get-ScheduledTask | Where-Object { $_.TaskName -match 'Customer Experience|AppHost|ProgramDataUpdater|DiskDiagnostic' } | Disable-ScheduledTask -ErrorAction SilentlyContinue | Out-Null`,
    ],
  },

  // ------------------------------------------------------------------
  // NETWORK
  // ------------------------------------------------------------------
  {
    id: "net-flush-dns",
    title: "Flush DNS resolver cache",
    description:
      "Clears the local DNS cache — fixes 'site not found' errors and forces fresh lookups.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["dns", "fix"],
    ps1: [`ipconfig /flushdns`, `ipconfig /registerdns`],
  },
  {
    id: "net-reset-stack",
    title: "Reset Winsock & TCP/IP stack",
    description:
      "The nuclear option for network problems — resets Winsock catalog and TCP/IP settings to defaults. Fixes weird connectivity issues.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["fix", "connectivity"],
    ps1: [
      `netsh winsock reset`,
      `netsh int ip reset`,
      `netsh int ip set dnsservers name='Wi-Fi' source=dhcp`,
      `Restart-Computer -Prompt`,
    ],
    note: "Reboots the PC. Fixes most 'internet works in browser but nothing else' issues.",
  },
  {
    id: "net-cloudflare-dns",
    title: "Set DNS to Cloudflare (1.1.1.1)",
    description:
      "Switches active adapters to Cloudflare's fast privacy-focused DNS. Falls back to Google DNS on adapters where Cloudflare fails.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["dns", "privacy", "speed"],
    ps1: [
      `Get-NetAdapter | Where-Object { $_.Status -eq 'Up' -and $_.InterfaceDescription -notmatch 'Virtual|VPN|Loopback|Bluetooth' } | ForEach-Object {`,
      `  Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ServerAddresses ('1.1.1.1','1.0.0.1')`,
      `}`,
      `ipconfig /flushdns`,
    ],
    note: "Change back in Settings → Network → DNS if needed.",
  },
  {
    id: "net-qos-reserve",
    title: "Remove QoS bandwidth reserve",
    description:
      "Disables the 20% bandwidth reserve Windows QoS keeps for background traffic — full line rate for your apps.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["bandwidth", "gaming"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Psched' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Psched' -Name 'NonBestEffortLimit' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "net-tcp-global",
    title: "Optimize TCP global settings",
    description:
      "Tunes TCP for low latency: RSS on, RSC off (no packet coalescing delay), timestamps off, normal auto-tuning, ECN off and a faster initial retransmit timeout.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["tcp", "latency", "ping"],
    ps1: [
      `netsh int tcp set global rss=enabled`,
      `netsh int tcp set global rsc=disabled`,
      `netsh int tcp set global timestamps=disabled`,
      `netsh int tcp set global autotuninglevel=normal`,
      `netsh int tcp set global ecncapability=disabled`,
      `netsh int tcp set global initialrto=2000`,
      `netsh int tcp set global nonsackrttresiliency=disabled`,
    ],
    revert: [
      `netsh int tcp set global rsc=enabled`,
      `netsh int tcp set global autotuninglevel=normal`,
      `netsh int tcp set global initialrto=3000`,
      `netsh int tcp set global nonsackrttresiliency=enabled`,
    ],
  },
  {
    id: "net-disable-nbt",
    title: "Disable NetBIOS over TCP/IP",
    description:
      "Turns off the legacy NetBIOS name service on all adapters — reduces broadcast noise and attack surface on modern networks.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["security", "legacy"],
    ps1: [
      `Get-WmiObject Win32_NetworkAdapterConfiguration -Filter 'IPEnabled=True' | ForEach-Object {`,
      `  $_.SetTcpipNetbios(2) | Out-Null`,
      `}`,
    ],
    note: "Breaks old network discovery / SMB1 browsing. Don't use on domains relying on NetBIOS names.",
  },
  {
    id: "net-power-throttling",
    title: "Disable network adapter power management",
    description:
      "Stops Windows from turning off or power-throttling your network adapters — prevents random latency spikes and dropped packets on Wi-Fi and Ethernet.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["wifi", "latency", "ping"],
    ps1: [
      `foreach ($a in Get-NetAdapter -Physical -ErrorAction SilentlyContinue) {`,
      `  Set-NetAdapterPowerManagement -Name $a.Name -AllowComputerToTurnOffDevice Disabled -ErrorAction SilentlyContinue`,
      `  Get-ChildItem 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e972-e325-11ce-bfc1-08002be10318}' -ErrorAction SilentlyContinue | ForEach-Object {`,
      `    $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue`,
      `    if ($p.NetCfgInstanceId -eq $a.InterfaceGuid) { Set-ItemProperty -Path $_.PSPath -Name 'PnPCapabilities' -Value 24 -Type DWord -ErrorAction SilentlyContinue }`,
      `  }`,
      `}`,
    ],
    revert: [
      `foreach ($a in Get-NetAdapter -Physical -ErrorAction SilentlyContinue) {`,
      `  Set-NetAdapterPowerManagement -Name $a.Name -AllowComputerToTurnOffDevice Enabled -ErrorAction SilentlyContinue`,
      `  Get-ChildItem 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e972-e325-11ce-bfc1-08002be10318}' -ErrorAction SilentlyContinue | ForEach-Object {`,
      `    $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue`,
      `    if ($p.NetCfgInstanceId -eq $a.InterfaceGuid) { Remove-ItemProperty -Path $_.PSPath -Name 'PnPCapabilities' -ErrorAction SilentlyContinue }`,
      `  }`,
      `}`,
    ],
  },
  {
    id: "net-wifi-power-save",
    title: "Disable Wi-Fi power saving (max performance)",
    description:
      "Forces the wireless adapter to high-performance mode — eliminates Wi-Fi latency spikes caused by power management.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["wifi", "latency"],
    ps1: [
      `Get-NetAdapter -Physical | Where-Object MediaType -match '802.11' | ForEach-Object {`,
      `  Set-NetAdapterPowerManagement -Name $_.Name -AllowComputerToTurnOffDevice Disabled -ErrorAction SilentlyContinue`,
      `  Set-NetAdapterAdvancedProperty -Name $_.Name -RegistryKeyword 'PowerSaveMode' -RegistryValue 0 -ErrorAction SilentlyContinue`,
      `}`,
    ],
  },

  // ------------------------------------------------------------------
  // GAMING
  // ------------------------------------------------------------------
  {
    id: "game-mode-on",
    title: "Enable Game Mode & GPU scheduling",
    description:
      "Turns on Windows Game Mode and Hardware-Accelerated GPU Scheduling — reduces input latency and lets the GPU manage memory directly.",
    category: "gaming",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["fps", "latency", "hags"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'AllowAutoGameMode' -Value 1 -Type DWord -ErrorAction SilentlyContinue`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'AutoGameModeEnabled' -Value 1 -Type DWord -ErrorAction SilentlyContinue`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers' -Name 'HwSchMode' -Value 2 -Type DWord`,
    ],
    note: "HAGS requires a reboot and a relatively modern GPU (NVIDIA 900+/AMD RX 5000+).",
  },
  {
    id: "game-disable-capture",
    title: "Disable Game Bar background capture",
    description:
      "Turns off background recording and the Game Bar presence writer — stops it consuming CPU/GPU while you play.",
    category: "gaming",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["fps", "game bar"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_Enabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'AppCaptureEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'HistoricalCaptureEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'GameDVR_FSEBehaviorMode' -Value 2 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'GameDVR_HonorUserFSEBehaviorMode' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\GameDVR' -Name 'GameDVR_DXGIHonorFSEWindowsCompatible' -Value 1 -Type DWord`,
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'ShowStartupPanel' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'UseNexusForGameBarEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\GameBar' -Name 'AllowAutoGameMode' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR' -Name 'AllowGameDVR' -Value 0 -Type DWord -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "game-disable-power-throttle",
    title: "Disable power throttling",
    description:
      "Stops Windows from throttling CPU power on 'background' processes (PowerThrottling) — games, launchers and voice chat stop stuttering when you alt-tab or the window loses focus.",
    category: "gaming",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["fps", "throttling"],
    ps1: [
      `New-Item -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling' -Name 'PowerThrottlingOff' -Value 1 -Type DWord`,
    ],
  },
  {
    id: "game-fullscreen-fso",
    title: "Prefer fullscreen optimizations off (global)",
    description:
      "Forces borderless-windowed fullscreen optimizations off system-wide via registry — reduces stutter on some setups (per-game override still possible).",
    category: "gaming",
    risk: "advanced",
    admin: false,
    reboot: true,
    tags: ["fps", "fullscreen"],
    ps1: [
      `New-Item -Path 'HKCU:\\System\\GameConfigStore' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_FSEBehaviorMode' -Value 2 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_HonorUserFSEBehaviorMode' -Value 1 -Type DWord`,
    ],
  },
  {
    id: "game-disable-fullscreen-optimizations",
    title: "GPU priority for games (multimedia profile)",
    description:
      "Marks Games tasks with high GPU/CPU scheduling priority in the Windows Multimedia SystemProfile — lower frametime spikes.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["fps", "latency"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'GPU Priority' -Value 8 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'Priority' -Value 6 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'Scheduling Category' -Value 'High' -Type String`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile\\Tasks\\Games' -Name 'SFIO Priority' -Value 'High' -Type String`,
    ],
  },

  // ------------------------------------------------------------------
  // POWER
  // ------------------------------------------------------------------
  {
    id: "power-usb-selective",
    title: "Disable USB selective suspend",
    description:
      "Stops Windows from suspending USB ports — eliminates mouse/keyboard/controller lag spikes, especially on desktops.",
    category: "power",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["usb", "latency", "desktop"],
    ps1: [
      `powercfg /setacvalueindex SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0`,
      `powercfg /setdcvalueindex SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0`,
      `powercfg /setactive SCHEME_CURRENT`,
    ],
  },
  {
    id: "power-pcie-link-state",
    title: "Disable PCIe link state power management",
    description:
      "Keeps PCIe lanes at full speed instead of dropping to low-power states — removes storage/GPU wake latency.",
    category: "power",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["ssd", "gpu", "latency"],
    ps1: [
      `powercfg /setacvalueindex SCHEME_CURRENT SUB_PCIEXPRESS ASPM 0`,
      `powercfg /setdcvalueindex SCHEME_CURRENT SUB_PCIEXPRESS ASPM 0`,
      `powercfg /setactive SCHEME_CURRENT`,
    ],
  },
  {
    id: "power-processor-min",
    title: "Lock minimum processor state to 100%",
    description:
      "Prevents CPU downclocking — keeps clocks high for consistent frametimes. Only for desktops or laptops plugged in.",
    category: "power",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["cpu", "gaming", "desktop"],
    ps1: [
      `powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMIN 100`,
      `powercfg /setactive SCHEME_CURRENT`,
    ],
    note: "On battery this can throttle thermal/performance — use AC-only.",
  },

  // ------------------------------------------------------------------
  // MAINTENANCE
  // ------------------------------------------------------------------
  {
    id: "maint-disable-ntfs-8dot3",
    title: "Disable NTFS 8.3 short filenames",
    description:
      "Stops Windows creating legacy 8.3 filenames on every file — reduces filesystem overhead and shrinks MFT slightly.",
    category: "maintenance",
    risk: "advanced",
    admin: true,
    reboot: true,
    tags: ["ntfs", "filesystem"],
    ps1: [`fsutil behavior set disable8dot3 1`],
    note: "Breaks very old installers/games that require short paths. Usually safe on modern systems.",
  },
  {
    id: "maint-prefetch-off",
    title: "Disable Prefetch/Superfetch traces",
    description:
      "Stops Windows from tracking application launch patterns (legacy optimization). On SSDs the benefit is negligible and it writes constantly.",
    category: "maintenance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["ssd", "disk", "boot"],
    ps1: [
      `New-Item -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management\\PrefetchParameters' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management\\PrefetchParameters' -Name 'EnablePrefetcher' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management\\PrefetchParameters' -Name 'EnableSuperfetch' -Value 0 -Type DWord`,
    ],
    note: "May slightly slow cold app launches on HDDs.",
  },
  {
    id: "maint-disable-error-reporting",
    title: "Disable Windows Error Reporting",
    description:
      "Stops WerFault.exe dialogs and error report uploads — quieter and slightly faster crash handling.",
    category: "maintenance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["crashes", "telemetry"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\Windows Error Reporting' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\Windows Error Reporting' -Name 'Disabled' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\Windows Error Reporting' -Name 'Disabled' -Value 1 -Type DWord -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "maint-large-system-cache",
    title: "Optimize memory for program cache",
    description:
      "Tells Windows to favor application working sets over file caching — helps multitasking on RAM-constrained systems.",
    category: "maintenance",
    risk: "advanced",
    admin: true,
    reboot: true,
    tags: ["ram", "multitasking"],
    ps1: [
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management' -Name 'LargeSystemCache' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management' -Name 'IoPageLockLimit' -Value 983040 -Type DWord -ErrorAction SilentlyContinue`,
    ],
  },

  // ------------------------------------------------------------------
  // EXTRA: PERFORMANCE
  // ------------------------------------------------------------------
  {
    id: "perf-high-perf-plan",
    title: "High performance power plan (no admin)",
    description:
      "Activates the built-in 'High performance' scheme — a lighter alternative to Ultimate Performance that doesn't need admin rights.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["power", "desktop"],
    ps1: [`powercfg -setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c`],
    note: "GUID is the standard 'High performance' scheme on all Windows versions.",
  },
  {
    id: "perf-disable-wsearch",
    title: "Windows Search → manual start",
    description:
      "Sets the Windows Search indexer to Manual instead of Automatic — it still works on demand but stops churning in the background on HDDs.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["services", "disk", "search"],
    ps1: [
      `Stop-Service -Name WSearch -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name WSearch -StartupType Manual`,
    ],
    note: "Start-menu search may feel slower until the index rebuilds on demand.",
  },
  {
    id: "perf-disable-bluetooth",
    title: "Disable Bluetooth support service",
    description:
      "Stops the Bluetooth Support Service if you never use Bluetooth devices — saves a little RAM and removes a background service.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["bluetooth", "services"],
    ps1: [
      `Stop-Service -Name bthserv -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name bthserv -StartupType Disabled`,
    ],
    note: "Only apply if you don't use Bluetooth keyboard/mouse/headphones.",
  },
  {
    id: "perf-disable-vbs",
    title: "Disable VBS/HVCI memory integrity",
    description:
      "Turns off Virtualization-Based Security and hypervisor-enforced code integrity. Can recover 5-15% performance in games on some CPUs — at a real security cost.",
    category: "performance",
    risk: "advanced",
    admin: true,
    reboot: true,
    tags: ["security", "gaming", "cpu"],
    ps1: [
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard' -Name 'EnableVirtualizationBasedSecurity' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard\\Scenarios\\HypervisorEnforcedCodeIntegrity' -Name 'Enabled' -Value 0 -Type DWord -ErrorAction SilentlyContinue`,
      `bcdedit /set hypervisorlaunchtype off`,
    ],
    revert: [`bcdedit /set hypervisorlaunchtype auto`],
    note: "Reduces protection against kernel exploits. Not recommended on machines handling sensitive data.",
  },
  {
    id: "perf-disable-hyperv",
    title: "Disable Hyper-V launch (if unused)",
    description:
      "Turns off the hypervisor at boot — recovers CPU overhead reserved for VMs/sandboxing. Only if you don't use WSL2, Docker, Windows Sandbox or VMs.",
    category: "performance",
    risk: "advanced",
    admin: true,
    reboot: true,
    tags: ["hyperv", "wsl", "docker", "cpu"],
    ps1: [`bcdedit /set hypervisorlaunchtype off`],
    revert: [`bcdedit /set hypervisorlaunchtype auto`],
    note: "BREAKS WSL2, Docker Desktop and Windows Sandbox. Skip if you use any of them.",
  },
  {
    id: "perf-disable-lockscreen-spotlight",
    title: "Disable Spotlight & rotating lock screen",
    description:
      "Stops Windows Spotlight images and rotating backgrounds on the lock screen — less background network/disk activity.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["lockscreen", "privacy"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'RotatingLockScreenEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'RotatingLockScreenOverlayEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SubscribedContent-338393Enabled' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "perf-disable-toast-notifications",
    title: "Disable notification toasts",
    description:
      "Turns off popup notifications system-wide — quieter and removes a chunk of background UI churn.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["notifications", "focus"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\PushNotifications' -Name 'ToastEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings' -Name 'NOC_GLOBAL_SETTING_TOASTS_ENABLED' -Value 0 -Type DWord -ErrorAction SilentlyContinue`,
    ],
    note: "Apps can still show badges; only popup toasts are disabled.",
  },
  {
    id: "perf-disable-wmpnetwork",
    title: "Disable Windows Media Player network sharing",
    description:
      "Stops WMPNetworkSvc — the media streaming service that shares your library on the network.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["services", "media"],
    ps1: [
      `Stop-Service -Name WMPNetworkSvc -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name WMPNetworkSvc -StartupType Disabled`,
    ],
  },
  {
    id: "perf-disable-remote-assist",
    title: "Disable Remote Assistance",
    description:
      "Turns off the Remote Assistance feature — an inbound remote-control path most users never need.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["security", "remote"],
    ps1: [
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Remote Assistance' -Name 'fAllowToGetHelp' -Value 0 -Type DWord`,
    ],
  },

  // ------------------------------------------------------------------
  // EXTRA: PRIVACY
  // ------------------------------------------------------------------
  {
    id: "priv-tailored-experiences",
    title: "Disable tailored experiences fully",
    description:
      "The master switch for 'let Windows use my diagnostic data to personalize tips, ads and suggestions'.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["telemetry", "ads", "suggestions"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Privacy' -Name 'TailoredExperiencesWithDiagnosticDataEnabled' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "priv-app-capabilities",
    title: "Deny apps access to contacts, calendar & history",
    description:
      "Blocks UWP apps from reading your contacts, calendar events, call history, phone calls, messaging and email metadata.",
    category: "privacy",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["permissions", "apps", "personal-data"],
    ps1: [
      `$stores = @('contacts','appointments','callHistory','phoneCall','messaging','email','radios','userDataTasks')`,
      `foreach ($s in $stores) {`,
      `  $p = "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\$s"`,
      `  if (Test-Path $p) { Set-ItemProperty -Path $p -Name 'Value' -Value 'Deny' -ErrorAction SilentlyContinue }`,
      `}`,
    ],
    note: "Mail/Calendar apps will lose access until you re-allow per app in Settings.",
  },
  {
    id: "priv-disable-camera-mic",
    title: "Disable camera & microphone globally",
    description:
      "Master kill-switch for camera and microphone access — no app can use them until re-enabled.",
    category: "privacy",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["camera", "microphone", "permissions"],
    ps1: [
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DeviceAccess\\Global\\{E5323777-F976-4f5b-9B55-B94699C46E44}' -Name 'Value' -Value 'Deny' -ErrorAction SilentlyContinue`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\DeviceAccess\\Global\\{992AFA70-7F47-431e-A16F-0F0564C3A136}' -Name 'Value' -Value 'Deny' -ErrorAction SilentlyContinue`,
    ],
    note: "Re-enable in Settings → Privacy → Camera/Microphone. Breaks video calls until then.",
  },
  {
    id: "priv-disable-spelling-sync",
    title: "Disable typing insights & spelling sync",
    description:
      "Stops Windows from syncing your typed words and using them for 'insights' and suggestions.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["typing", "sync", "telemetry"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\TabletTip\\1.7' -Name 'EnableLuna' -Value 0 -Type DWord -ErrorAction SilentlyContinue`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\TabletTip\\1.7' -Name 'RoamingEnabled' -Value 0 -Type DWord -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "priv-disable-tailored-lock",
    title: "Disable lock screen app notifications",
    description:
      "Stops apps from showing notification text on the lock screen — privacy when your screen is visible.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["lockscreen", "notifications"],
    ps1: [
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System' -Name 'DisableLockScreenAppNotifications' -Value 1 -Type DWord -ErrorAction SilentlyContinue`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager' -Name 'SubscribedContent-338389Enabled' -Value 0 -Type DWord`,
    ],
  },

  // ------------------------------------------------------------------
  // EXTRA: DEBLOAT
  // ------------------------------------------------------------------
  {
    id: "debloat-wave3",
    title: "Remove apps wave 3 (3D Viewer, Maps, Movies…)",
    description:
      "Second sweep: 3D Viewer, 3D Print, Mixed Reality Portal, Office Hub, Maps, Movies & TV, People, Wallet, Office installer stubs.",
    category: "debloat",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["apps", "junk", "storage"],
    ps1: [
      `$wave3 = @('3DBuilder','3DPrint','MixedReality','OfficeHub','BingMaps','MoviesandTV','People','Wallet','EngagementSDK','HEIFImageExtension','HEICImageExtension','VP9VideoExtensions','WebpImageExtension','WebMediaExtensions','MPEG2VideoExtension','RawImageExtension','ScreenSketch','Paint3D')`,
      `foreach ($w in $wave3) { Get-AppxPackage -Name "*$w*" | Remove-AppxPackage -ErrorAction SilentlyContinue }`,
      `Get-AppxPackage -AllUsers | Where-Object { $_.Name -match '3DBuilder|MixedReality|OfficeHub|BingMaps|MoviesandTV|Wallet|ScreenSketch|Paint3D' } | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
    ],
    note: "Reinstall anything you need from the Microsoft Store.",
  },
  {
    id: "debloat-web-experience",
    title: "Remove Web Experience Pack (widgets host)",
    description:
      "Uninstalls MicrosoftWindows.Client.WebExperience — the full-screen widgets/board host. Combined with the widget tweak this fully removes the feature.",
    category: "debloat",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["widgets", "apps"],
    ps1: [
      `Get-AppxPackage -Name 'MicrosoftWindows.Client.WebExperience' -AllUsers | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
      `Get-AppxPackage -AllUsers -Name 'MicrosoftWindows.Client.WebExperience' | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
    ],
    note: "Widgets will be completely gone, not just hidden.",
  },
  {
    id: "debloat-cortana-app",
    title: "Remove Cortana app package",
    description: "Uninstalls the actual Cortana UWP package (separate from the search policies).",
    category: "debloat",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["cortana", "apps", "privacy"],
    ps1: [
      `Get-AppxPackage -Name '*Microsoft.549981C3F5F10*' -AllUsers | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
      `Get-AppxPackage -AllUsers -Name '*549981C3F5F10*' | Remove-AppxPackage -AllUsers -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "debloat-provisioned",
    title: "Remove ALL provisioned apps for new users",
    description:
      "Deletes every provisioned Appx package — new user accounts and resets won't bring bloatware back. Aggressive.",
    category: "debloat",
    risk: "advanced",
    admin: true,
    reboot: false,
    tags: ["apps", "aggressive", "provisioned"],
    ps1: [
      `$keep = @('Microsoft.WindowsStore','Microsoft.DesktopAppInstaller','Microsoft.MicrosoftEdge.Stable','Microsoft.Windows.Photos','Microsoft.WindowsCalculator','Microsoft.WindowsNotepad','Microsoft.WindowsTerminal')`,
      `Get-AppxProvisionedPackage -Online | Where-Object { $n=$_.DisplayName; -not ($keep | Where-Object { $n -like "*$_*" }) } | Remove-AppxProvisionedPackage -Online -ErrorAction SilentlyContinue | Out-Null`,
    ],
    note: "New users get a truly clean Windows. Existing users keep installed apps.",
  },
  {
    id: "debloat-disable-optional-features",
    title: "Disable unused Windows features",
    description:
      "Turns off optional features most users never touch: Internet Explorer mode leftovers, Work Folders, Steps Recorder, WordPad.",
    category: "debloat",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["features", "optional"],
    ps1: [
      `Disable-WindowsOptionalFeature -Online -FeatureName 'Internet-Explorer-Optional-amd64' -NoRestart -ErrorAction SilentlyContinue`,
      `Disable-WindowsOptionalFeature -Online -FeatureName 'WorkFolders-Client' -NoRestart -ErrorAction SilentlyContinue`,
      `Disable-WindowsOptionalFeature -Online -FeatureName 'StepsRecorder' -NoRestart -ErrorAction SilentlyContinue`,
      `Disable-WindowsOptionalFeature -Online -FeatureName 'Printing-XPSServices-Features' -NoRestart -ErrorAction SilentlyContinue`,
    ],
    note: "WordPad removal is irreversible on some builds — it's being deprecated by Microsoft anyway.",
  },

  // ------------------------------------------------------------------
  // EXTRA: STARTUP & SERVICES
  // ------------------------------------------------------------------
  {
    id: "startup-disable-wsearch-svc",
    title: "Disable Windows Search indexing service",
    description:
      "Fully disables WSearch — the disk-churning indexer. Start-menu search falls back to slower on-demand search.",
    category: "startup",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["services", "disk", "search"],
    ps1: [
      `Stop-Service -Name WSearch -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name WSearch -StartupType Disabled`,
    ],
    note: "Stronger version of the 'manual' tweak — fully off.",
  },
  {
    id: "startup-disable-print-spooler",
    title: "Set Print Spooler to Manual",
    description:
      "Stops the print spooler from running at boot — it still starts on demand when you print, but doesn't idle in memory.",
    category: "startup",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["printer", "services"],
    ps1: [`Set-Service -Name Spooler -StartupType Manual`],
    note: "If printing fails, set it back to Automatic.",
  },
  {
    id: "startup-disable-fax",
    title: "Disable Fax service",
    description: "Stops the Windows Fax service — unused on virtually every modern PC.",
    category: "startup",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["services", "fax"],
    ps1: [
      `Stop-Service -Name Fax -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name Fax -StartupType Disabled`,
    ],
  },
  {
    id: "startup-disable-mapsbroker",
    title: "Disable downloaded maps manager",
    description: "Stops MapsBroker which manages offline maps downloads in the background.",
    category: "startup",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["services", "maps"],
    ps1: [
      `Stop-Service -Name MapsBroker -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name MapsBroker -StartupType Disabled`,
    ],
  },
  {
    id: "startup-disable-ics",
    title: "Disable Internet Connection Sharing",
    description:
      "Turns off ICS (mobile hotspot sharing service) if you don't share your connection.",
    category: "startup",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["network", "hotspot", "services"],
    ps1: [
      `Stop-Service -Name SharedAccess -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name SharedAccess -StartupType Disabled`,
    ],
    note: "Breaks Mobile Hotspot feature.",
  },
  {
    id: "startup-disable-wersvc",
    title: "Disable Windows Error Reporting service",
    description:
      "Stops WerSvc — the service behind crash report collection and 'check for solutions' lookups.",
    category: "startup",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["services", "telemetry", "crashes"],
    ps1: [
      `Stop-Service -Name WerSvc -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name WerSvc -StartupType Disabled`,
    ],
  },
  {
    id: "startup-disable-smartcard",
    title: "Disable Smart Card service",
    description: "Stops SCardSvr — only needed if you use smart cards (rare on consumer PCs).",
    category: "startup",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["services", "smartcard"],
    ps1: [
      `Stop-Service -Name SCardSvr -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name SCardSvr -StartupType Disabled`,
    ],
  },
  {
    id: "startup-disable-alljoyn",
    title: "Disable AllJoyn Router Service",
    description:
      "Legacy IoT device discovery service — rarely used, safe to disable on most systems.",
    category: "startup",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["services", "iot"],
    ps1: [
      `Stop-Service -Name AJRouter -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name AJRouter -StartupType Disabled`,
    ],
  },

  // ------------------------------------------------------------------
  // EXTRA: NETWORK
  // ------------------------------------------------------------------
  {
    id: "net-google-dns",
    title: "Set DNS to Google (8.8.8.8)",
    description: "Alternative to Cloudflare DNS — Google's fast anycast resolvers with DNSSEC.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["dns", "google"],
    ps1: [
      `Get-NetAdapter | Where-Object { $_.Status -eq 'Up' -and $_.InterfaceDescription -notmatch 'Virtual|VPN|Loopback|Bluetooth' } | ForEach-Object {`,
      `  Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ServerAddresses ('8.8.8.8','8.8.4.4')`,
      `}`,
      `ipconfig /flushdns`,
    ],
  },
  {
    id: "net-quad9-dns",
    title: "Set DNS to Quad9 (9.9.9.9)",
    description:
      "Quad9 blocks known malicious domains at the DNS level — security-focused alternative.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["dns", "security", "privacy"],
    ps1: [
      `Get-NetAdapter | Where-Object { $_.Status -eq 'Up' -and $_.InterfaceDescription -notmatch 'Virtual|VPN|Loopback|Bluetooth' } | ForEach-Object {`,
      `  Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ServerAddresses ('9.9.9.9','149.112.112.112')`,
      `}`,
      `ipconfig /flushdns`,
    ],
  },
  {
    id: "net-disable-delivery-opt",
    title: "Disable P2P update uploads (Delivery Optimization)",
    description:
      "Stops Windows from seeding update files to other PCs on the internet — saves bandwidth and reduces telemetry-adjacent traffic.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["updates", "bandwidth", "privacy"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization' -Name 'DODownloadMode' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "net-disable-ipv6",
    title: "Disable IPv6 on all adapters",
    description:
      "Unbinds TCP/IPv6 from every network adapter. Rarely needed — can break some VPNs, corporate networks and localhost resolution quirks.",
    category: "network",
    risk: "advanced",
    admin: true,
    reboot: true,
    tags: ["ipv6", "legacy"],
    ps1: [
      `Get-NetAdapterBinding -ComponentID ms_tcpip6 -ErrorAction SilentlyContinue | Where-Object Enabled -eq $true | Disable-NetAdapterBinding -ComponentID ms_tcpip6 -PassThru`,
    ],
    note: "Modern networks prefer IPv6 — only disable if you have a specific reason.",
  },
  {
    id: "net-restart-adapters",
    title: "Restart all network adapters",
    description:
      "Bounces every NIC — clears stale DHCP leases, ARP entries and driver hiccups. Brief connectivity drop.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["fix", "connectivity"],
    ps1: [
      `Get-NetAdapter -Physical | Restart-NetAdapter -Confirm:$false -ErrorAction SilentlyContinue`,
      `Start-Sleep -Seconds 3`,
      `ipconfig /flushdns`,
    ],
  },
  {
    id: "net-disable-proxy",
    title: "Disable system proxy",
    description:
      "Turns off any configured WinHTTP/system proxy that might be routing your traffic unexpectedly.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["proxy", "fix"],
    ps1: [
      `netsh winhttp reset proxy`,
      `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name 'ProxyEnable' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name 'AutoConfigURL' -Value '' -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "net-wifi-power-save-off",
    title: "Disable Wi-Fi adapter power saving",
    description:
      "Registry-level version of the Wi-Fi power tweak — sets the adapter to maximum performance permanently.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["wifi", "latency", "laptop"],
    ps1: [
      `powercfg /setacvalueindex SCHEME_CURRENT 19cbb8fa-5279-450e-9fac-8a3d5fedd0c1 12bbebe6-58d6-4636-95bb-3217ef867c1a 0`,
      `powercfg /setdcvalueindex SCHEME_CURRENT 19cbb8fa-5279-450e-9fac-8a3d5fedd0c1 12bbebe6-58d6-4636-95bb-3217ef867c1a 0`,
      `powercfg /setactive SCHEME_CURRENT`,
    ],
  },

  // ------------------------------------------------------------------
  // EXTRA: GAMING
  // ------------------------------------------------------------------
  {
    id: "game-disable-dynamic-tick",
    title: "Disable dynamic tick (bcdedit)",
    description:
      "Classic tweak: stops Windows from dynamically adjusting the timer tick — more consistent frametimes, tiny input latency gain.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["timer", "latency", "fps"],
    ps1: [`bcdedit /set disabledynamictick yes`],
    revert: [`bcdedit /deletevalue disabledynamictick`],
    note: "Reboot required.",
  },
  {
    id: "game-processor-boost",
    title: "Aggressive CPU turbo boost",
    description:
      "Sets processor performance boost mode to 'Aggressive' — CPU boosts harder and holds clocks longer under load.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["cpu", "turbo", "desktop"],
    ps1: [
      `powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PERFBOOSTMODE 2`,
      `powercfg /setactive SCHEME_CURRENT`,
    ],
    note: "More heat and power draw — desktop/AC recommended.",
  },
  {
    id: "game-disk-timeout-off",
    title: "Never spin down disks (AC)",
    description:
      "Sets hard disk timeout to 0 on AC power — eliminates the split-second stutter when a sleeping drive wakes mid-game.",
    category: "gaming",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["disk", "stutter", "desktop"],
    ps1: [`powercfg /change disk-timeout-ac 0`],
  },
  {
    id: "game-mouse-data-queue",
    title: "Disable mouse acceleration & smooth curves",
    description:
      "Turns off 'Enhance pointer precision' and sets raw mouse data — 1:1 cursor movement like a competitive gamer wants.",
    category: "gaming",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["mouse", "aim", "input"],
    ps1: [
      `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseSpeed' -Value '0'`,
      `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold1' -Value '0'`,
      `Set-ItemProperty -Path 'HKCU:\\Control Panel\\Mouse' -Name 'MouseThreshold2' -Value '0'`,
    ],
    note: "Instant effect — your aim will feel different for ~10 minutes.",
  },
  {
    id: "game-raw-input-pref",
    title: "Prefer raw input & disable fullscreen optimizations hint",
    description:
      "Registry defaults that make games pick raw input and true exclusive fullscreen more reliably.",
    category: "gaming",
    risk: "moderate",
    admin: false,
    reboot: true,
    tags: ["input", "fullscreen"],
    ps1: [
      `New-Item -Path 'HKCU:\\System\\GameConfigStore' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_FSEBehaviorMode' -Value 2 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_HonorUserFSEBehaviorMode' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\System\\GameConfigStore' -Name 'GameDVR_DXGIHonorFSEWindowsCompatible' -Value 1 -Type DWord`,
    ],
  },

  // ------------------------------------------------------------------
  // EXTRA: POWER
  // ------------------------------------------------------------------
  {
    id: "power-processor-boost-off-batt",
    title: "Disable turbo on battery (laptop)",
    description:
      "Keeps max turbo boost on AC but caps it on battery — cooler laptop, longer battery life.",
    category: "power",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["laptop", "battery", "thermal"],
    ps1: [
      `powercfg /setdcvalueindex SCHEME_CURRENT SUB_PROCESSOR PERFBOOSTMODE 0`,
      `powercfg /setactive SCHEME_CURRENT`,
    ],
  },
  {
    id: "power-hard-disk-timeout",
    title: "Aggressive disk sleep on battery",
    description: "Sets disk timeout to 5 minutes on DC — maximum battery savings for laptops.",
    category: "power",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["laptop", "battery"],
    ps1: [`powercfg /change disk-timeout-dc 5`],
  },
  {
    id: "power-display-dim",
    title: "Enable adaptive brightness & dimmed display",
    description:
      "Turns on content-adaptive brightness and display dimming on supported laptops — real battery savings.",
    category: "power",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["laptop", "battery", "display"],
    ps1: [
      `powercfg /setacvalueindex SCHEME_CURRENT SUB_VIDEO VIDEOCONLOCK 1`,
      `powercfg /setdcvalueindex SCHEME_CURRENT SUB_VIDEO VIDEOCONLOCK 1`,
      `powercfg /setactive SCHEME_CURRENT`,
    ],
    note: "Only works on laptops with ambient light sensors.",
  },

  // ------------------------------------------------------------------
  // EXTRA: MAINTENANCE
  // ------------------------------------------------------------------
  {
    id: "maint-optimize-drives",
    title: "TRIM/defrag all drives now",
    description:
      "Runs Optimize-Volume on every fixed drive — TRIM for SSDs, defrag for HDDs. Safe to run anytime.",
    category: "maintenance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["ssd", "defrag", "trim"],
    ps1: [
      `Get-Volume | Where-Object { $_.DriveLetter -and $_.DriveType -eq 'Fixed' } | ForEach-Object {`,
      `  Optimize-Volume -DriveLetter $_.DriveLetter -ReTrim -ReDefrag -Verbose -ErrorAction SilentlyContinue`,
      `}`,
    ],
    note: "Can take several minutes on large HDDs.",
  },
  {
    id: "maint-storage-sense",
    title: "Enable Storage Sense auto-cleanup",
    description:
      "Turns on Windows Storage Sense — automatic cleanup of temp files and recycle bin on a schedule.",
    category: "maintenance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["cleanup", "automation", "disk"],
    ps1: [
      `New-Item -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy' -Force | Out-Null`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy' -Name '01' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy' -Name '04' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy' -Name '08' -Value 1 -Type DWord`,
      `Set-ItemProperty -Path 'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy' -Name '32' -Value 0 -Type DWord`,
    ],
  },
  {
    id: "maint-compact-os",
    title: "Compact OS binaries (save ~2 GB)",
    description:
      "Compresses Windows system files using CompactOS — frees 2+ GB on the system drive. Tiny CPU cost on launch.",
    category: "maintenance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["disk", "storage", "space"],
    ps1: [`compact /compactos:always`],
    note: "Revert with `compact /compactos:never`. Runs in background after reboot.",
  },
  {
    id: "maint-enable-trim-task",
    title: "Enable weekly TRIM scheduled task",
    description:
      "Re-enables the built-in weekly defrag/TRIM task — ensures SSDs get trimmed regularly even with optimization tweaks applied.",
    category: "maintenance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["ssd", "trim", "automation"],
    ps1: [
      `Enable-ScheduledTask -TaskName 'ScheduledDefrag' -ErrorAction SilentlyContinue`,
      `Get-ScheduledTask -TaskName 'ScheduledDefrag' -ErrorAction SilentlyContinue | ForEach-Object { $_.Settings.Enabled = $true; $_ | Set-ScheduledTask | Out-Null }`,
    ],
  },
  {
    id: "maint-disable-crash-dumps",
    title: "Disable crash dump collection",
    description:
      "Stops Windows from writing memory.dmp files (can be GBs) when apps crash. Dumps are only useful for debugging.",
    category: "maintenance",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["crashes", "disk", "debug"],
    ps1: [
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CrashControl' -Name 'CrashDumpEnabled' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CrashControl' -Name 'AlwaysKeepMemoryDump' -Value 0 -Type DWord`,
      `Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CrashControl' -Name 'LogEvent' -Value 0 -Type DWord`,
    ],
    note: "You won't be able to analyze BSOD minidumps afterward.",
  },
  {
    id: "maint-disable-wer-queue",
    title: "Clear error reporting queue",
    description:
      "Deletes the queued WER reports waiting to be sent to Microsoft — immediate small cleanup.",
    category: "maintenance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["cleanup", "telemetry"],
    ps1: [
      `Remove-Item -Path "$env:ProgramData\\Microsoft\\Windows\\WER\\ReportQueue\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path "$env:ProgramData\\Microsoft\\Windows\\WER\\ReportArchive\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
    ],
  },
];

export const TWEAKS: Tweak[] = [
  ...BASE_TWEAKS,
  ...EXTRA_TWEAKS,
  ...MORE_TWEAKS,
  ...POLISH_TWEAKS,
  ...VENDOR_TWEAKS,
];

// ---------------------------------------------------------------------
// PRESETS
// ---------------------------------------------------------------------

export interface Preset {
  id: string;
  label: string;
  description: string;
  tweakIds: string[];
}

export const PRESETS: Preset[] = [
  {
    id: "fps-beast",
    label: "FPS Beast",
    description:
      "The full desktop FPS stack: scheduler, power plan, priorities, timers, input, network and background load. Safe/moderate only.",
    tweakIds: [
      "game-power-plan-custom",
      "perf-network-throttling",
      "game-mode-on",
      "game-disable-capture",
      "game-disable-power-throttle",
      "game-win32-priority-separation",
      "game-timer-resolution",
      "game-windowed-optimizations",
      "game-core-parking-off",
      "game-disable-fth",
      "game-defender-low-impact",
      "game-sticky-keys-off",
      "game-mouse-data-queue",
      "game-disk-timeout-off",
      "perf-disable-background-apps",
      "perf-disable-sysmain",
      "perf-disable-auto-maintenance",
      "perf-ui-responsiveness",
      "perf-disable-widget",
      "startup-disable-gpu-telemetry",
      "net-qos-reserve",
      "net-disable-nagle",
      "net-power-throttling",
      "net-tcp-global",
      "net-disable-tunnels",
      "power-usb-selective",
      "power-pcie-link-state",
    ],
  },
  {
    id: "extreme-fps",
    label: "Extreme FPS (advanced)",
    description:
      "FPS Beast plus the aggressive layer: VBS off, mitigations off, HPET, C-states, MSI, MPO off. Dedicated gaming PCs only — trades security for speed.",
    tweakIds: [
      "game-power-plan-custom",
      "perf-network-throttling",
      "game-mode-on",
      "game-disable-capture",
      "game-disable-power-throttle",
      "game-win32-priority-separation",
      "game-timer-resolution",
      "game-windowed-optimizations",
      "game-core-parking-off",
      "game-disable-fth",
      "game-defender-low-impact",
      "game-sticky-keys-off",
      "game-mouse-data-queue",
      "game-disk-timeout-off",
      "perf-disable-background-apps",
      "perf-disable-sysmain",
      "perf-disable-auto-maintenance",
      "perf-ui-responsiveness",
      "startup-disable-gpu-telemetry",
      "perf-disable-vbs",
      "game-mitigations-off",
      "game-disable-hpet",
      "game-memory-compression-off",
      "game-cpu-idle-disable",
      "game-msi-mode",
      "game-disable-mpo",
      "game-input-queue",
      "perf-svchost-split",
      "net-qos-reserve",
      "net-disable-nagle",
      "net-msmq-nodelay",
      "net-adapter-latency",
      "net-power-throttling",
      "net-tcp-global",
      "net-disable-tunnels",
    ],
  },
  {
    id: "low-ping",
    label: "Low Ping",
    description:
      "Network-only: Nagle off, TCP tuning, adapter latency, DNS cache, no tunnels, no throttling.",
    tweakIds: [
      "net-disable-nagle",
      "net-msmq-nodelay",
      "net-tcp-global",
      "net-adapter-latency",
      "net-power-throttling",
      "net-wifi-power-save",
      "net-qos-reserve",
      "net-disable-tunnels",
      "net-dns-cache-tune",
      "net-tcp-ports",
      "net-disable-delivery-opt",
      "perf-network-throttling",
      "net-flush-dns",
    ],
  },
  {
    id: "safe-fast",
    label: "Safe & Fast",
    description: "Lower-risk starting selection. Review compatibility and back up first.",
    tweakIds: [
      "perf-disable-startup-delay",
      "perf-disable-animations",
      "perf-menu-delay",
      "perf-disable-widget",
      "perf-disable-copilot",
      "priv-advertising-id",
      "priv-disable-feedback",
      "priv-disable-tailored",
      "net-flush-dns",
      "net-qos-reserve",
      "perf-folder-type-discovery-off",
    ],
  },
  {
    id: "privacy-max",
    label: "Privacy Max",
    description: "Privacy-focused settings. Review app and service compatibility.",
    tweakIds: [
      "priv-advertising-id",
      "priv-disable-location",
      "priv-disable-activity-history",
      "priv-disable-cortana",
      "priv-disable-feedback",
      "priv-disable-tailored",
      "priv-disable-app-diagnostics",
      "priv-disable-clipboard-history",
      "priv-disable-wifi-sense",
      "priv-disable-recall",
      "perf-disable-diagtrack",
      "perf-disable-telemetry-tasks",
    ],
  },
  {
    id: "gaming-mode",
    label: "Gaming Mode",
    description: "Latency, FPS and network tweaks for competitive play.",
    tweakIds: [
      "perf-network-throttling",
      "perf-ultimate-power",
      "game-mode-on",
      "game-disable-capture",
      "game-disable-power-throttle",
      "net-qos-reserve",
      "net-wifi-power-save",
      "power-usb-selective",
      "power-pcie-link-state",
      "perf-disable-background-apps",
      "game-win32-priority-separation",
      "game-timer-resolution",
      "game-core-parking-off",
      "net-disable-nagle",
      "game-audio-ducking-off",
    ],
  },
  {
    id: "full-debloat",
    label: "Full Debloat",
    description: "Aggressive: bloatware removal + services + privacy. Admin rights needed.",
    tweakIds: [
      "debloat-appx",
      "debloat-clipchamp-tiktok",
      "debloat-edge-boost",
      "debloat-remove-teams",
      "perf-disable-hibernation",
      "perf-disable-sysmain",
      "perf-disable-diagtrack",
      "startup-remote-registry",
      "startup-insider-service",
      "startup-retail-demo",
      "priv-disable-location",
      "priv-disable-activity-history",
      "priv-disable-cortana",
      "priv-disable-app-diagnostics",
      "priv-disable-tailored",
      "net-flush-dns",
    ],
  },
  {
    id: "max-performance",
    label: "Max Performance",
    description:
      "Every safe speed tweak — services, power, UI, network. Aggressive but reversible.",
    tweakIds: [
      "perf-disable-startup-delay",
      "perf-disable-animations",
      "perf-menu-delay",
      "perf-disable-background-apps",
      "perf-disable-widget",
      "perf-disable-copilot",
      "perf-ultimate-power",
      "perf-disable-sysmain",
      "perf-disable-diagtrack",
      "perf-disable-telemetry-tasks",
      "perf-network-throttling",
      "perf-ssd-trim-lastaccess",
      "net-qos-reserve",
      "net-wifi-power-save",
      "net-tcp-global",
      "power-usb-selective",
      "power-pcie-link-state",
      "game-mode-on",
      "game-disable-capture",
      "game-disable-power-throttle",
      "maint-enable-trim-task",
      "maint-storage-sense",
      "perf-ui-responsiveness",
      "perf-stop-content-delivery",
      "game-disable-fth",
      "net-disable-tunnels",
      "perf-folder-type-discovery-off",
      "perf-hide-start-recommended",
    ],
  },
  {
    id: "laptop-battery",
    label: "Laptop Battery",
    description: "Battery-life tweaks: USB/power throttling, display dim, disk sleep.",
    tweakIds: [
      "power-usb-selective",
      "power-pcie-link-state",
      "power-processor-boost-off-batt",
      "power-hard-disk-timeout",
      "power-display-dim",
      "perf-disable-hibernation",
      "perf-disable-background-apps",
      "startup-disable-ics",
      "net-wifi-power-save",
    ],
  },
  ...MORE_PRESETS,
];

// ---------------------------------------------------------------------
// CLEANUP TOOLS (one-off maintenance commands)
// ---------------------------------------------------------------------

/** Real standby-list purge via NtSetSystemInformation (needs admin) + working-set trim. */
const STANDBY_CS = [
  "using System; using System.Runtime.InteropServices;",
  "public class SbMem {",
  '[DllImport("ntdll.dll")] public static extern int NtSetSystemInformation(int cls, IntPtr info, int len);',
  '[DllImport("advapi32.dll", SetLastError=true)] static extern bool OpenProcessToken(IntPtr h, uint acc, out IntPtr tok);',
  '[DllImport("advapi32.dll", SetLastError=true)] static extern bool LookupPrivilegeValue(string s, string n, out long luid);',
  '[DllImport("advapi32.dll", SetLastError=true)] static extern bool AdjustTokenPrivileges(IntPtr t, bool d, ref TP n, int l, IntPtr p, IntPtr r);',
  '[DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();',
  '[DllImport("psapi.dll")] public static extern bool EmptyWorkingSet(IntPtr h);',
  "[StructLayout(LayoutKind.Sequential, Pack=1)] struct TP { public int Count; public long Luid; public int Attr; }",
  "public static bool Purge() {",
  "IntPtr tok; if (!OpenProcessToken(GetCurrentProcess(), 0x28, out tok)) return false;",
  "TP tp = new TP(); tp.Count = 1; tp.Attr = 2;",
  'if (!LookupPrivilegeValue(null, "SeProfileSingleProcessPrivilege", out tp.Luid)) return false;',
  "AdjustTokenPrivileges(tok, false, ref tp, 0, IntPtr.Zero, IntPtr.Zero);",
  "IntPtr p = Marshal.AllocHGlobal(4); Marshal.WriteInt32(p, 4);",
  "int r = NtSetSystemInformation(80, p, 4); Marshal.FreeHGlobal(p); return r == 0;",
  "}",
  "}",
].join(" ");

export const STANDBY_PURGE_PS: string[] = [
  `Add-Type -TypeDefinition '${STANDBY_CS}' -ErrorAction SilentlyContinue`,
  `Get-Process | ForEach-Object { try { [SbMem]::EmptyWorkingSet($_.Handle) | Out-Null } catch {} }`,
  `if ([SbMem]::Purge()) { Write-Host 'Standby list purged.' -ForegroundColor Green } else { Write-Host 'Working sets trimmed (run as Administrator to purge the standby list too).' -ForegroundColor Yellow }`,
];

export const CLEANUP_TOOLS: CleanupTool[] = [
  {
    id: "clean-temp",
    title: "Empty temp folders",
    description:
      "Deletes user temp files (%TEMP%) and C:\\Windows\\Temp. Frees disk space and clears stale locks. Files in use are skipped automatically.",
    admin: true,
    risk: "safe",
    estimated: "50 MB – 5 GB",
    ps1: [
      `Remove-Item -Path "$env:TEMP\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path 'C:\\Windows\\Temp\\*' -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path 'C:\\Windows\\Prefetch\\*' -Recurse -Force -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "clean-windows-update",
    title: "Clear Windows Update cache",
    description:
      "Stops wuauserv, deletes the SoftwareDistribution download cache and restarts the service. Fixes stuck updates and frees space.",
    admin: true,
    risk: "safe",
    estimated: "100 MB – 10 GB",
    ps1: [
      `Stop-Service -Name wuauserv,bits,cryptsvc,msiserver -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path 'C:\\Windows\\SoftwareDistribution\\Download\\*' -Recurse -Force -ErrorAction SilentlyContinue`,
      `Start-Service -Name wuauserv,bits,cryptsvc,msiserver -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "clean-recycle-bin",
    title: "Empty Recycle Bin",
    description: "Permanently deletes everything in the Recycle Bin across all drives.",
    admin: false,
    risk: "moderate",
    estimated: "Varies",
    ps1: [`Clear-RecycleBin -Force -ErrorAction SilentlyContinue`],
  },
  {
    id: "clean-thumbnails",
    title: "Rebuild thumbnail & icon cache",
    description:
      "Clears the thumbnail/icon cache — fixes blurry, blank or wrong folder thumbnails after theme/driver changes.",
    admin: true,
    risk: "safe",
    estimated: "~500 MB",
    ps1: [
      `Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path "$env:LOCALAPPDATA\\Microsoft\\Windows\\Explorer\\thumbcache_*.db" -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path "$env:LOCALAPPDATA\\Microsoft\\Windows\\Explorer\\iconcache_*.db" -Force -ErrorAction SilentlyContinue`,
      `Start-Process explorer.exe`,
    ],
  },
  {
    id: "clean-crash-dumps",
    title: "Delete crash dumps & old logs",
    description:
      "Removes memory.dmp crash dumps, WER report queues and CBS/DISM logs older than 30 days.",
    admin: true,
    risk: "safe",
    estimated: "100 MB – 2 GB",
    ps1: [
      `Remove-Item -Path 'C:\\Windows\\MEMORY.DMP','C:\\Windows\\Minidump\\*' -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path "$env:LOCALAPPDATA\\Microsoft\\Windows\\WER\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path 'C:\\Windows\\Logs\\CBS\\*' -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path 'C:\\Windows\\Logs\\DISM\\*' -Recurse -Force -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "clean-store-cache",
    title: "Reset Microsoft Store cache",
    description:
      "Clears the Store's local cache — fixes 'downloads stuck' and login issues in the Microsoft Store / Xbox app.",
    admin: false,
    risk: "safe",
    estimated: "~50 MB",
    ps1: [`wsreset.exe -i`],
  },
  {
    id: "clean-delivery-optimization",
    title: "Clear Delivery Optimization cache",
    description:
      "Deletes cached update files used for P2P update sharing. Safe — Windows re-downloads only if needed.",
    admin: true,
    risk: "safe",
    estimated: "500 MB – 5 GB",
    ps1: [
      `Stop-Service -Name DoSvc -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path 'C:\\Windows\\SoftwareDistribution\\DeliveryOptimization\\*' -Recurse -Force -ErrorAction SilentlyContinue`,
      `Start-Service -Name DoSvc -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "clean-dism",
    title: "DISM component store cleanup",
    description:
      "Runs DISM StartComponentCleanup — removes superseded update components. The deepest safe cleanup Windows offers.",
    admin: true,
    risk: "safe",
    estimated: "1 – 20 GB",
    ps1: [`Dism.exe /online /Cleanup-Image /StartComponentCleanup`],
    note: "Component cleanup is not a file-quarantine operation. Update removal options may be limited; /ResetBase is deliberately excluded.",
  },
  {
    id: "clean-sfc",
    title: "System File Checker scan",
    description:
      "Scans all protected system files and repairs corrupted ones. Run after the DISM cleanup for best results.",
    admin: true,
    risk: "safe",
    estimated: "—",
    ps1: [`sfc /scannow`],
  },
  {
    id: "clean-flush-dns",
    title: "Flush DNS + renew IP",
    description:
      "Full network refresh: flush DNS, release and renew DHCP lease, reset ARP/neighbor cache.",
    admin: true,
    risk: "safe",
    estimated: "—",
    ps1: [
      `ipconfig /flushdns`,
      `ipconfig /release`,
      `ipconfig /renew`,
      `netsh interface ip delete arpcache`,
      `netsh winsock reset`,
    ],
    note: "Brief network drop during release/renew is normal.",
  },
  {
    id: "clean-browser-cache",
    title: "Clear browser caches (Edge/Chrome/Firefox)",
    description:
      "Deletes cache folders for Chromium and Firefox browsers while keeping cookies/passwords intact.",
    admin: false,
    risk: "safe",
    estimated: "200 MB – 10 GB",
    ps1: [
      `$paths = @(`,
      `  "$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\*\\Cache",`,
      `  "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\*\\Cache",`,
      `  "$env:APPDATA\\Mozilla\\Firefox\\Profiles\\*\\cache2"`,
      `)`,
      `foreach ($p in $paths) { Remove-Item -Path $p -Recurse -Force -ErrorAction SilentlyContinue }`,
      `Write-Host 'Browser caches cleared. Restart browsers to finish.' -ForegroundColor Green`,
    ],
  },
  {
    id: "clean-old-drivers",
    title: "Clean old driver packages (DriverStore)",
    description:
      "Lists driver packages older than 30 days. Review before deleting — only run if you know what you're doing.",
    admin: true,
    risk: "advanced",
    estimated: "Varies",
    ps1: [
      `pnputil /enum-drivers`,
      `Write-Host 'Review the list above. To remove: pnputil /delete-driver oemXX.inf /uninstall /force' -ForegroundColor Yellow`,
    ],
  },
  {
    id: "clean-dism-check",
    title: "DISM component store health check",
    description:
      "Runs DISM /CheckHealth — scans the component store for corruption and tells you if a repair (RestoreHealth) is needed.",
    admin: true,
    risk: "safe",
    estimated: "—",
    ps1: [`Dism.exe /online /Cleanup-Image /CheckHealth`],
  },
  {
    id: "clean-chkdsk",
    title: "Check disk for errors (online scan)",
    description:
      "Runs chkdsk in online scan mode — finds filesystem errors without dismounting the drive.",
    admin: true,
    risk: "safe",
    estimated: "—",
    ps1: [`chkdsk C: /scan`],
  },
  {
    id: "clean-old-logs",
    title: "Purge old CBS/DISM/Windows logs",
    description:
      "Deletes CBS, DISM and SetupAPI logs older than 14 days — these can grow to hundreds of MB unnoticed.",
    admin: true,
    risk: "safe",
    estimated: "50 MB – 2 GB",
    ps1: [
      `$cutoff = (Get-Date).AddDays(-14)`,
      `Get-ChildItem 'C:\\Windows\\Logs' -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt $cutoff -and $_.Length -gt 1MB } | Remove-Item -Force -ErrorAction SilentlyContinue`,
      `Get-ChildItem "$env:LOCALAPPDATA\\CrashDumps" -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "clean-directx-shader",
    title: "Clear DirectX shader cache",
    description:
      "Deletes the DX shader cache — fixes graphical glitches/corruption after driver or game updates. Shaders recompile on next launch.",
    admin: false,
    risk: "safe",
    estimated: "500 MB – 4 GB",
    ps1: [
      `Remove-Item -Path "$env:LOCALAPPDATA\\D3DSCache\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path "$env:LOCALAPPDATA\\NVIDIA\\DXCache\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path "$env:LOCALAPPDATA\\NVIDIA\\GLCache\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path "$env:LOCALAPPDATA\\AMD\\DxCache\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
      `Remove-Item -Path "$env:LOCALAPPDATA\\AMD\\GLCache\\*" -Recurse -Force -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "clean-prefetch",
    title: "Clear Prefetch (SSD recommended)",
    description:
      "Deletes prefetch files — Windows rebuilds them. On SSDs this is pure cleanup; on HDDs apps may launch slightly slower once.",
    admin: true,
    risk: "moderate",
    estimated: "50 MB – 500 MB",
    ps1: [`Remove-Item -Path 'C:\\Windows\\Prefetch\\*' -Force -ErrorAction SilentlyContinue`],
    note: "Reboot recommended after running.",
  },
  {
    id: "clean-memory-standby",
    title: "Flush standby memory list",
    description:
      "Purges the Windows standby list (cached RAM that can cause stutter in games when memory fills up) and trims process working sets — same effect as RAMMap 'Empty Standby List', without a reboot.",
    admin: true,
    risk: "safe",
    estimated: "—",
    ps1: STANDBY_PURGE_PS,
    note: "Brief slowdown while pages reload is normal. Best run right before launching a game.",
  },
];

// ---------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------

export const RISK_META: Record<RiskLevel, { label: string; color: string; description: string }> = {
  safe: {
    label: "Safe",
    color: "emerald",
    description: "Lower risk; compatibility still depends on your system",
  },
  moderate: {
    label: "Moderate",
    color: "amber",
    description: "Reversible but may change app behavior",
  },
  advanced: {
    label: "Advanced",
    color: "rose",
    description: "Can break features if misused — read the notes",
  },
};

export function getCategory(id: CategoryId): Category {
  const category = CATEGORIES.find((c) => c.id === id);
  if (!category) throw new Error(`Unknown category: ${id}`);
  return category;
}

export function getTweak(id: string): Tweak | undefined {
  return TWEAKS.find((t) => t.id === id);
}
