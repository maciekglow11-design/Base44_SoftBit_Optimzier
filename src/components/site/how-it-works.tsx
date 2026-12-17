import { SectionHeading } from "./section-heading";

const STEPS = [
  {
    number: "01",
    title: "Skan",
    description:
      "Aplikacja odczytuje stan systemu lokalnie: sprzęt, ustawienia, usługi i tweaki. Nic nie wysyła i niczego nie zmienia.",
  },
  {
    number: "02",
    title: "Wybór",
    description:
      "Dostajesz rekomendacje dopasowane do Twojego komputera, z poziomem ryzyka i ostrzeżeniami o konfliktach między zmianami.",
  },
  {
    number: "03",
    title: "Zmiana i cofnięcie",
    description:
      "Przed zastosowaniem powstaje kopia. Gdy coś nie działa, przywracasz poprzedni stan w Safety Center.",
  },
];

export function HowItWorks() {
  return (
    <section id="jak-to-dziala" className="scroll-mt-24 border-b border-border/60 py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          eyebrow="Jak to działa"
          title="Trzy kroki, zero niespodzianek"
          description="Optymalizacja ma być przewidywalna. Dlatego każdy etap kończy się stanem, do którego można wrócić."
        />
        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <li
              key={step.number}
              className="relative rounded-xl border border-border bg-card/60 p-6"
            >
              <span className="font-mono text-xs text-primary">{step.number}</span>
              <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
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
