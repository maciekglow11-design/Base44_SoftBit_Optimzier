import {
  Activity,
  Brain,
  Cpu,
  Gamepad2,
  Gauge,
  ListChecks,
  SlidersHorizontal,
  TriangleAlert,
  Undo2,
} from "lucide-react";

import { SectionHeading } from "./section-heading";

const FEATURES = [
  {
    icon: Activity,
    title: "Telemetria na żywo",
    description:
      "CPU, RAM, dysk, sieć i bateria czytane z systemu. Wynik zdrowia pokazuje, co jest w normie, a co wymaga uwagi.",
  },
  {
    icon: Brain,
    title: "Autopilot",
    description:
      "Dobiera zmiany do wykrytego sprzętu i poziomu ryzyka. Ty zatwierdzasz — aplikacja nie działa po cichu.",
  },
  {
    icon: SlidersHorizontal,
    title: "Biblioteka 184 tweaków",
    description:
      "Bezpieczne ustawienia, optymalizacje sieci i opcje zaawansowane — każda z opisem i oznaczeniem ryzyka.",
  },
  {
    icon: Cpu,
    title: "Dopasowanie do sprzętu",
    description:
      "Tweaki dla NVIDIA i AMD oraz wymagania sprzętowe są ukrywane, gdy nie pasują do Twojego komputera.",
  },
  {
    icon: TriangleAlert,
    title: "Wykrywanie konfliktów",
    description:
      "Gdy dwie zmiany dotykają tego samego klucza rejestru, zobaczysz ostrzeżenie, zanim cokolwiek zastosujesz.",
  },
  {
    icon: Gamepad2,
    title: "Profile gier",
    description:
      "11 gotowych zestawów dla popularnych tytułów — zaznaczają konkretne tweaki zamiast zmieniać wszystko naraz.",
  },
  {
    icon: ListChecks,
    title: "Procesy, usługi, autostart",
    description:
      "Podgląd tego, co startuje razem z Windows, z diagnostyką: zostaw czy wyłącz — bez zgadywania.",
  },
  {
    icon: Gauge,
    title: "Przed / po",
    description:
      "Zapisz odczyt przed zmianami i porównaj go później na tych samych liczbach. Bez wymyślonych punktów.",
  },
  {
    icon: Undo2,
    title: "Dziennik i cofanie",
    description:
      "Każda zmiana trafia do dziennika z kopią poprzedniego stanu. Cofasz ją jednym kliknięciem.",
  },
];

export function FeatureGrid() {
  return (
    <section id="funkcje" className="scroll-mt-24 border-b border-border/60 py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          eyebrow="Funkcje"
          title="Wszystko, co potrzebne, żeby posprzątać Windows"
          description="Od odczytu telemetrii po cofnięcie zmiany — w jednym miejscu, bez ukrytych skryptów i bez ręcznego grzebania w rejestrze."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-border bg-card/60 p-5 transition-colors hover:border-primary/40 hover:bg-card"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <h3 className="mt-4 text-sm font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
