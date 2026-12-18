import {
  Activity,
  Brain,
  Cpu,
  Gamepad2,
  ListChecks,
  SlidersHorizontal,
  TriangleAlert,
  Undo2,
} from "lucide-react";

import { SectionHeading } from "./section-heading";

const FEATURES = [
  {
    icon: Activity,
    title: "Live telemetry",
    description:
      "CPU, memory, disk, network and battery read straight from Windows. The health score is the sum of those readings, not a marketing number.",
  },
  {
    icon: Brain,
    title: "Autopilot",
    description:
      "Picks changes that match your hardware and risk tolerance. It proposes a list; you approve it. Nothing applies on its own.",
  },
  {
    icon: SlidersHorizontal,
    title: "184 tweaks, one catalog",
    description:
      "Registry values, services, scheduled tasks and power settings — each with a plain-language description and a risk level.",
  },
  {
    icon: Cpu,
    title: "Hardware matching",
    description:
      "NVIDIA and AMD specific entries stay hidden unless that GPU is actually in the machine. Same for tweaks that need a certain RAM tier.",
  },
  {
    icon: TriangleAlert,
    title: "Conflict detection",
    description:
      "Two selected tweaks writing to the same registry key are flagged before you apply anything, with a one-click way to keep only one.",
  },
  {
    icon: Gamepad2,
    title: "Game profiles",
    description:
      "11 presets for popular titles. They tick the relevant boxes in the catalog — they don't run anything extra behind your back.",
  },
  {
    icon: ListChecks,
    title: "Startup, services, processes",
    description:
      "See what boots with Windows and what each entry is, so you can decide what stays instead of guessing at process names.",
  },
  {
    icon: Undo2,
    title: "Before / after readings",
    description:
      "Capture a snapshot, apply changes, capture again. Same counters both times, so the comparison means something.",
  },
];

export function FeatureGrid() {
  return (
    <section id="features" className="scroll-mt-24 border-b border-border py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          label="01 — What it does"
          title="The whole toolkit, nothing hidden behind it."
          description="SoftBit is a Windows utility, not a magic button. Everything it can do is listed in the app, with the same fields the catalog uses internally."
        />
        <div className="mt-10 grid gap-x-12 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div key={title} className="flex gap-4 border-t border-border/70 py-5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <h3 className="text-sm font-medium">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
