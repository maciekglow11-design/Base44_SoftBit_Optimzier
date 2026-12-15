# SoftBit Optimizer 1.2.0 release review — 2026-12-14

## Decision

**Closed beta only. Public-release readiness is not established.** This review does not certify installation or native optimization on Windows. No publisher certificate, real Windows results or legal approval has been supplied. Automatic updates remain disabled.

## Verified in this review

- Browser download produced the complete original installer: 139382269 bytes, SHA256 `7386da4aa90706abb967ab873d2d6800fefdc03b00b0b814fe48efc8e6b35514`.
- Installer archive integrity check and extraction succeeded. The archive contains Electron executables, libraries, locales, the application archive and generated web/server bundles, not merely a standalone launcher.
- Extracted `main.cjs`, `preload.cjs`, `local-server.cjs`, `windows-tools.cjs`, `profiles.cjs`, `updates.cjs` and bundled logo match their current source bytes.
- No `.env` or `.git` entry was found in the extracted application archive; no nested installers are present.
- Every original view renders in the browser. Download page fits at 390 px with the logo loaded; no page runtime errors observed.
- Download failures, corrupt part rejection and cancellation were exercised. Browser assembly checks each part and the complete file before offering a download.
- Production dependency scan reports no known vulnerabilities in 53 dependencies. This is not a full security audit or a check of the embedded Chromium version.
- Automated application, installer-input, packaging-filter, checksum and native loopback tests pass. Latest counts are recorded in README.

## Cleanup and packaging protections

The repository holds one installer split into 17 parts under 10 MB and one canonical manifest. All parts are necessary, not duplicate installers. The duplicate manifest and empty README heading were removed. The original Files delivery is retained; no other obsolete installer was found there. Source, dependencies required for development, runtime licenses and recovery data are not deleted.

Future desktop staging excludes web download files to prevent recursive embedding of an older installer. Installer generation rejects empty runtime files and missing key Electron libraries. These packaging-script changes do not alter the existing installer bytes; the delivered file remains the original unsigned 1.2.0 beta.

## Remaining release gates

1. Complete `docs/windows-validation.md` on real Windows 10/11 Home/Pro devices: clean install without Node, launch, reinstall, shortcuts, uninstall, UAC accept/cancel, registry/services, recovery, automatic-profile restoration, providers and anti-cheats.
2. Obtain a publisher certificate, sign and validate the final installer on Windows, and check SmartScreen/Defender without disabling protection. If self-updates are desired, provide and verify signed HTTPS hosting and updater configuration separately.
3. Confirm redistribution/license obligations and publisher-specific public-release terms, including Electron/Chromium and optional third-party tools.
4. Perform a release-specific native-code security review and supported Electron/Chromium version check. A dependency-advisory check alone does not establish this.

Do not describe this installer as fully ready for a broad public launch until the outstanding gates have recorded passing results.