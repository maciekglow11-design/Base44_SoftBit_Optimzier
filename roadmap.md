# SoftBit Optimizer — closed beta hardening

- [x] Review release readiness and installer safety; archive integrity, critical runtime source equality and complete browser download verified. Native Windows, signing and legal gates below remain blocked.
- [x] Remove duplicate delivery manifest and duplicate README heading; no obsolete additional installers are present. Exclude web downloads from future desktop bundles without deleting source or recovery data.
- [x] Store the existing installer as 17 repository-safe parts; browser download verified at 139382269 bytes and SHA256 7386da4aa90706abb967ab873d2d6800fefdc03b00b0b814fe48efc8e6b35514. Failure, corruption and cancellation states passed; all 11 views render, mobile download page fits at 390 px, no page errors observed.

- [x] Produce a downloadable unsigned x64 Windows NSIS installer with shortcuts and safe per-user removal.
- [x] Verify packaged bundle integrity, installer contents, automated tests and offline rendering; document release limitations. All 75 runtime files extracted identically; 29 tests passed. Native Windows installation/removal remains part of the blocked Windows gate below.

- [x] Import original optimizer code, assets and all views; browser navigation verified.
- [x] Replace journal-based status with a read-only system scan; partial probes remain unknown.
- [x] Implement startup diagnostics, trusted-origin IPC and verified elevated results.
- [x] Add risk acknowledgement and anti-cheat warnings; remove IFEO from every preset.
- [x] Add PresentMon before/after metrics, export and game profile lifecycle code.
- [x] Add Appx recovery inventory, Store actions, quarantine restoration and irreversible-cleanup warnings.
- [x] Implement guarded updates and consistent release / packaging documentation.
- [x] Verify 25 rule/routing tests, 2 native loopback tests, all browser views, preset/script download, measurements/report export and mobile layout.
- [ ] Validate native Windows flows, full packaged .exe launch, UAC, registry/services, profile restore, PresentMon capture, Store/winget/Ollama and anti-cheats — blocked on real Windows 10/11 Home/Pro devices with NVIDIA/AMD/Intel hardware and provider software.
- [ ] Create and verify signed installer and live update feed — blocked on publisher certificate, HTTPS update hosting and Windows packaging validation.
- [ ] Approve public-release terms — blocked on publisher-specific legal review.
