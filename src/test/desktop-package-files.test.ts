import { createRequire } from "node:module";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { includeDesktopBundleFile } = require("../../scripts/desktop-bundle-filter.cjs") as {
  includeDesktopBundleFile: (root: string, file: string) => boolean;
};

describe("Desktop bundle contents", () => {
  it("excludes installer downloads in either supported bundle layout", () => {
    const root = resolve("dist");
    expect(
      includeDesktopBundleFile(
        root,
        resolve(root, "client/downloads/softbit-1.2.0/installer.part001"),
      ),
    ).toBe(false);
    expect(
      includeDesktopBundleFile(
        root,
        resolve(root, "public/downloads/softbit-1.2.0/installer.part017"),
      ),
    ).toBe(false);
  });
  it("retains server and web runtime assets", () => {
    const root = resolve("dist");
    expect(includeDesktopBundleFile(root, resolve(root, "server/index.mjs"))).toBe(true);
    expect(includeDesktopBundleFile(root, resolve(root, "client/assets/index.js"))).toBe(true);
    expect(includeDesktopBundleFile(root, resolve(root, "client/favicon.png"))).toBe(true);
  });
});
