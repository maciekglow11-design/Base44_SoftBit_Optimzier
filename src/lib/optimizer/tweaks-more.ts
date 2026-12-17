import type { Preset, Tweak } from "./tweaks";

// =====================================================================
// Additional tweaks (v1.3). Rules for this file:
//  - every change is a literal registry/service write, so the Safety Center
//    can verify it by reading Windows state, and the automatic snapshot can
//    undo it;
//  - anything else ships an explicit `revert`;
//  - no tweak here lowers system security without saying so.
// =====================================================================

const R = String.raw;
const reg = (path: string, name: string, value: string | number, type = "DWord") =>
  `Set-ItemProperty -Path '${path}' -Name '${name}' -Value ${value} -Type ${type}`;

const EXPLORER_ADV = R`HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\Advanced`;
const SEARCH_SETTINGS = R`HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\SearchSettings`;
const CDP = R`HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\CDP`;
const CLASSIC_MENU_CLSID = R`HKCU:\Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}`;

export const MORE_TWEAKS: Tweak[] = [
  // ------------------------------------------------------------------
  // PERFORMANCE / UI
  // ------------------------------------------------------------------
  {
    id: "perf-end-task-taskbar",
    title: '"End task" in taskbar right-click menu',
    description:
      "Adds an End task entry to the taskbar context menu of a window (Windows 11 23H2+). Kills a frozen game or app in one click without opening Task Manager.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["usability", "frozen apps", "windows 11"],
    ps1: [reg(`${EXPLORER_ADV}\\TaskbarDeveloperSettings`, "TaskbarEndTask", 1)],
    note: "Windows 11 only; harmless on Windows 10.",
  },
  {
    id: "perf-explorer-this-pc",
    title: "Open File Explorer on This PC",
    description:
      "File Explorer opens on This PC instead of Home/Quick access, so it does not build the recent/cloud file list on every launch.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["explorer", "ui"],
    ps1: [reg(EXPLORER_ADV, "LaunchTo", 1)],
  },
  {
    id: "perf-start-no-recommendations",
    title: "Stop tracking recent files & apps in Start",
    description:
      "Disables the recently opened files/apps tracking behind the Start menu Recommended section and Jump Lists. Less background indexing, cleaner Start.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["start menu", "privacy"],
    ps1: [
      reg(EXPLORER_ADV, "Start_TrackDocs", 0),
      reg(EXPLORER_ADV, "Start_TrackProgs", 0),
      reg(EXPLORER_ADV, "Start_IrisRecommendations", 0),
    ],
  },
  {
    id: "perf-classic-context-menu",
    title: "Classic right-click menu (Windows 11)",
    description:
      "Restores the full Windows 10 style context menu in Windows 11, so you do not need the extra Show more options click. Opens faster with many shell extensions.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["windows 11", "usability", "explorer"],
    ps1: [
      `New-Item -Path '${CLASSIC_MENU_CLSID}\\InprocServer32' -Force | Out-Null`,
      `Set-ItemProperty -Path '${CLASSIC_MENU_CLSID}\\InprocServer32' -Name '(default)' -Value ''`,
    ],
    revert: [
      `Remove-Item -Path '${CLASSIC_MENU_CLSID}' -Recurse -Force -ErrorAction SilentlyContinue`,
    ],
    note: "Sign out and in (or restart Explorer) to see the change.",
  },
  {
    id: "perf-disable-autoplay",
    title: "Disable AutoPlay for all media",
    description:
      "Stops Windows from prompting or auto-running programs when a USB drive or disc is inserted. Faster plug-in response and a classic malware vector closed.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["usb", "security"],
    ps1: [
      reg(
        R`HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\AutoplayHandlers`,
        "DisableAutoplay",
        1,
      ),
    ],
  },

  // ------------------------------------------------------------------
  // PRIVACY
  // ------------------------------------------------------------------
  {
    id: "priv-disable-bing-start-policy",
    title: "No web results in Start search (policy)",
    description:
      "Sets the Explorer search-box suggestions policy so Start only searches your PC and does not send what you type to Bing.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["search", "bing", "telemetry"],
    ps1: [
      reg(R`HKCU:\SOFTWARE\Policies\Microsoft\Windows\Explorer`, "DisableSearchBoxSuggestions", 1),
    ],
  },
  {
    id: "priv-disable-search-highlights",
    title: "Disable Search highlights & cloud search",
    description:
      "Turns off the daily doodles/highlights in the search box and the account-cloud search providers. Fewer network calls when you open search.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["search", "cloud"],
    ps1: [
      reg(SEARCH_SETTINGS, "IsDynamicSearchBoxEnabled", 0),
      reg(SEARCH_SETTINGS, "IsAADCloudSearchEnabled", 0),
      reg(SEARCH_SETTINGS, "IsMSACloudSearchEnabled", 0),
    ],
  },
  {
    id: "priv-disable-input-personalization",
    title: "Stop typing & inking data collection",
    description:
      "Disables implicit text and ink collection and contact harvesting used to personalize suggestions. Nothing about how you type is gathered locally for Microsoft services.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["keyboard", "input", "telemetry"],
    ps1: [
      reg(R`HKCU:\SOFTWARE\Microsoft\InputPersonalization`, "RestrictImplicitTextCollection", 1),
      reg(R`HKCU:\SOFTWARE\Microsoft\InputPersonalization`, "RestrictImplicitInkCollection", 1),
      reg(R`HKCU:\SOFTWARE\Microsoft\InputPersonalization\TrainedDataStore`, "HarvestContacts", 0),
      reg(R`HKCU:\SOFTWARE\Microsoft\Personalization\Settings`, "AcceptedPrivacyPolicy", 0),
    ],
  },
  {
    id: "priv-disable-typing-insights",
    title: "Disable typing insights",
    description:
      "Turns off Windows typing insights (usage statistics of typed words and corrections).",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["keyboard", "telemetry"],
    ps1: [reg(R`HKCU:\SOFTWARE\Microsoft\Input\Settings`, "InsightsEnabled", 0)],
  },
  {
    id: "priv-disable-nearby-sharing",
    title: "Disable Nearby sharing & cross-device experiences",
    description:
      "Stops Connected Devices Platform channels used for Nearby sharing and cross-device resume. Less discovery traffic on the local network.",
    category: "privacy",
    risk: "moderate",
    admin: false,
    reboot: false,
    tags: ["sharing", "network"],
    ps1: [
      reg(CDP, "CdpSessionUserAuthzPolicy", 0),
      reg(CDP, "NearShareChannelUserAuthzPolicy", 0),
      reg(CDP, "RomeSdkChannelUserAuthzPolicy", 0),
    ],
    note: "Nearby sharing and Phone Link handoff will stop working.",
  },
  {
    id: "priv-edge-telemetry-policy",
    title: "Edge: turn off usage reporting",
    description:
      "Applies Microsoft Edge policies that disable metrics reporting, personalization reporting and the user feedback button.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["edge", "telemetry", "policy"],
    ps1: [
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Edge`, "MetricsReportingEnabled", 0),
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Edge`, "PersonalizationReportingEnabled", 0),
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Edge`, "UserFeedbackAllowed", 0),
    ],
    note: 'Edge will show "managed by your organization" because policies are used.',
  },
  {
    id: "priv-dev-telemetry-env",
    title: "Developer tools: opt out of telemetry",
    description:
      "Sets machine-wide opt-out variables for the .NET CLI and PowerShell 7 so developer tooling stops sending usage data.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["developer", "telemetry"],
    ps1: [
      `[Environment]::SetEnvironmentVariable('DOTNET_CLI_TELEMETRY_OPTOUT','1','Machine')`,
      `[Environment]::SetEnvironmentVariable('POWERSHELL_TELEMETRY_OPTOUT','1','Machine')`,
    ],
    revert: [
      `[Environment]::SetEnvironmentVariable('DOTNET_CLI_TELEMETRY_OPTOUT',$null,'Machine')`,
      `[Environment]::SetEnvironmentVariable('POWERSHELL_TELEMETRY_OPTOUT',$null,'Machine')`,
    ],
    note: "Applies to newly started programs.",
  },
  {
    id: "priv-disable-consumer-features",
    title: "Disable Windows consumer features (policy)",
    description:
      "Stops Windows from silently installing suggested apps and promotional tiles such as game and streaming ads after updates or on a new profile.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["ads", "bloat", "policy"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\CloudContent' -Force | Out-Null`,
      reg(
        R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\CloudContent`,
        "DisableWindowsConsumerFeatures",
        1,
      ),
    ],
    note: "Applies to Pro, Enterprise and Education; Home may ignore this policy.",
  },
  {
    id: "priv-disable-ceip",
    title: "Opt out of the Customer Experience Program",
    description:
      "Turns off the Windows Customer Experience Improvement Program (SQM) so usage statistics are no longer collected and uploaded in the background.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["telemetry", "ceip"],
    ps1: [
      `New-Item -Path 'HKLM:\\SOFTWARE\\Microsoft\\SQMClient\\Windows' -Force | Out-Null`,
      reg(R`HKLM:\SOFTWARE\Microsoft\SQMClient\Windows`, "CEIPEnable", 0),
    ],
  },
  {
    id: "priv-disable-remote-desktop",
    title: "Block incoming Remote Desktop",
    description:
      "Denies incoming Remote Desktop connections. Closes a frequent brute-force target on home PCs that never use RDP.",
    category: "privacy",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["security", "rdp"],
    ps1: [reg(R`HKLM:\SYSTEM\CurrentControlSet\Control\Terminal Server`, "fDenyTSConnections", 1)],
    note: "Do not use if you connect to this PC remotely.",
  },

  // ------------------------------------------------------------------
  // NETWORK
  // ------------------------------------------------------------------
  {
    id: "net-disable-llmnr",
    title: "Disable LLMNR name resolution",
    description:
      "Turns off Link-Local Multicast Name Resolution. Removes a slow fallback lookup on mistyped names and a known spoofing vector on public networks.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["dns", "security"],
    ps1: [reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\DNSClient`, "EnableMulticast", 0)],
  },
  {
    id: "net-wininet-connections",
    title: "More parallel connections per server",
    description:
      "Raises the WinINet limit of simultaneous connections per server from 2 to 10 for apps that use it (legacy browsers, launchers, some updaters).",
    category: "network",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["downloads", "launcher"],
    ps1: [
      reg(
        R`HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Internet Settings`,
        "MaxConnectionsPerServer",
        10,
      ),
      reg(
        R`HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Internet Settings`,
        "MaxConnectionsPer1_0Server",
        10,
      ),
    ],
  },
  {
    id: "net-encrypted-dns",
    title: "Encrypted DNS (DoH) for Cloudflare & Google",
    description:
      "Registers DNS over HTTPS templates for Cloudflare and Google resolvers. When you use those servers, lookups are encrypted so your ISP cannot read them.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["dns", "privacy", "windows 11"],
    ps1: [
      `Add-DnsClientDohServerAddress -ServerAddress '1.1.1.1' -DohTemplate 'https://cloudflare-dns.com/dns-query' -AllowFallbackToUdp $true -AutoUpgrade $true -ErrorAction SilentlyContinue`,
      `Add-DnsClientDohServerAddress -ServerAddress '8.8.8.8' -DohTemplate 'https://dns.google/dns-query' -AllowFallbackToUdp $true -AutoUpgrade $true -ErrorAction SilentlyContinue`,
    ],
    revert: [
      `Remove-DnsClientDohServerAddress -ServerAddress '1.1.1.1' -ErrorAction SilentlyContinue`,
      `Remove-DnsClientDohServerAddress -ServerAddress '8.8.8.8' -ErrorAction SilentlyContinue`,
    ],
    note: "Needs Windows 11 or a recent Windows 10 build. Pair with Use in Network Lab.",
  },

  // ------------------------------------------------------------------
  // GAMING / INPUT
  // ------------------------------------------------------------------
  {
    id: "game-keyboard-fast-repeat",
    title: "Fastest keyboard repeat rate",
    description:
      "Sets the shortest repeat delay and the highest repeat speed. Movement keys and text editing respond to the first millisecond of a key hold.",
    category: "gaming",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["keyboard", "input latency"],
    ps1: [
      reg(R`HKCU:\Control Panel\Keyboard`, "KeyboardDelay", "'0'", "String"),
      reg(R`HKCU:\Control Panel\Keyboard`, "KeyboardSpeed", "'31'", "String"),
    ],
    note: "Sign out and in to apply to every app.",
  },

  {
    id: "perf-clean-taskbar",
    title: "Clean taskbar (no Task View & Chat buttons)",
    description:
      "Hides the Task View and Chat buttons from the taskbar. Fewer shell components to load and a cleaner bar; both are still reachable with Win+Tab.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["taskbar", "windows 11", "ui"],
    ps1: [reg(EXPLORER_ADV, "ShowTaskViewButton", 0), reg(EXPLORER_ADV, "TaskbarMn", 0)],
    note: "Restart Explorer or sign out to see the change.",
  },
  {
    id: "perf-disable-last-access",
    title: "Stop updating file last-access time",
    description:
      "NTFS no longer writes a timestamp every time a file is read. Fewer small disk writes while games stream assets and while you browse large folders.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["ntfs", "disk", "writes"],
    ps1: [`fsutil behavior set disablelastaccess 1 | Out-Null`],
    revert: [`fsutil behavior set disablelastaccess 2 | Out-Null`],
    note: "Revert returns to the Windows default (system managed). Backup tools that rely on last-access time are not affected.",
  },

  // ------------------------------------------------------------------
  // MAINTENANCE / QUALITY OF LIFE
  // ------------------------------------------------------------------
  {
    id: "maint-show-file-extensions",
    title: "Show file extensions & hidden files",
    description:
      "Always shows extensions such as .exe or .zip and hidden files. Makes disguised malware (invoice.pdf.exe) obvious.",
    category: "maintenance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["explorer", "security"],
    ps1: [reg(EXPLORER_ADV, "HideFileExt", 0), reg(EXPLORER_ADV, "Hidden", 1)],
  },
  {
    id: "maint-long-paths",
    title: "Enable long file paths (260+ characters)",
    description:
      "Removes the legacy MAX_PATH limit for apps that declare long-path support. Fixes failing builds, mod folders and deep game installs.",
    category: "maintenance",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["filesystem", "developer"],
    ps1: [reg(R`HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem`, "LongPathsEnabled", 1)],
  },
  {
    id: "maint-no-auto-reboot",
    title: "No forced restarts while you are signed in",
    description:
      "Prevents Windows Update from restarting automatically when someone is signed in. Updates still install; the restart waits for you.",
    category: "maintenance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["updates", "gaming"],
    ps1: [
      reg(
        R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate\AU`,
        "NoAutoRebootWithLoggedOnUsers",
        1,
      ),
    ],
    note: "Restart manually after updates to stay protected.",
  },
  {
    id: "maint-disable-reserved-storage",
    title: "Release Windows reserved storage (~7 GB)",
    description:
      "Disables the storage Windows reserves for updates and temporary files, giving the space back on small SSDs.",
    category: "maintenance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["disk space", "updates"],
    ps1: [`DISM.exe /Online /Set-ReservedStorageState /State:Disabled`],
    revert: [`DISM.exe /Online /Set-ReservedStorageState /State:Enabled`],
    note: "A large update may fail if the drive is almost full.",
  },
  {
    id: "startup-disable-hotspot-topology",
    title: "Disable Mobile Hotspot & link-topology services",
    description:
      "Disables the Windows Mobile Hotspot sharing service, the Link-Layer Topology Discovery responder and the Wallet service. Three services you almost never need.",
    category: "startup",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["services", "background"],
    ps1: [
      `Set-Service -Name icssvc,lltdsvc,WalletService -StartupType Disabled -ErrorAction SilentlyContinue`,
    ],
    note: "Mobile Hotspot sharing will stop working until reverted.",
  },
  {
    id: "perf-disable-shake-minimize",
    title: "Disable Aero Shake (shake to minimize)",
    description:
      "Stops Windows from minimizing every other window when you shake one by the title bar. Prevents accidental minimizes while dragging windows, and removes one more mouse-tracking hook.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["usability", "windows"],
    ps1: [reg(EXPLORER_ADV, "DisallowShaking", 1)],
  },
  {
    id: "perf-taskbar-no-sync-notifications",
    title: "Hide OneDrive & sync-provider ads in Explorer",
    description:
      "Turns off the promotional banners Explorer shows for OneDrive and Microsoft 365 inside folders. Fewer shell lookups and no nagging.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["explorer", "ads"],
    ps1: [reg(EXPLORER_ADV, "ShowSyncProviderNotifications", 0)],
  },
  {
    id: "priv-disable-online-speech",
    title: "Turn off online speech recognition",
    description:
      "Stops voice clips from being sent to Microsoft for cloud speech recognition. Offline dictation and voice typing locally keep working.",
    category: "privacy",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["privacy", "voice"],
    ps1: [
      `New-Item -Path '${R`HKCU:\SOFTWARE\Microsoft\Speech_OneCore\Settings\OnlineSpeechPrivacy`}' -Force | Out-Null`,
      reg(
        R`HKCU:\SOFTWARE\Microsoft\Speech_OneCore\Settings\OnlineSpeechPrivacy`,
        "HasAccepted",
        0,
      ),
    ],
    note: "Cloud-based voice typing (Win+H) and Cortana-style dictation will need the setting back on.",
  },
  {
    id: "maint-wu-no-driver-updates",
    title: "Stop Windows Update from replacing GPU drivers",
    description:
      "Excludes drivers from Windows quality updates so Windows no longer silently overwrites your NVIDIA/AMD driver with an older generic one. Security updates still install.",
    category: "maintenance",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["drivers", "updates", "gaming"],
    ps1: [
      reg(
        R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate`,
        "ExcludeWUDriversInQualityUpdate",
        1,
      ),
      reg(
        R`HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\DriverSearching`,
        "SearchOrderConfig",
        0,
      ),
    ],
    note: "You then update drivers yourself from the GPU vendor. Chipset and peripheral drivers will not arrive through Windows Update.",
  },
  {
    id: "maint-store-no-auto-updates",
    title: "Stop Microsoft Store auto-downloading app updates",
    description:
      "Disables automatic Store app updates so downloads never compete with an online game for bandwidth. You can still update manually from the Store.",
    category: "maintenance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["bandwidth", "store", "gaming"],
    ps1: [
      `New-Item -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\WindowsStore`}' -Force | Out-Null`,
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\WindowsStore`, "AutoDownload", 2),
    ],
    revert: [
      `Remove-ItemProperty -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\WindowsStore`}' -Name 'AutoDownload' -ErrorAction SilentlyContinue`,
    ],
    note: "Xbox and Store games will not update until you open the Store and update them.",
  },
  {
    id: "maint-disable-maps-updates",
    title: "Stop offline maps updating in the background",
    description:
      "Disables automatic download and update of offline maps, removing a periodic background download and scheduled task.",
    category: "maintenance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["bandwidth", "background"],
    ps1: [reg(R`HKLM:\SYSTEM\Maps`, "AutoUpdateEnabled", 0)],
  },

  // ------------------------------------------------------------------
  // GPU STABILITY / NETWORK HYGIENE / PRIVACY (v1.4)
  // ------------------------------------------------------------------
  {
    id: "game-gpu-tdr-delay",
    title: "Longer GPU timeout (fewer 'driver stopped responding' crashes)",
    description:
      "Raises the Windows GPU timeout (TDR) from 2 to 10 seconds. Heavy shader compilation or a loading screen no longer triggers a driver reset and a crash to desktop.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["gpu", "stability", "crashes"],
    ps1: [
      reg(R`HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers`, "TdrDelay", 10),
      reg(R`HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers`, "TdrDdiDelay", 25),
    ],
    revert: [
      `Remove-ItemProperty -Path '${R`HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers`}' -Name 'TdrDelay' -ErrorAction SilentlyContinue`,
      `Remove-ItemProperty -Path '${R`HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers`}' -Name 'TdrDdiDelay' -ErrorAction SilentlyContinue`,
    ],
    note: "Does not raise FPS. A genuinely hung GPU now takes longer to recover, so a real freeze lasts up to 10 s before Windows resets the driver.",
  },
  {
    id: "net-disable-smb1",
    title: "Turn off the SMB1 protocol",
    description:
      "Disables the obsolete SMB1 file-sharing protocol on the server side. It is the protocol exploited by WannaCry and has no use on a modern home PC.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["security", "smb", "hardening"],
    ps1: [
      `Set-SmbServerConfiguration -EnableSMB1Protocol $false -Force -ErrorAction SilentlyContinue`,
    ],
    revert: [
      `Set-SmbServerConfiguration -EnableSMB1Protocol $true -Force -ErrorAction SilentlyContinue`,
    ],
    note: "Very old NAS boxes, printers and scanners that only speak SMB1 will stop connecting.",
  },
  {
    id: "net-disable-ncsi-probe",
    title: "Stop the Windows internet connectivity probe",
    description:
      "Disables the active check Windows runs against Microsoft servers to decide whether you are online. Removes a periodic request and a metadata leak on every network change.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["privacy", "network", "telemetry"],
    ps1: [
      `New-Item -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\NetworkConnectivityStatusIndicator`}' -Force | Out-Null`,
      reg(
        R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\NetworkConnectivityStatusIndicator`,
        "NoActiveProbe",
        1,
      ),
    ],
    revert: [
      `Remove-ItemProperty -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\NetworkConnectivityStatusIndicator`}' -Name 'NoActiveProbe' -ErrorAction SilentlyContinue`,
    ],
    note: "Windows may show 'No internet' in the tray even when you are online, and captive portals (hotel Wi-Fi) may not open automatically.",
  },
  {
    id: "priv-disable-steps-recorder",
    title: "Turn off Steps Recorder and program telemetry",
    description:
      "Disables the Steps Recorder and the Program Compatibility Assistant's user-action recording, which keep a log of what you click and run.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["privacy", "telemetry"],
    ps1: [
      `New-Item -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat`}' -Force | Out-Null`,
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat`, "DisableUAR", 1),
    ],
    revert: [
      `Remove-ItemProperty -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat`}' -Name 'DisableUAR' -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "priv-disable-handwriting-sharing",
    title: "Stop sending handwriting and inking data",
    description:
      "Prevents handwriting samples and handwriting error reports from being shared with Microsoft. Pen and touch input keep working.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["privacy", "pen", "telemetry"],
    ps1: [
      `New-Item -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\TabletPC`}' -Force | Out-Null`,
      reg(
        R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\TabletPC`,
        "PreventHandwritingDataSharing",
        1,
      ),
      `New-Item -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\HandwritingErrorReports`}' -Force | Out-Null`,
      reg(
        R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\HandwritingErrorReports`,
        "PreventHandwritingErrorReports",
        1,
      ),
    ],
    revert: [
      `Remove-ItemProperty -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\TabletPC`}' -Name 'PreventHandwritingDataSharing' -ErrorAction SilentlyContinue`,
      `Remove-ItemProperty -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\HandwritingErrorReports`}' -Name 'PreventHandwritingErrorReports' -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "perf-keep-kernel-in-ram",
    title: "Keep the Windows kernel and drivers in RAM",
    description:
      "Stops Windows from paging kernel code and drivers out to disk. With enough memory this removes a source of micro-stutter when a driver is touched after a long idle period.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["memory", "stutter", "kernel"],
    ps1: [
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management`,
        "DisablePagingExecutive",
        1,
      ),
    ],
    revert: [
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management`,
        "DisablePagingExecutive",
        0,
      ),
    ],
    note: "Only worth it with 16 GB of RAM or more. On low-memory PCs it leaves less room for games and can make things slower.",
  },
  {
    id: "priv-disable-pca",
    title: "Turn off the Program Compatibility Assistant",
    description:
      "Disables the background service that watches launched programs and reports compatibility problems. Less activity logging and one fewer pop-up after an installer finishes.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["privacy", "telemetry", "background"],
    ps1: [
      `New-Item -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat`}' -Force | Out-Null`,
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat`, "DisablePCA", 1),
    ],
    revert: [
      `Remove-ItemProperty -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat`}' -Name 'DisablePCA' -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "priv-disable-build-preview",
    title: "Block Insider preview builds",
    description:
      "Prevents the PC from being offered or enrolled in Windows Insider preview builds, so an unstable build never lands on a machine you rely on.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["stability", "updates", "insider"],
    ps1: [
      `New-Item -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\PreviewBuilds`}' -Force | Out-Null`,
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\PreviewBuilds`, "AllowBuildPreview", 0),
    ],
    revert: [
      `Remove-ItemProperty -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\PreviewBuilds`}' -Name 'AllowBuildPreview' -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "priv-disable-sensors",
    title: "Turn off the Windows sensor platform",
    description:
      "Disables the sensor framework used for ambient light, orientation and similar data. Useful on a desktop with no such hardware.",
    category: "privacy",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["privacy", "sensors", "desktop"],
    ps1: [
      `New-Item -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\LocationAndSensors`}' -Force | Out-Null`,
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\LocationAndSensors`, "DisableSensors", 1),
    ],
    revert: [
      `Remove-ItemProperty -Path '${R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\LocationAndSensors`}' -Name 'DisableSensors' -ErrorAction SilentlyContinue`,
    ],
    note: "Do not use on a laptop or tablet: auto-brightness and screen rotation stop working.",
  },
];

export const MORE_PRESETS: Preset[] = [
  {
    id: "gamer-background-silence",
    label: "Gamer Background Silence",
    description:
      "Keeps Windows from downloading, restarting or swapping drivers while you play: no Store auto-updates, no forced restarts, no GPU driver replacement, no map updates.",
    tweakIds: [
      "maint-store-no-auto-updates",
      "maint-no-auto-reboot",
      "maint-wu-no-driver-updates",
      "maint-disable-maps-updates",
      "perf-disable-toast-notifications",
    ],
  },
  {
    id: "quiet-windows",
    label: "Quiet Windows",
    description:
      "Removes web search, tips, tracking of recent items and typing data collection. Cosmetic and privacy only; nothing risky.",
    tweakIds: [
      "priv-disable-bing-start-policy",
      "priv-disable-search-highlights",
      "priv-disable-input-personalization",
      "priv-disable-typing-insights",
      "perf-start-no-recommendations",
      "perf-disable-autoplay",
      "perf-explorer-this-pc",
    ],
  },
  {
    id: "dev-workstation",
    label: "Developer Workstation",
    description:
      "Long paths, visible extensions, no developer-tool telemetry, no surprise restarts and a quicker context menu.",
    tweakIds: [
      "maint-long-paths",
      "maint-show-file-extensions",
      "priv-dev-telemetry-env",
      "maint-no-auto-reboot",
      "perf-classic-context-menu",
      "perf-end-task-taskbar",
    ],
  },
  {
    id: "hardened-home",
    label: "Hardened Home PC",
    description:
      "Closes common attack surfaces: AutoPlay, LLMNR, incoming RDP and hidden file extensions. Does not touch gaming settings.",
    tweakIds: [
      "perf-disable-autoplay",
      "net-disable-llmnr",
      "priv-disable-remote-desktop",
      "maint-show-file-extensions",
      "net-encrypted-dns",
      "net-disable-smb1",
    ],
  },
  {
    id: "privacy-extras",
    label: "Privacy Extras",
    description:
      "Quiet leftovers that other privacy presets skip: Steps Recorder logging, handwriting data sharing and online speech recognition. No effect on gaming or performance.",
    tweakIds: [
      "priv-disable-steps-recorder",
      "priv-disable-handwriting-sharing",
      "priv-disable-online-speech",
      "priv-disable-typing-insights",
      "priv-disable-pca",
      "priv-disable-build-preview",
    ],
  },
];
