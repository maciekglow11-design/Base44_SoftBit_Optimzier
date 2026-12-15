import type { Tweak } from "./tweaks";

// =====================================================================
// Extra tweaks — FPS / frametime / input latency / network / system.
// Every tweak here is either auto-undoable (registry & service snapshot
// taken before the change) or ships an explicit `revert`.
// Written with String.raw so PowerShell backslashes stay readable.
// =====================================================================

const R = String.raw;
const reg = (path: string, name: string, value: string | number, type = "DWord") =>
  `Set-ItemProperty -Path '${path}' -Name '${name}' -Value ${value} -Type ${type}`;

const MM = R`HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile`;
const IFEO = R`HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options`;

/** Popular competitive / AAA game executables — used for per-game priority. */
export const GAME_EXES = [
  "cs2.exe",
  "VALORANT-Win64-Shipping.exe",
  "FortniteClient-Win64-Shipping.exe",
  "r5apex.exe",
  "r5apex_dx12.exe",
  "RustClient.exe",
  "GTA5.exe",
  "RDR2.exe",
  "Overwatch.exe",
  "dota2.exe",
  "League of Legends.exe",
  "TslGame.exe",
  "RainbowSix.exe",
  "RainbowSix_Vulkan.exe",
  "cod.exe",
  "BF2042.exe",
  "Cyberpunk2077.exe",
  "eldenring.exe",
  "EscapeFromTarkov.exe",
  "destiny2.exe",
  "RocketLeague.exe",
  "Minecraft.Windows.exe",
  "Wow.exe",
  "Warframe.x64.exe",
  "bg3.exe",
  "bg3_dx11.exe",
  "Helldivers2.exe",
  "Marvel-Win64-Shipping.exe",
  "Palworld-Win64-Shipping.exe",
  "PathOfExileSteam.exe",
  "ForzaHorizon5.exe",
  "Hogwarts Legacy.exe",
];

const exeArray = GAME_EXES.map((e) => `'${e}'`).join(",");

