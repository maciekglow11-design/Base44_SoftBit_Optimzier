import { SectionHeading } from "./section-heading";

const STEPS = [
  {
    number: "01",
    title: "Scan",
    description:
      "The app reads hardware, current settings, services and which tweaks are already applied. It runs locally, uploads nothing and changes nothing during the scan.",
  },
  {
    number: "02",
    title: "Choose",
    description:
      "You get recommendations filtered by your hardware, each labelled with a risk level. Conflicts between selected tweaks are flagged here, before anything is written.",
  },
  {
    number: "03",
    title: "Apply or revert",
    description:
      "The previous state is saved first. If a change doesn't help — or breaks something — Safety Center restores the saved values and the log records who did what.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 border-b border-border py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          label="03 — How it works"
          title="Scan, choose, apply — with a way back at every step."
          description="Optimization should be predictable. That is why every stage ends in a state you can return to, and why no stage runs without you looking at it."
        />
        <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0">
          {STEPS.map((step, index) => (
            <li
              key={step.number}
              className={
                index === 0
                  ? "border-t border-border pt-5 md:pr-8"
                  : "border-t border-border pt-5 md:border-l md:border-border/70 md:pl-8 md:pr-8 md:last:pr-0"
              }
            >
              <span className="font-mono text-[11px] text-primary">{step.number}</span>
              <h3 className="mt-2 text-base font-medium">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
