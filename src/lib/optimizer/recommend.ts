import { TWEAKS, type CategoryId, type Tweak } from "./tweaks";
import { tweakFits, type HardwareProfile } from "./tweak-match";

// =====================================================================
// Smart picks — a short, hardware-aware shortlist.
// Rules kept deliberately boring: nothing advanced, nothing that needs a
// reboot, nothing already applied, nothing written for another GPU.
// =====================================================================

const ORDER: CategoryId[] = [
  "gaming",
  "performance",
  "network",
  "startup",
  "power",
  "privacy",
  "maintenance",
  "debloat",
];

function rank(tweak: Tweak, hw: HardwareProfile): number {
  let score = ORDER.indexOf(tweak.category) * 10;
  if (hw.laptop && tweak.category === "power") score -= 15;
  if (tweak.risk === "moderate") score += 5;
  return score;
}

export function recommendTweaks(
  hw: HardwareProfile,
  applied: ReadonlySet<string>,
  limit = 6,
): Tweak[] {
  return (
    TWEAKS.filter(
      (t) =>
        t.risk !== "advanced" &&
        !t.reboot &&
        !applied.has(t.id) &&
        // a card-specific tweak is only a recommendation once that card is detected
        (!t.vendor || hw.vendor === t.vendor) &&
        tweakFits(t, hw),
    )
      .map((t) => ({ t, s: rank(t, hw) }))
      // written for the detected card first, then by category, then stable by id
      .sort(
        (a, b) =>
          Number(!a.t.vendor) - Number(!b.t.vendor) || a.s - b.s || a.t.id.localeCompare(b.t.id),
      )
      .slice(0, limit)
      .map((x) => x.t)
  );
}

/** One-line reason shown next to a pick. */
export function pickReason(tweak: Tweak, hw: HardwareProfile): string {
  if (tweak.vendor) return "for your GPU";
  if (hw.laptop && tweak.category === "power") return "laptop battery";
  return tweak.category;
}