export const EXTRA_TWEAKS: Tweak[] = [
  // ------------------------------------------------------------------
  // GAMING — FPS & frametimes
  // ------------------------------------------------------------------
  {
    id: "game-cpu-priority-ifeo",
    title: "High CPU & I/O priority for popular games",
    description:
      "Registers 'High' CPU priority and 'High' I/O priority for 30+ popular game executables (CS2, Valorant, Fortnite, Apex, GTA V, Warzone, Cyberpunk, Tarkov…). The game gets scheduled before background work every single launch — no third-party process manager needed.",
    category: "gaming",
    risk: "advanced",
    admin: true,
    reboot: false,
    tags: ["fps", "1% lows", "priority"],
    ps1: [
      `$games = @(${exeArray})`,
      R`foreach ($g in $games) {`,
      R`  $k = "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\$g\PerfOptions"`,
      R`  New-Item -Path $k -Force | Out-Null`,
      R`  Set-ItemProperty -Path $k -Name 'CpuPriorityClass' -Value 3 -Type DWord`,
      R`  Set-ItemProperty -Path $k -Name 'IoPriority' -Value 3 -Type DWord`,
      R`}`,
    ],
    revert: [
      `$games = @(${exeArray})`,
      R`foreach ($g in $games) { Remove-Item -Path "${IFEO}\$g\PerfOptions" -Recurse -Force -ErrorAction SilentlyContinue }`,
    ],
    note: "Experimental IFEO change: may trigger antivirus or Vanguard/FACEIT/EAC. Valorant and CS2 compatibility is unverified. Not included in any preset.",
  },
  {
    id: "game-win32-priority-separation",
    title: "Foreground boost: short, fixed quantums",
    description:
      "Sets Win32PrioritySeparation to 0x26 so the active (foreground) window gets bigger, fixed CPU time slices. Popular competitive-gaming scheduler setting for snappier input and steadier frametimes.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["scheduler", "latency", "1% lows"],
    ps1: [
      reg(R`HKLM:\SYSTEM\CurrentControlSet\Control\PriorityControl`, "Win32PrioritySeparation", 38),
    ],
    note: "Takes effect immediately. Windows default is 2 — undo restores it.",
  },
  {
    id: "game-timer-resolution",
    title: "Honor timer-resolution requests (Windows 11)",
    description:
      "Windows 11 stopped honoring high-resolution timer requests from games when a window is minimized/occluded. This kernel flag restores the classic behavior so games keep a 0.5 ms timer — smoother frame pacing and lower input lag.",
    category: "gaming",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["timer", "latency", "frame pacing"],
    ps1: [
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\kernel`,
        "GlobalTimerResolutionRequests",
        1,
      ),
    ],
    note: "Only does something on Windows 11 / Server 2022+. Harmless on Windows 10.",
  },
  {
    id: "game-disable-hpet",
    title: "Disable HPET timer (use TSC)",
    description:
      "Removes the forced platform clock and disables the High Precision Event Timer device. On many systems this lowers DPC latency and removes micro-stutter in CPU-bound games.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["hpet", "dpc latency", "fps"],
    ps1: [
      `bcdedit /deletevalue useplatformclock 2>$null`,
      `Get-PnpDevice -FriendlyName 'High precision event timer' -ErrorAction SilentlyContinue | Disable-PnpDevice -Confirm:$false -ErrorAction SilentlyContinue`,
    ],
    revert: [
      `Get-PnpDevice -FriendlyName 'High precision event timer' -ErrorAction SilentlyContinue | Enable-PnpDevice -Confirm:$false -ErrorAction SilentlyContinue`,
    ],
    note: "Results vary by CPU/chipset — benchmark before/after. Fully reversible.",
  },
  {
    id: "game-disable-mpo",
    title: "Disable Multiplane Overlay (MPO)",
    description:
      "Turns off MPO in the Desktop Window Manager. Fixes stutter, flicker and frame drops in borderless/windowed games on NVIDIA and AMD with multi-monitor or high refresh rate.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["stutter", "dwm", "multi-monitor"],
    ps1: [reg(R`HKLM:\SOFTWARE\Microsoft\Windows\Dwm`, "OverlayTestMode", 5)],
  },
  {
    id: "game-windowed-optimizations",
    title: "Optimizations for windowed games + VRR",
    description:
      "Enables DirectX flip-model upgrade for windowed/borderless DX10/11 games (lower latency, can enable G-SYNC/FreeSync in windowed mode) and Variable Refresh Rate optimization.",
    category: "gaming",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["latency", "borderless", "vrr"],
    ps1: [
      reg(
        R`HKCU:\Software\Microsoft\DirectX\UserGpuPreferences`,
        "DirectXUserGlobalSettings",
        "'SwapEffectUpgradeEnable=1;VRROptimizeEnable=1;'",
        "String",
      ),
    ],
  },
  {
    id: "game-core-parking-off",
    title: "Disable CPU core parking",
    description:
      "Unhides and sets the minimum unparked cores to 100% — all cores stay awake, so games never wait for cores to wake up. Fixes thread-wake stutter in CPU-heavy games.",
    category: "gaming",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["cpu", "stutter", "desktop"],
    ps1: [
      `powercfg -attributes SUB_PROCESSOR 0cc5b647-c1df-4637-891a-dec35c318583 -ATTRIB_HIDE`,
      `powercfg -setacvalueindex SCHEME_CURRENT SUB_PROCESSOR CPMINCORES 100`,
      `powercfg -setacvalueindex SCHEME_CURRENT SUB_PROCESSOR CPMAXCORES 100`,
      `powercfg -setactive SCHEME_CURRENT`,
    ],
    revert: [
      `powercfg -setacvalueindex SCHEME_CURRENT SUB_PROCESSOR CPMINCORES 0`,
      `powercfg -setactive SCHEME_CURRENT`,
    ],
    note: "Slightly higher idle power on AC. Laptops on battery are unaffected.",
  },
  {
    id: "game-cpu-idle-disable",
    title: "Disable CPU idle states (C-states) on AC",
    description:
      "Keeps cores in the active state so they never need to wake from deep sleep — minimum possible latency. Maximum responsiveness for esports.",
    category: "gaming",
    risk: "advanced",
    admin: true,
    reboot: false,
    tags: ["cpu", "latency", "esports"],
    ps1: [
      `powercfg -setacvalueindex SCHEME_CURRENT SUB_PROCESSOR IDLEDISABLE 1`,
      `powercfg -setactive SCHEME_CURRENT`,
    ],
    revert: [
      `powercfg -setacvalueindex SCHEME_CURRENT SUB_PROCESSOR IDLEDISABLE 0`,
      `powercfg -setactive SCHEME_CURRENT`,
    ],
    note: "CPU runs hotter and draws more power at idle. Desktops with good cooling only — never on laptops.",
  },
  {
    id: "game-power-plan-custom",
    title: "Create 'SoftBit Gaming' power plan",
    description:
      "Builds a dedicated plan from Ultimate Performance: CPU 100% min/max, aggressive boost, max performance bias (EPP 0), no PCIe/USB power saving, disks never sleep, active cooling. One plan that applies every power-side gaming tweak.",
    category: "gaming",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["power", "cpu", "fps"],
    ps1: [
      `$out = powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61`,
      `if ($out -match '([0-9a-fA-F-]{36})') {`,
      `  $g = $Matches[1]`,
      `  powercfg -changename $g 'SoftBit Gaming' 'Max performance — created by SoftBit Optimizer'`,
      `  powercfg -setacvalueindex $g SUB_PROCESSOR PROCTHROTTLEMIN 100`,
      `  powercfg -setacvalueindex $g SUB_PROCESSOR PROCTHROTTLEMAX 100`,
      `  powercfg -setacvalueindex $g SUB_PROCESSOR PERFBOOSTMODE 2`,
      `  powercfg -setacvalueindex $g SUB_PROCESSOR PERFEPP 0`,
      `  powercfg -setacvalueindex $g SUB_PROCESSOR SYSCOOLPOL 1`,
      `  powercfg -setacvalueindex $g SUB_PROCESSOR CPMINCORES 100`,
      `  powercfg -setacvalueindex $g SUB_PCIEXPRESS ASPM 0`,
      `  powercfg -setacvalueindex $g 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0`,
      `  powercfg -setacvalueindex $g SUB_DISK DISKIDLE 0`,
      `  powercfg -setactive $g`,
      `}`,
    ],
    revert: [
      `powercfg -setactive SCHEME_BALANCED`,
      `powercfg -list | ForEach-Object { if ($_ -match 'SoftBit Gaming' -and $_ -match '([0-9a-fA-F-]{36})') { powercfg -delete $Matches[1] } }`,
    ],
    note: "Desktop / AC recommended. Revert switches back to Balanced and deletes the plan.",
  },
  {
    id: "game-memory-compression-off",
    title: "Disable memory compression & page combining",
    description:
      "Stops Windows from compressing RAM in the background — saves CPU cycles and removes compression stutter. Best with 16 GB RAM or more.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["ram", "cpu", "16gb+"],
    ps1: [`Disable-MMAgent -MemoryCompression -PageCombining -ErrorAction SilentlyContinue`],
    revert: [`Enable-MMAgent -MemoryCompression -PageCombining -ErrorAction SilentlyContinue`],
    note: "Not recommended with 8 GB RAM or less.",
  },
  {
    id: "game-disable-fth",
    title: "Disable Fault Tolerant Heap",
    description:
      "After a game crashes, Windows silently enables a slower 'fault tolerant' heap for that program. Turning FTH off prevents permanent slowdowns after crashes.",
    category: "gaming",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["crash", "performance"],
    ps1: [reg(R`HKLM:\SOFTWARE\Microsoft\FTH`, "Enabled", 0)],
  },
  {
    id: "game-defender-low-impact",
    title: "Make Defender scans low-impact",
    description:
      "Keeps Defender ON but limits scan CPU to 10%, runs scans at low priority and only when idle, and disables catch-up scans — no more FPS drops from a background scan mid-game.",
    category: "gaming",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["defender", "stutter", "cpu"],
    ps1: [
      `Set-MpPreference -ScanAvgCPULoadFactor 10 -EnableLowCpuPriority $true -ScanOnlyIfIdleEnabled $true -DisableCatchupFullScan $true -DisableCatchupQuickScan $true -ErrorAction SilentlyContinue`,
    ],
    revert: [
      `Set-MpPreference -ScanAvgCPULoadFactor 50 -EnableLowCpuPriority $false -DisableCatchupFullScan $false -DisableCatchupQuickScan $false -ErrorAction SilentlyContinue`,
    ],
    note: "Protection stays fully enabled — only scan scheduling changes.",
  },
  {
    id: "game-sticky-keys-off",
    title: "Kill Sticky/Filter/Toggle Keys popups",
    description:
      "Disables the Shift ×5 / hold-Shift / Num Lock accessibility popups that minimize your game mid-fight.",
    category: "gaming",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["input", "quality of life"],
    ps1: [
      reg(R`HKCU:\Control Panel\Accessibility\StickyKeys`, "Flags", "'506'", "String"),
      reg(R`HKCU:\Control Panel\Accessibility\Keyboard Response`, "Flags", "'122'", "String"),
      reg(R`HKCU:\Control Panel\Accessibility\ToggleKeys`, "Flags", "'58'", "String"),
    ],
  },
  {
    id: "game-input-queue",
    title: "Smaller mouse & keyboard input buffers",
    description:
      "Lowers MouseDataQueueSize / KeyboardDataQueueSize from 100 to 20 so input events are handed to the game faster instead of sitting in a long queue.",
    category: "gaming",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["input", "latency", "mouse"],
    ps1: [
      reg(R`HKLM:\SYSTEM\CurrentControlSet\Services\mouclass\Parameters`, "MouseDataQueueSize", 20),
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Services\kbdclass\Parameters`,
        "KeyboardDataQueueSize",
        20,
      ),
    ],
    note: "Tiny but measurable input-latency gain. Reboot required.",
  },
  {
    id: "game-msi-mode",
    title: "Enable MSI interrupts for GPU & network card",
    description:
      "Switches your graphics card and network adapter to Message Signaled Interrupts — lower interrupt latency and less DPC overhead on drivers that default to legacy line-based interrupts.",
    category: "gaming",
    risk: "advanced",
    admin: true,
    reboot: true,
    tags: ["dpc latency", "gpu", "nic"],
    ps1: [
      R`foreach ($c in 'Display','Net') {`,
      R`  Get-PnpDevice -Class $c -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -like 'PCI\*' } | ForEach-Object {`,
      R`    $k = "HKLM:\SYSTEM\CurrentControlSet\Enum\$($_.InstanceId)\Device Parameters\Interrupt Management\MessageSignaledInterruptProperties"`,
      R`    New-Item -Path $k -Force | Out-Null`,
      R`    Set-ItemProperty -Path $k -Name 'MSISupported' -Value 1 -Type DWord`,
      R`  }`,
      R`}`,
    ],
    revert: [
      R`foreach ($c in 'Display','Net') {`,
      R`  Get-PnpDevice -Class $c -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -like 'PCI\*' } | ForEach-Object {`,
      R`    $k = "HKLM:\SYSTEM\CurrentControlSet\Enum\$($_.InstanceId)\Device Parameters\Interrupt Management\MessageSignaledInterruptProperties"`,
      R`    Set-ItemProperty -Path $k -Name 'MSISupported' -Value 0 -Type DWord -ErrorAction SilentlyContinue`,
      R`  }`,
      R`}`,
    ],
    note: "Modern NVIDIA/AMD drivers already use MSI — gain is mostly on NICs. Create a restore point first.",
  },
  {
    id: "game-mitigations-off",
    title: "Disable CPU speculative-execution mitigations",
    description:
      "Turns off Spectre/Meltdown OS mitigations. Can return 3–10% CPU performance (more on Intel 6th–9th gen) in CPU-bound games.",
    category: "gaming",
    risk: "advanced",
    admin: true,
    reboot: true,
    tags: ["cpu", "security", "fps"],
    ps1: [
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management`,
        "FeatureSettingsOverride",
        3,
      ),
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management`,
        "FeatureSettingsOverrideMask",
        3,
      ),
    ],
    note: "Lowers protection against CPU side-channel attacks. Use on a dedicated gaming PC only.",
  },

  // ------------------------------------------------------------------
  // NETWORK — ping & jitter
  // ------------------------------------------------------------------
  {
    id: "net-disable-nagle",
    title: "Disable Nagle's algorithm (TCP no-delay)",
    description:
      "Sets TcpAckFrequency=1, TCPNoDelay=1 and TcpDelAckTicks=0 on every active interface. Small game packets are sent immediately instead of being batched — lower ping in TCP-based games.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["ping", "tcp", "latency"],
    ps1: [
      R`Get-ChildItem 'HKLM:\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces' | ForEach-Object {`,
      R`  $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue`,
      R`  if ($p.DhcpIPAddress -or $p.IPAddress) {`,
      R`    Set-ItemProperty -Path $_.PSPath -Name 'TcpAckFrequency' -Value 1 -Type DWord`,
      R`    Set-ItemProperty -Path $_.PSPath -Name 'TCPNoDelay' -Value 1 -Type DWord`,
      R`    Set-ItemProperty -Path $_.PSPath -Name 'TcpDelAckTicks' -Value 0 -Type DWord`,
      R`  }`,
      R`}`,
    ],
    revert: [
      R`Get-ChildItem 'HKLM:\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces' | ForEach-Object {`,
      R`  foreach ($n in 'TcpAckFrequency','TCPNoDelay','TcpDelAckTicks') { Remove-ItemProperty -Path $_.PSPath -Name $n -ErrorAction SilentlyContinue }`,
      R`}`,
    ],
  },
  {
    id: "net-adapter-latency",
    title: "Low-latency network adapter settings",
    description:
      "Disables Interrupt Moderation, Energy-Efficient/Green Ethernet, Flow Control and Large Send Offload on physical adapters — removes batching and sleep states that add jitter.",
    category: "network",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["ping", "jitter", "ethernet"],
    ps1: [
      R`foreach ($a in Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object Status -eq 'Up') {`,
      R`  foreach ($n in 'Interrupt Moderation','Energy-Efficient Ethernet','Energy Efficient Ethernet','Green Ethernet','Advanced EEE','Flow Control','Large Send Offload V2 (IPv4)','Large Send Offload V2 (IPv6)','Power Saving Mode','Ultra Low Power Mode') {`,
      R`    Set-NetAdapterAdvancedProperty -Name $a.Name -DisplayName $n -DisplayValue 'Disabled' -ErrorAction SilentlyContinue`,
      R`  }`,
      R`  Disable-NetAdapterLso -Name $a.Name -ErrorAction SilentlyContinue`,
      R`}`,
    ],
    revert: [
      R`foreach ($a in Get-NetAdapter -Physical -ErrorAction SilentlyContinue) { Reset-NetAdapterAdvancedProperty -Name $a.Name -DisplayName '*' -ErrorAction SilentlyContinue; Enable-NetAdapterLso -Name $a.Name -ErrorAction SilentlyContinue }`,
    ],
    note: "Connection may drop for a second. Undo resets adapter advanced options to driver defaults.",
  },
  {
    id: "net-tcp-ports",
    title: "More ephemeral ports, faster port reuse",
    description:
      "Raises MaxUserPort to 65534 and cuts TcpTimedWaitDelay to 30 s. Fixes 'cannot connect' errors with many simultaneous connections (launchers, torrents, game servers).",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["tcp", "connections"],
    ps1: [
      reg(R`HKLM:\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters`, "MaxUserPort", 65534),
      reg(R`HKLM:\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters`, "TcpTimedWaitDelay", 30),
    ],
  },
  {
    id: "net-dns-cache-tune",
    title: "Bigger, longer DNS cache",
    description:
      "Enlarges the Windows DNS client cache so repeated lookups (game servers, CDNs, launchers) resolve instantly instead of hitting your DNS server.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["dns", "ping"],
    ps1: [
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Services\Dnscache\Parameters`,
        "CacheHashTableBucketSize",
        1,
      ),
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Services\Dnscache\Parameters`,
        "CacheHashTableSize",
        384,
      ),
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Services\Dnscache\Parameters`,
        "MaxCacheEntryTtlLimit",
        64000,
      ),
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Services\Dnscache\Parameters`,
        "MaxSOACacheEntryTtlLimit",
        301,
      ),
    ],
  },
  {
    id: "net-disable-tunnels",
    title: "Disable Teredo / 6to4 / ISATAP tunnels",
    description:
      "Turns off IPv6 transition tunnels that add overhead and sometimes cause random latency spikes and NAT confusion in online games.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["ping", "ipv6", "nat"],
    ps1: [
      `netsh interface teredo set state disabled`,
      `netsh interface 6to4 set state disabled`,
      `netsh interface isatap set state disabled`,
    ],
    revert: [
      `netsh interface teredo set state default`,
      `netsh interface 6to4 set state default`,
      `netsh interface isatap set state default`,
    ],
    note: "Xbox network / some party-chat features use Teredo. Undo restores defaults.",
  },
  {
    id: "net-msmq-nodelay",
    title: "Global TCP no-delay (MSMQ)",
    description:
      "Sets the global TCPNoDelay flag read by many network stacks — complements the Nagle tweak for apps that ignore per-interface settings.",
    category: "network",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["tcp", "latency"],
    ps1: [reg(R`HKLM:\SOFTWARE\Microsoft\MSMQ\Parameters`, "TCPNoDelay", 1)],
  },

  // ------------------------------------------------------------------
  // PERFORMANCE — responsiveness & background load
  // ------------------------------------------------------------------
  {
    id: "perf-ui-responsiveness",
    title: "Faster app hang / shutdown timeouts",
    description:
      "Cuts the time Windows waits for hung apps and services (WaitToKill 2 s, HungAppTimeout 2 s) and auto-ends stuck tasks — faster shutdowns and quicker recovery from frozen programs.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["shutdown", "responsiveness"],
    ps1: [
      reg(R`HKCU:\Control Panel\Desktop`, "AutoEndTasks", "'1'", "String"),
      reg(R`HKCU:\Control Panel\Desktop`, "HungAppTimeout", "'2000'", "String"),
      reg(R`HKCU:\Control Panel\Desktop`, "WaitToKillAppTimeout", "'2000'", "String"),
      reg(R`HKCU:\Control Panel\Desktop`, "LowLevelHooksTimeout", "'2000'", "String"),
      reg(
        R`HKLM:\SYSTEM\CurrentControlSet\Control`,
        "WaitToKillServiceTimeout",
        "'2000'",
        "String",
      ),
    ],
  },
  {
    id: "perf-svchost-split",
    title: "Merge svchost service hosts",
    description:
      "Sets SvcHostSplitThresholdInKB to your RAM size so Windows stops splitting services into dozens of separate svchost.exe processes — fewer processes, less overhead.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: true,
    tags: ["ram", "processes"],
    ps1: [
      `$kb = [int][math]::Min(2147483647, (Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1KB)`,
      reg(R`HKLM:\SYSTEM\CurrentControlSet\Control`, "SvcHostSplitThresholdInKB", "$kb"),
    ],
    note: "Recommended with 8 GB RAM or more. A crashing service can take its neighbours with it.",
  },
  {
    id: "perf-disable-auto-maintenance",
    title: "Disable automatic maintenance",
    description:
      "Stops the nightly 'Automatic Maintenance' job (defrag, updates, diagnostics) from waking your PC or starting in the middle of a session and hammering the disk/CPU.",
    category: "performance",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["background", "disk", "cpu"],
    ps1: [
      reg(
        R`HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Schedule\Maintenance`,
        "MaintenanceDisabled",
        1,
      ),
    ],
    note: "Run Cleanup → 'Optimize drives' manually from time to time.",
  },
  {
    id: "perf-disable-news-interests",
    title: "Disable News & Interests / Widgets feed",
    description:
      "Policy-level removal of the news feed that keeps Edge WebView processes alive in the background.",
    category: "performance",
    risk: "safe",
    admin: true,
    reboot: true,
    tags: ["background", "ram"],
    ps1: [
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Dsh`, "AllowNewsAndInterests", 0),
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\Windows Feeds`, "EnableFeeds", 0),
    ],
  },
  {
    id: "perf-stop-content-delivery",
    title: "Stop silent app installs & suggestions",
    description:
      "Disables Content Delivery Manager: no more 'suggested apps', pre-installed promo apps coming back after updates, or Start menu ads running in the background.",
    category: "performance",
    risk: "safe",
    admin: false,
    reboot: false,
    tags: ["debloat", "ads"],
    ps1: [
      ...[
        "SystemPaneSuggestionsEnabled",
        "SoftLandingEnabled",
        "OemPreInstalledAppsEnabled",
        "PreInstalledAppsEnabled",
        "PreInstalledAppsEverEnabled",
        "SilentInstalledAppsEnabled",
        "ContentDeliveryAllowed",
        "SubscribedContent-338388Enabled",
        "SubscribedContent-338389Enabled",
        "SubscribedContent-353694Enabled",
        "SubscribedContent-353696Enabled",
      ].map((n) =>
        reg(R`HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\ContentDeliveryManager`, n, 0),
      ),
    ],
  },
  {
    id: "startup-disable-misc-services",
    title: "Disable rarely-used background services",
    description:
      "Disables Geolocation, Distributed Link Tracking, Parental Controls monitor, Phone Link and NFC payment services — all unused on most gaming PCs.",
    category: "startup",
    risk: "moderate",
    admin: true,
    reboot: false,
    tags: ["services", "ram", "cpu"],
    ps1: [
      `Stop-Service -Name lfsvc,TrkWks,WpcMonSvc,PhoneSvc,SEMgrSvc -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name lfsvc -StartupType Disabled -ErrorAction SilentlyContinue`,
      `Set-Service -Name TrkWks -StartupType Disabled -ErrorAction SilentlyContinue`,
      `Set-Service -Name WpcMonSvc -StartupType Disabled -ErrorAction SilentlyContinue`,
      `Set-Service -Name PhoneSvc -StartupType Disabled -ErrorAction SilentlyContinue`,
      `Set-Service -Name SEMgrSvc -StartupType Disabled -ErrorAction SilentlyContinue`,
    ],
  },
  {
    id: "startup-disable-gpu-telemetry",
    title: "Disable NVIDIA / AMD telemetry & updaters",
    description:
      "Stops NVIDIA Telemetry Container and its scheduled tasks plus AMD crash/bug-report helpers — fewer background wakeups, less CPU stolen from your game.",
    category: "startup",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["nvidia", "amd", "telemetry"],
    ps1: [
      `Stop-Service -Name NvTelemetryContainer -Force -ErrorAction SilentlyContinue`,
      `Set-Service -Name NvTelemetryContainer -StartupType Disabled -ErrorAction SilentlyContinue`,
      `Get-ScheduledTask -TaskName 'NvTmRep*','NvTmMon*','NvDriverUpdateCheckDaily*','NvNodeLauncher*' -ErrorAction SilentlyContinue | Disable-ScheduledTask -ErrorAction SilentlyContinue | Out-Null`,
      `Get-ScheduledTask -TaskName 'AMDLinkUpdate*','StartCN','StartDVR' -ErrorAction SilentlyContinue | Disable-ScheduledTask -ErrorAction SilentlyContinue | Out-Null`,
    ],
    revert: [
      `Set-Service -Name NvTelemetryContainer -StartupType Manual -ErrorAction SilentlyContinue`,
      `Get-ScheduledTask -TaskName 'NvTmRep*','NvTmMon*','NvDriverUpdateCheckDaily*' -ErrorAction SilentlyContinue | Enable-ScheduledTask -ErrorAction SilentlyContinue | Out-Null`,
    ],
  },
  {
    id: "priv-telemetry-policy",
    title: "Telemetry policy: minimum + no feedback prompts",
    description:
      "Sets the AllowTelemetry policy to 0 (Security) and blocks feedback notifications, Inventory Collector and Application Impact Telemetry — fewer background uploads and disk writes.",
    category: "privacy",
    risk: "safe",
    admin: true,
    reboot: false,
    tags: ["telemetry", "privacy"],
    ps1: [
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\DataCollection`, "AllowTelemetry", 0),
      reg(
        R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\DataCollection`,
        "DoNotShowFeedbackNotifications",
        1,
      ),
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat`, "DisableInventory", 1),
      reg(R`HKLM:\SOFTWARE\Policies\Microsoft\Windows\AppCompat`, "AITEnable", 0),
    ],
    note: "Windows Home treats 0 as 'Required' — still the lowest level available.",
  },
];
