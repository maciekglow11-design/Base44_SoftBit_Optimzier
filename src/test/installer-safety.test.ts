import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";

describe("Installer runtime validation", () => {
  it("rejects an empty app without producing an installer", () => {
    const root = mkdtempSync(join(tmpdir(), "softbit-installer-test-"));
    try {
      const out = join(root, "output");
      const result = spawnSync(
        process.execPath,
        [resolve("scripts/make-installer.cjs"), root, out],
        { encoding: "utf8" },
      );
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("Missing packaged runtime: SoftBit Optimizer.exe");
      expect(existsSync(out)).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rejects a lone exe rather than distributing an app without its bundle", () => {
    const root = mkdtempSync(join(tmpdir(), "softbit-installer-test-"));
    try {
      writeFileSync(join(root, "SoftBit Optimizer.exe"), "MZ");
      mkdirSync(join(root, "resources"));
      const out = join(root, "output");
      const result = spawnSync(
        process.execPath,
        [resolve("scripts/make-installer.cjs"), root, out],
        { encoding: "utf8" },
      );
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("Missing packaged runtime: resources/app.asar");
      expect(existsSync(out)).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rejects an empty application archive", () => {
    const root = mkdtempSync(join(tmpdir(), "softbit-installer-test-"));
    try {
      writeFileSync(join(root, "SoftBit Optimizer.exe"), "MZ");
      mkdirSync(join(root, "resources"));
      writeFileSync(join(root, "resources/app.asar"), "");
      const out = join(root, "output");
      const result = spawnSync(
        process.execPath,
        [resolve("scripts/make-installer.cjs"), root, out],
        { encoding: "utf8" },
      );
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("Invalid packaged runtime: resources/app.asar");
      expect(existsSync(out)).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rejects an installer source missing the Electron runtime files", () => {
    const root = mkdtempSync(join(tmpdir(), "softbit-installer-test-"));
    try {
      writeFileSync(join(root, "SoftBit Optimizer.exe"), "MZ");
      mkdirSync(join(root, "resources"));
      writeFileSync(join(root, "resources/app.asar"), "archive");
      const out = join(root, "output");
      const result = spawnSync(
        process.execPath,
        [resolve("scripts/make-installer.cjs"), root, out],
        { encoding: "utf8" },
      );
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("Missing packaged runtime: icudtl.dat");
      expect(existsSync(out)).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
