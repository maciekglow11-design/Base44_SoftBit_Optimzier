import manifest from "./installer-manifest.json";

export const installerManifest = manifest;
export const installerDirectory = "/downloads/softbit-1.2.0/";

export async function installerAvailable(signal?: AbortSignal): Promise<boolean> {
  const first = manifest.parts[0];
  if (!first) return false;
  try {
    const response = await fetch(installerDirectory + first.name, {
      method: "HEAD",
      signal: signal ?? null,
      cache: "no-store",
    });
    return response.ok && !(response.headers.get("content-type") ?? "").includes("text/html");
  } catch {
    return false;
  }
}

async function sha256(data: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (value) => value.toString(16).padStart(2, "0")).join("");
}

export async function assembleInstaller(
  signal: AbortSignal,
  onProgress: (bytes: number) => void,
): Promise<Blob> {
  const buffers: ArrayBuffer[] = [];
  let received = 0;
  for (const part of manifest.parts) {
    signal.throwIfAborted();
    const response = await fetch(installerDirectory + part.name, { signal });
    if (!response.ok) throw new Error("Couldn't fetch an installer part. Please try again.");
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== part.size || (await sha256(buffer)) !== part.sha256) {
      throw new Error("A downloaded part was incomplete or corrupted. Please try again.");
    }
    buffers.push(buffer);
    received += buffer.byteLength;
    onProgress(received);
  }
  signal.throwIfAborted();
  const blob = new Blob(buffers, { type: "application/vnd.microsoft.portable-executable" });
  if (blob.size !== manifest.size || (await sha256(await blob.arrayBuffer())) !== manifest.sha256) {
    throw new Error("Installer verification failed. The file was not saved.");
  }
  signal.throwIfAborted();
  return blob;
}
