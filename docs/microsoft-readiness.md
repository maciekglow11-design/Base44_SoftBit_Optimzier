# Microsoft readiness checklist

What stands between the current unsigned beta and an installer that Windows, SmartScreen and Microsoft Defender trust. Items marked **code** are already in the repository; items marked **you** need an account, a certificate or a Windows machine.

## 1. Code signing (the single biggest factor)

| Step | Status |
| --- | --- |
| Build pipeline signs `SoftBit Optimizer.exe`, then the installer, with SHA-256 and an RFC 3161 timestamp, and verifies both | **code** (`scripts/make-installer.cjs`) |
| Obtain a signing identity | **you** |
| Build on Windows with the variables below set | **you** |

Recommended identity, in order:

1. **Azure Trusted Signing** (Microsoft's own service, cheapest, builds SmartScreen reputation quickly). Set `SIGN_TRUSTED_SIGNING_DLIB` and `SIGN_TRUSTED_SIGNING_METADATA`.
2. **EV / OV code-signing certificate** from a public CA. Set `SIGN_CERT_THUMBPRINT` (hardware token) or `SIGN_CERT_FILE` + `SIGN_CERT_PASSWORD` (PFX).

```powershell
$env:SIGN_CERT_THUMBPRINT = "<sha1 thumbprint>"
bun run build:desktop; bun run package:desktop; bun run package:installer
```

The script prints the SHA-256 and writes `<installer>.sha256` next to the installer. Publish that hash on the download page. Never commit certificates or passwords; they are read from the environment only.

## 2. SmartScreen and Defender reputation

- Sign every release with the same identity so reputation accumulates.
- Submit each new release as a false-positive check **before** announcing it: <https://www.microsoft.com/wdsi/filesubmission> (choose "Software developer").
- Optimizer tools that change services, the registry and Defender-adjacent settings are heuristically suspicious. Keep these safeguards (already implemented): trusted-origin IPC, no hidden persistence, every change journaled and reversible, no IFEO tweaks in presets, anti-cheat warnings.
- Do not add anything that disables Windows Defender, SmartScreen, Windows Update or UAC prompts. It will get the app flagged and is not something Microsoft verification accepts.

## 3. Installer hygiene

**code**: per-user install (no admin needed), publisher, size, quiet-uninstall string and version resource written to the uninstall entry; uninstaller restricted to the known install path; running app is detected before install/uninstall.

**you**: test install, upgrade-over-existing, uninstall and silent install (`/S`) on clean Windows 10 and 11 (Home and Pro) VMs.

## 4. Public-release documents

- `PRIVACY.md`: what the app reads and sends (included, review before publishing).
- Terms / disclaimer: needs review by someone qualified for your jurisdiction.
- Host the privacy policy at a public HTTPS URL; Partner Center and most signing providers ask for it.

## 5. Optional: Microsoft Store

The Store requires an MSIX package and a Partner Center developer account. Tweaks that need elevation are limited under MSIX, so the signed NSIS installer is the practical primary channel; the Store can be added later.

## 6. Updates

Automatic updates stay disabled until a signed release feed exists on HTTPS. `electron/updates.cjs` already refuses unsigned or non-HTTPS sources.
