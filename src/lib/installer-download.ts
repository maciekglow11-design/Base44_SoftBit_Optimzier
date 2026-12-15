import manifest from "./installer-manifest.json";

export const installerManifest = manifest;
export const installerDirectory = "/downloads/softbit-1.2.0/";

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
    if (!response.ok) throw new Error("Nie udało się pobrać części instalatora. Spróbuj ponownie.");
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== part.size || (await sha256(buffer)) !== part.sha256) {
      throw new Error("Pobrany plik jest niekompletny lub uszkodzony. Spróbuj ponownie.");
    }
    buffers.push(buffer);
    received += buffer.byteLength;
    onProgress(received);
  }
  signal.throwIfAborted();
  const blob = new Blob(buffers, { type: "application/vnd.microsoft.portable-executable" });
  if (blob.size !== manifest.size || (await sha256(await blob.arrayBuffer())) !== manifest.sha256) {
    throw new Error("Weryfikacja instalatora nie powiodła się. Plik nie został zapisany.");
  }
  signal.throwIfAborted();
  return blob;
}
