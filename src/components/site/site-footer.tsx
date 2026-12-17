import { Link } from "@tanstack/react-router";

import logo from "@/assets/softbit-logo.png.asset.json";

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60 bg-background/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <img src={logo.url} alt="" className="h-8 w-8 object-contain" />
            <span className="text-sm font-semibold tracking-tight">
              SoftBit <span className="text-primary">Optimizer</span>
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
            Zestaw do optymalizacji Windows z odczytami systemu, kopiami zapasowymi i pełnym
            dziennikiem zmian.
          </p>
        </div>
        <nav aria-label="Produkt">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Produkt
          </p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <a
                href="#funkcje"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Funkcje
              </a>
            </li>
            <li>
              <a
                href="#bezpieczenstwo"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Bezpieczeństwo
              </a>
            </li>
            <li>
              <a
                href="#licencja"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Licencja
              </a>
            </li>
            <li>
              <a
                href="#faq"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                FAQ
              </a>
            </li>
          </ul>
        </nav>
        <nav aria-label="Pobieranie">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Pobierz
          </p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link
                to="/pobierz"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Instalator .exe
              </Link>
            </li>
            <li>
              <Link
                to="/aplikacja"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Aplikacja w przeglądarce
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-border/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 SoftBit · Zamknięta beta 1.2.0 · Windows 10/11 (64-bit)</p>
          <p>Instalator bety nie jest podpisany — SmartScreen może ostrzec.</p>
        </div>
      </div>
    </footer>
  );
}
