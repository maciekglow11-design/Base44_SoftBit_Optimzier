# SoftBit Optimizer — 1.2.0 closed beta

Windows desktop performance toolkit with a browser preview. This is not a public-release certification and not a guarantee of FPS gains.

## What changed

- Preserved all original views, tweak library, Network Lab, processes, services, Frame Gen and optional local Ollama.
- Read-only Windows registry/service scan replaces journal-derived applied status. Dynamic or partially supported changes remain **Not verified**. Scans describe configuration, not whether a reboot has activated it.
- In-process loopback serving removes the dependency on an installed npm/Node. Missing bundle, occupied port, loading failure and renderer crashes produce visible errors and local logs instead of an indefinitely hidden window.
- Elevated scripts return a nonce-validated final result and transcript. Cancellation and failure are not reported as success. Only one native script job can run at a time.
- IFEO priority is experimental and excluded from every preset. VBS/mitigation changes have explicit anti-cheat/security warnings and require acknowledgement.
- PresentMon CSV import and signed-tool capture show recorded average FPS, 1% lows, average/P99 frame time and before/after comparison. Use the same game, scene, settings and resolution. The 1% low metric is the reciprocal of the mean slowest 1% frame time. CPU math-loop results are not game FPS.
- Per-game automatic profiles are opt-in, independently monitored by Electron, and limited to reversible user settings. Original values are restored on game exit or app shutdown; interrupted restoration retries at launch. Do not enable the older Autopilot and automatic profiles simultaneously.
- New file cleanups quarantine bytes before removal where supported. Appx removals retain an inventory for Microsoft Store reinstalls. Recycle Bin, prior deletions, provisioning and app data are not automatically recoverable. DISM `/ResetBase` is no longer included by default.
- Update support is guarded and **disabled until configured**. Downloads and restart/install require user action; failed updates leave the current version installed.

## Download the existing installer

Open `/pobierz` in the web preview to download the existing unsigned 1.2.0 installer. All bytes are stored in `public/downloads/softbit-1.2.0` as 17 ordered parts under 10 MB, avoiding the repository's single-file limit. The browser validates every part and the full SHA256 before handing one `.exe` to its download manager. This is a manual download, not an update feed; existing release limitations still apply.

Alternatively, download the repository ZIP, extract it, and run `public/downloads/softbit-1.2.0/Polacz-instalator.cmd` on Windows with all parts present. Compare the printed SHA256 with the expected value before running the resulting installer. Do not run the installer when the hashes differ. Pre-installation notes are in `public/downloads/przeczytaj-przed-instalacja.txt`; the canonical manifest is `src/lib/installer-manifest.json`.

The parts are release artifacts, so a fresh clone has none until they are committed. After `npm run package:installer` produces a new `.exe`, run `npm run package:parts` (it reads `release/SoftBit-Optimizer-<version>-Setup.exe` by default or a path you pass) to rewrite the parts, `Polacz-instalator.cmd` and the manifest together. Until they are committed, `/pobierz` reports that this build has no installer instead of offering a download that cannot finish. Desktop staging excludes web downloads so a future installer does not embed older installers recursively.

## Licensing — one account, a fixed number of PCs

The app is sold as an account license, not as a file. A buyer signs in on the activation screen with the e-mail and password used in the SoftBit store; the license server checks the purchase, counts the seats and returns a lease bound to that PC's hardware fingerprint. Copying the installer or the `%APPDATA%` folder to another machine opens the activation screen, and a shared password only works up to the seat count — the buyer can release devices from the account panel. The lease lasts 14 days and renews on every launch, so the app keeps working for a 3-day offline grace window and then asks for a connection.

- Reference server: `server/license-server.mjs` (no dependencies, scrypt password hashes, SHA-256 session tokens, seat limit, rate limiting). Deploy it behind HTTPS and keep `SOFTBIT_LICENSE_ADMIN_TOKEN` server-side.
- Enforcement is active only in a packaged desktop build that was built with `VITE_LICENSE_API_URL` pointing at that server; a build without it stays unlocked, which is the safe default until the store is live.
- `bun run dev` mounts the same server on `/license-api` and seeds `demo@softbit.pl` / `Softbit-Demo-2026` (2 seats) so activation can be tested in the web preview.

Full API, deployment steps, threat model and the desktop build command are in `docs/licensing.md`.

## Development

```text
bun install
bun run dev
bun run test
```

