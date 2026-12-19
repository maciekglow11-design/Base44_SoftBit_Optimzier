import manifest from "./installer-manifest.json";

export const installerManifest = manifest;

// The installer ships as a GitHub release asset; the file name must match the manifest.
export const installerReleaseUrl = `https://github.com/maciekglow11-design/Base44_SoftBit_Optimzier/releases/latest/download/${manifest.filename}`;
