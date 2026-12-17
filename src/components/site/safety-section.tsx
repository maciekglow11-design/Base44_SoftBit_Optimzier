import { Check, ShieldCheck, X } from "lucide-react";

import { SectionHeading } from "./section-heading";

const GUARANTEES = [
  {
    title: "Kopia przed każdą zmianą",
    description: "Stan rejestru i ustawień jest zapisywany, zanim cokolwiek się zmieni.",
  },
  {
    title: "UAC tylko wtedy, gdy trzeba",
    description: "Zmiany w ustawieniach użytkownika nie wymagają podniesienia uprawnień.",
  },
  {
    title: "Pełny dziennik",
    description: "Wiesz, co zostało zmienione, kiedy i czym można to cofnąć.",
  },
  {
    title: "Żadnych cichych decyzji",
    description: "Nie ruszamy Defendera, SmartScreen, Windows Update ani ekranu UAC.",
  },
  {
    title: "Nieznane znaczy nieznane",
    description:
      "Odczyty, których nie da się potwierdzić, są oznaczone jako nieznane — nie jako „naprawione”.",
  },
  {
    title: "Uczciwie o odinstalowaniu",
    description:
      "Deinstalator usuwa program, ale nie cofa tweaków. Przywróć je wcześniej w Safety Center.",
  },
];

const NOT_DONE = [
  "Nie obiecujemy wzrostu FPS — FPS nie jest tu mierzony.",
  "Nie wyłączamy antywirusa, zapory ani aktualizacji.",
  "Nie zbieramy telemetrii ani danych o Twoich plikach.",
];

export function SafetySection() {
  return (
    <section id="bezpieczenstwo" className="scroll-mt-24 border-b border-border/60 py-20">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <SectionHeading
            eyebrow="Bezpieczeństwo"
            title="Najpierw kopia, potem zmiana"
            description="Optymalizacja nie może być loterią. Dlatego każdy krok jest odwracalny, zapisany i widoczny w aplikacji."
          />
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {GUARANTEES.map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-success/15 text-success">
                  <Check className="h-3 w-3" />
                </span>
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
        <aside className="self-start rounded-xl border border-border bg-card/70 p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h3 className="text-sm font-semibold">Czego nie robimy</h3>
          </div>
          <ul className="mt-5 space-y-4">
            {NOT_DONE.map((item) => (
              <li key={item} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <X className="h-3 w-3" />
                </span>
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-6 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
            Dane systemowe zostają na Twoim komputerze. Internet jest potrzebny do aktywacji
            licencji oraz do testów sieci, które uruchomisz sam.
          </p>
        </aside>
      </div>
    </section>
  );
}
