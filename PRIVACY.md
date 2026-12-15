# SoftBit Optimizer — Privacy

Draft for review before public release. Have it checked against the laws of your jurisdiction.

## What stays on your PC

- Hardware, Windows settings, installed apps, running services and tweak state are read locally to show what can be optimized.
- Your tweak journal, restore points, game profiles, benchmark results and settings are stored locally (AppData / ProgramData). They are never uploaded.
- The app UI is served from a loopback address (`127.0.0.1`) inside the app. It is not reachable from other devices.

## What the app contacts

Only when you start the action yourself:

| Feature | Destination | Data sent |
| --- | --- | --- |
| Network Lab: region and router tests | Public cloud endpoints (AWS regional endpoints) and your gateway | TCP connection attempts, no personal data |
| Network Lab: DNS comparison | The DNS resolvers you pick from the list (Cloudflare, Google, Quad9, OpenDNS, AdGuard) | A DNS lookup for a public hostname |
| Network Lab: "Test a specific server" | The host you type | TCP connection attempts |
| App installs and Store actions | winget / Microsoft Store | What those tools normally send |
| Updates | Only after a signed HTTPS update feed is configured | Current version number |

## What the app does not do

- No telemetry, analytics, advertising identifiers or account system.
- No upload of logs, journals or scan results. Reports are copied or exported only when you choose to.
- No changes to Windows Defender, SmartScreen, Windows Update or UAC prompts.

## Your control

Every change the app makes is listed in the journal and can be reverted. Uninstalling removes the program; your backups and settings are intentionally kept so tweaks can still be restored, and can be deleted manually from AppData and ProgramData.
