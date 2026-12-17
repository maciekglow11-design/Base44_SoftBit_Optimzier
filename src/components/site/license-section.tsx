import { Link } from "@tanstack/react-router";
import { Download, Lock, Monitor, Wifi } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SectionHeading } from "./section-heading";

const LICENSE_POINTS = [
  {
    icon: Lock,
    title: "Logowanie w aplikacji",
    description:
      "Użyj adresu e-mail i hasła ze sklepu SoftBit. Serwer sprawdza zakup i wydaje licencję na ten komputer.",
  },
  {
    icon: Monitor,
    title: "Limit urządzeń",
    description:
      "Licencja obejmuje określoną liczbę komputerów. Zużyte miejsca zwalniasz w panelu konta.",
  },
  {
    icon: Wifi,
    title: "14 dni i 3 dni offline",
    description:
      "Licencja odnawia się przy każdym uruchomieniu. Bez internetu aplikacja pracuje do 3 dni.",
  },
];

export function LicenseSection() {
  return (
    <section id="licencja" className="scroll-mt-24 border-b border-border/60 py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          eyebrow="Licencja"
          title="Licencja na konto, nie na plik"
          description="Kopiowanie instalatora nie przenosi licencji. Dostęp przypisujemy do konta ze sklepu SoftBit i konkretnych urządzeń."
        />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {LICENSE_POINTS.map(({ icon: Icon, title, description }) => (
            <div key={title} className="rounded-xl border border-border bg-card/60 p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <h3 className="mt-4 text-sm font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button asChild>
            <Link to="/aplikacja">Aktywuj w aplikacji</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/pobierz">
              <Download /> Pobierz instalator
            </Link>
          </Button>
          <p className="text-xs text-muted-foreground">Zakup i cennik prowadzi sklep SoftBit.</p>
        </div>
      </div>
    </section>
  );
}
