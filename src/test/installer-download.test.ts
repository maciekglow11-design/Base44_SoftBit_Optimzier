import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../lib/installer-manifest.json";

type Part = { name: string; size: number; sha256: string };
const parts: Part[] = manifest.parts;
const partPath = (name: string) => `public/downloads/softbit-1.2.0/${name}`;
// The 139 MB installer parts are binary release artifacts and are not part of
// every checkout (they are excluded from source archives). Verify them only
// where they are actually present instead of failing the suite with ENOENT.
const partsIncluded = parts.length > 0 && parts.every((part) => existsSync(partPath(part.name)));

describe("Repository installer delivery", () => {
  it("describes a downloadable Windows build", () => {
    expect(manifest.filename).toBe("SoftBit-Optimizer-1.2.0-Setup.exe");
    expect(manifest.size).toBeGreaterThan(0);
    expect(manifest.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it.skipIf(!partsIncluded)("reconstructs the release installer byte-for-byte", () => {
    const hash = createHash("sha256");
    let size = 0;
    for (const part of parts) {
      const bytes = readFileSync(partPath(part.name));
      expect(bytes.length).toBe(part.size);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(part.sha256);
      hash.update(bytes);
      size += bytes.length;
    }
    expect(size).toBe(manifest.size);
    expect(hash.digest("hex")).toBe(manifest.sha256);
  });

  it("keeps each repository file under 10 MB", () => {
    for (const part of parts) expect(part.size).toBeLessThan(10_000_000);
  });
});
