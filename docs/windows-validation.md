# Closed-beta release gate — all Windows checks pending

Record the exact app version, OS build, hardware, tweak selection, backup, before/after state and outcome for each run. Do not publish until the matrix and provider paths below pass.

## Hardware / OS matrix

| Dimension | Required coverage | Current result |
| --- | --- | --- |
| OS | Windows 10, Windows 11 | Pending: Windows hosts needed |
| Edition | Home, Pro for each OS | Pending |
| Device | Laptop, desktop | Pending |
| Graphics | NVIDIA, AMD, Intel | Pending |
| Privilege | Standard user, administrator, UAC accept/cancel | Pending |
| Install | Clean PC with no Node/npm, full portable folder, signed installer | Pending |

## Startup regressions

- Run `SoftBit-Optimizer-1.2.0-Setup.exe` as a standard user on Windows 10/11 x64 without Node/Bun. Verify Polish screens, installation in `%LOCALAPPDATA%\Programs\SoftBit Optimizer`, desktop/Start Menu shortcuts and the Installed Apps entry.
- Verify running-app detection during install/uninstall, optional launch after setup, reinstall over the existing version, and successful removal through Installed Apps.
- Before uninstalling, undo a disposable tweak through Safety Center. Verify removing the app does not delete AppData settings, profile snapshots or ProgramData backups and does not claim to restore Windows tweaks.
- The custom unsigned beta installer intentionally has no update feed. Test signed self-updates separately with a publisher-signed, updater-compatible release; do not enable updates merely because an installer now exists.

- Launch clean packaged app, close, relaunch, run a second instance, minimize/restore, reboot and relaunch.
- Hold port 47631 with a different process: app must show a diagnostic, not load that process.
- Remove a bundle file: app must show an error and write a log, not remain invisible.
- Verify browser assets, navigation, logo and styles offline. Keep the whole app folder.
- Simulate renderer crash and startup exception; verify visible message and local log rotation.
- Check SmartScreen/Defender reports. Do not disable antivirus to make the test pass.

## Tweak correctness / restoration

- Scan before running, apply one supported registry tweak, scan, manually revert in Registry Editor, rescan; UI must read **Not configured**.
- Test missing keys, missing services and access denied. Partial/dynamic probes must not show verified success.
- UAC accepted, rejected, script exception, native-command failure and timeout must produce distinct truthful results. Verify another job cannot run concurrently.
- Snapshot original values, apply twice, undo, read back originals; failed restore must retain snapshots.
- Verify a restore-point failure is visible; never assume it succeeded.
- Quarantine sample temp files, restore, confirm bytes, permissions and conflict behavior. Never use personal production files for testing.
- Appx: remove a disposable package, confirm inventory, reinstall through Store. Verify app data and provisioning limitations are disclosed.

## Game / anti-cheat tests

- Valorant / Vanguard, CS2 / FACEIT and an EAC game: launch and play before/after each relevant tweak.
- IFEO is excluded from every preset. Test it only on disposable systems with full recovery; do not bypass anti-cheat protections.
- Extreme FPS disables protections; do not label it compatible without explicit results.
- Per-game profile: start game, verify original snapshot, switch games, exit game, verify exact restoration, quit optimizer during game, crash/relaunch recovery, change/delete an active assignment.
- Do not run automatic game profiles and legacy Autopilot simultaneously.

## PresentMon / updates

- Official signed PresentMon capture of one game, 10–120 seconds; import supported CSV versions. Validate average FPS, slowest 1% mean and P99 against recorded frames.
- Repeat the same scene, resolution and settings before/after; document variability. No FPS guarantees.
- Signed NSIS installer, expected publisher and HTTPS feed; test available/current/error states, download, interruption, restart/install, bad signature, downgrade and unavailable feed.
- Publisher certificate, update host/feed and legal review remain external prerequisites.

## Verified in the sandbox

Only source-level native-module checks, automated rule tests and browser flows can be verified here. This environment is not a Windows host and cannot certify real registry/service behavior, UAC, GPU drivers, Store reinstalls, anti-cheat or executable launch.
