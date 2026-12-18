import { Check, ShieldCheck, X } from "lucide-react";

import { SectionHeading } from "./section-heading";

const GUARANTEES = [
  {
    title: "A backup before every change",
    description:
      "The registry and settings state is written to disk before the first value is touched, per tweak, not per session.",
  },
  {
    title: "UAC only when it's actually needed",
    description:
      "Changes to your own user settings don't need elevation. The prompt appears for the tweak that requires it and nowhere else.",
  },
  {
    title: "A log you can read",
    description:
      "What changed, when, the previous value and which entry can undo it — all in one list, exportable.",
  },
  {
    title: "No quiet decisions",
    description:
      "Defender, SmartScreen, Windows Update and the UAC prompt itself are off limits. The app has no setting that touches them.",
  },
  {
    title: "Unknown stays unknown",
    description:
      'A reading that can\'t be confirmed is labelled unknown, not "fixed". A partial probe never turns into a green checkmark.',
  },
  {
    title: "Honest about uninstalling",
    description:
      "The uninstaller removes the program. It does not revert tweaks — do that in Safety Center first. Recovery data stays on disk.",
  },
];

const NOT_TOUCHED = [
  "Microsoft Defender",
  "SmartScreen",
  "Windows Update",
  "UAC prompts",
  "Windows Firewall",
];

export function SafetySection() {
  return (
    <section id="safety" className="scroll-mt-24 border-b border-border py-16 sm:py-20">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <SectionHeading
            label="04 — Safety"
            title="Nothing here is one-way."
            description="A tuning tool is only as good as its exit. Every write is snapshotted, every snapshot is reversible, and the app tells you which of the two you are looking at."
          />
          <ul className="mt-9">
            {GUARANTEES.map((item) => (
              <li key={item.title} className="flex gap-3 border-t border-border/70 py-4">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <aside className="self-start rounded-lg border border-border bg-card/50 p-6 lg:mt-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-medium">What it never touches</h3>
          </div>
          <ul className="mt-4 space-y-2.5">
            {NOT_TOUCHED.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2.5 border-b border-border/60 pb-2.5 font-mono text-[12px] text-muted-foreground last:border-b-0 last:pb-0"
              >
                <X className="h-3 w-3 shrink-0 text-destructive" />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-border pt-4 text-[13px] leading-relaxed text-muted-foreground">
            And no FPS promises: frames per second are not measured in this build, so they are not
            claimed anywhere in the app.
          </p>
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
            System data stays on your machine. A connection is used for license activation and for
            network tests you start yourself.
          </p>
        </aside>
      </div>
    </section>
  );
}
