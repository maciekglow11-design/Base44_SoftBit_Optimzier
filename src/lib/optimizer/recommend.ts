import { TWEAKS, type CategoryId, type Tweak } from "./tweaks";
import { tweakFits, type HardwareProfile } from "./tweak-match";
import { fitWarning } from "./tweak-fit";

// =====================================================================
// Smart picks — a short, hardware-aware shortlist.
// Rules kept deliberately boring: nothing advanced, nothing that needs a
// reboot, nothing already applied, nothing written for another GPU, and
// nothing the detected machine is too small for.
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

const LOW_RAM_GB = 8;

function rank(tweak: Tweak, hw: HardwareProfile): number {
  let score = ORDER.indexOf(tweak.category) * 10;
  if (hw.laptop && tweak.category === "power") score -= 15;
  // On a small machine, anything that frees memory is worth more than polish.
  if (hw.ramGB != null && hw.ramGB <= LOW_RAM_GB && tweak.tags.includes("ram")) score -= 20;
  // Scheduling and input-path tweaks pay off on wide CPUs and do nothing on two cores.
  if (hw.cores >= 8 && tweak.category === "gaming") score -= 5;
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
        tweakFits(t, hw) &&
        // never suggest something the detected RAM or OS rules out
        fitWarning(t, hw) === null,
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
  if (hw.ramGB != null && hw.ramGB <= LOW_RAM_GB && tweak.tags.includes("ram"))
    return `frees RAM (${Math.round(hw.ramGB)} GB)`;
  if (hw.cores >= 8 && tweak.category === "gaming") return "multi-core CPU";
  return tweak.category;
}
