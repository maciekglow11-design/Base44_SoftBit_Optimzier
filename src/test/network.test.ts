import { describe, expect, it } from "vitest";

import {
  GAME_MARKER,
  gameScanScript,
  parseGameScan,
  rankGamePops,
  STEAM_GAMES,
} from "@/lib/optimizer/network";
import { buildScanSpec } from "@/lib/optimizer/tweak-state";
import { TWEAKS } from "@/lib/optimizer/tweaks";

describe("game region scanner", () => {
  it("only builds a script for allow-listed games", () => {
    expect(gameScanScript(730)).toContain("appid=730");
    expect(gameScanScript(999999)).toBeNull();
    expect(gameScanScript(Number("1; calc"))).toBeNull();
    expect(STEAM_GAMES.length).toBeGreaterThan(0);
  });

  it("parses samples, ranks datacenters and drops unreachable ones", () => {
    const out = `noise\n${GAME_MARKER}${JSON.stringify({
      appId: 730,
      pops: [
        { code: "fra", desc: "Frankfurt", samples: [30, 32, 31, 30, 33, 30] },
        { code: "waw", desc: "Warsaw", samples: [18, 19, 18, 20, 18, 19] },
        { code: "sgp", desc: "Singapore", samples: [] },
        { code: "ams", desc: "Amsterdam", samples: 25 },
      ],
    })}\n`;
    const scan = parseGameScan(out);
    expect(scan).not.toBeNull();
    if (!scan) return;
    const ranked = rankGamePops(scan);
    expect(ranked.map((p) => p.code)).toEqual(["waw", "ams", "fra"]);
    expect(ranked[0]?.loss).toBe(0);
    expect(scan.pops.find((p) => p.code === "sgp")?.loss).toBe(100);
  });

  it("returns null without a marker or with broken JSON", () => {
    expect(parseGameScan("nothing")).toBeNull();
    expect(parseGameScan(`${GAME_MARKER}{oops`)).toBeNull();
  });
});

describe("new v1.4 tweaks", () => {
  const ids = [
    "perf-clean-taskbar",
    "perf-disable-last-access",
    "priv-disable-consumer-features",
    "priv-disable-ceip",
  ];

  it("are registered with an undo path or a literal registry write", () => {
    for (const id of ids) {
      const t = TWEAKS.find((x) => x.id === id);
      expect(t, id).toBeDefined();
      if (!t) continue;
      const verifiable = buildScanSpec(t).complete;
      expect(verifiable || (t.revert?.length ?? 0) > 0, id).toBe(true);
    }
  });
});