Desktop development needs Electron available on the developer's Windows machine. `scripts/run-electron.cjs` strips a host's `ELECTRON_RUN_AS_NODE` flag. Install Electron as development tooling on that machine, then run `bun run desktop`; the development server must already run on port 8080. The sandbox web preview cannot exercise Windows OS changes.

## Packaging on Windows

```text
bun run build:desktop
bun run package:desktop
```

The staging script uses `@electron/packager`, packages only Electron files, the complete generated `dist` or `.output` bundle, and production updater dependencies, and excludes `.env` and repository metadata. It produces an **unsigned portable app folder**. Keep every file in that folder; moving just the `.exe` breaks the app.

With NSIS 3 installed and `makensis` on PATH, run `bun run package:installer` to create `release/SoftBit-Optimizer-1.2.0-Setup.exe`. The standalone NSIS installer includes the entire runtime, Polish/English screens, desktop/Start Menu shortcuts, Windows uninstall registration and an optional launch on completion. No separate Node installation is needed. It installs only for the current user in `%LOCALAPPDATA%\Programs\SoftBit Optimizer`; no administrator password is required for installation. Individual optimizer operations may still request UAC.

Close the application before installing, updating or uninstalling so active profiles can restore. Removal deliberately preserves `%APPDATA%\SoftBit Optimizer` and `%ProgramData%\SoftBitOptimizer` recovery data; it does **not** undo applied Windows tweaks. Restore those through Safety Center before removing the app. This unsigned beta installer is not configured for automatic updates and does not establish public-release readiness. SmartScreen may warn about an unknown publisher; never disable antivirus to install it.

The existing packaged origin is retained: `http://127.0.0.1:47631`. This preserves existing localStorage/cookies. An occupied port is an error, never a fallback to another process. Data saved by an older `file://` build belongs to another origin and will not automatically appear.

No Windows executable has been launched or certified in this Linux sandbox. Test the actual packaged folder on a clean Windows installation without Node/npm before sharing it.

## Diagnostics / recovery

- App launch and operation logs: `%APPDATA%/SoftBit Optimizer/logs/softbit.log` (actual Electron `userData` folder; Safety Center → Diagnostics opens it).
- Native-job transcripts and result files: the same `userData` folder under `jobs/<random job ID>/`.
- Original tweak snapshots, quarantine files and Appx inventory: `%ProgramData%/SoftBitOptimizer/backup/`.
- Automatic-profile snapshots/configuration: Electron `userData`.

Use UAC with the same Windows account. Supplying credentials for a different administrator changes the target HKCU/Appx user; that is not a supported migration of another user's settings. Review logs for personal paths before sharing. Logs are not automatically uploaded. Native jobs that time out may still run under UAC; check Windows before retrying.

Quarantine preserves files rather than reclaiming their disk space. Restore does not overwrite existing destination files. Keep backups until you have checked your computer; this version deliberately has no automatic permanent quarantine purge.

## Signed updates — remaining publisher setup

A portable folder cannot use NSIS self-updates. For production, create a signed NSIS installer on Windows with your own publisher certificate, serve the installer and `latest.yml` over HTTPS, and include `electron/update-config.json` with your real `url` and `publisherName` array. Also include a matching `app-update.yml` in Electron resources with provider `generic`, the same HTTPS URL, and the same publisherName array. No private certificate or password belongs in app source or the distributed app.

The updater refuses missing/mismatched publisher configuration. Verify signed download, interrupted download and rollback before enabling distribution. A signing certificate and update hosting have not been supplied, so no active update feed is claimed.

## Public release gate

See `docs/windows-validation.md` for the hardware and anti-cheat matrix. A publisher-specific legal review and code signature are required before public distribution. Nothing here recommends disabling antivirus or bypassing anti-cheat requirements.

The latest bounded review and remaining public-release gates are recorded in `docs/release-review.md`. The downloadable installer remains the original unsigned 1.2.0 beta; delivery and packaging-script improvements do not certify native Windows behavior.

## Verification performed here

33 application/routing/installer-input/packaging/delivery tests and 2 native loopback-server tests passed in the latest review. Browser checks verified a complete 139382269-byte installer download with the expected SHA256, network failure, corruption rejection, cancellation, all 11 original views and the 390 px download-page layout; no page runtime errors were observed. Extracted critical Electron modules and the bundled logo match their current source; the original installer includes the complete web/server runtime but predates the web-only download page. Earlier checks covered preset/script download, CSV before/after import, JSON report export and offline packaged rendering. NSIS compilation used warnings-as-errors. Real Windows installer installation/removal and .exe launch, UAC, provider, anti-cheat and signed-update verification remain pending.
