import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../lib/installer-manifest.json";

const partPath = (name: string) => `public/downloads/softbit-1.2.0/${name}`;
// The 139 MB installer parts are binary release artifacts and are not part of
// every checkout (they are excluded from source archives). Verify them only
// where they are actually present instead of failing the suite with ENOENT.
const partsIncluded = manifest.parts.every((part) => existsSync(partPath(part.name)));

describe("Repository installer delivery", () => {
  it.skipIf(!partsIncluded)(
    "reconstructs the existing 1.2.0 Windows installer byte-for-byte",
    () => {
      const hash = createHash("sha256");
      let size = 0;
      for (const part of manifest.parts) {
        const bytes = readFileSync(partPath(part.name));
        expect(bytes.length).toBe(part.size);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(part.sha256);
        hash.update(bytes);
        size += bytes.length;
      }
      expect(size).toBe(139382269);
      expect(hash.digest("hex")).toBe(
        "7386da4aa90706abb967ab873d2d6800fefdc03b00b0b814fe48efc8e6b35514",
      );
      expect(manifest.filename).toBe("SoftBit-Optimizer-1.2.0-Setup.exe");
    },
  );

  it("keeps each repository file under 10 MB", () => {
    for (const part of manifest.parts) expect(part.size).toBeLessThan(10_000_000);
  });
});
