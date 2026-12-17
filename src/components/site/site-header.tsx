import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import logo from "@/assets/softbit-logo.png.asset.json";

const NAV = [
  { href: "#funkcje", label: "Funkcje" },
  { href: "#jak-to-dziala", label: "Jak to działa" },
  { href: "#bezpieczenstwo", label: "Bezpieczeństwo" },
  { href: "#licencja", label: "Licencja" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link
          to="/"
          className="flex items-center gap-2.5"
          aria-label="SoftBit Optimizer — strona główna"
        >
          <img src={logo.url} alt="" className="h-8 w-8 object-contain" />
          <span className="text-sm font-semibold tracking-tight">
            SoftBit <span className="text-primary">Optimizer</span>
          </span>
        </Link>
        <nav
          aria-label="Sekcje strony"
          className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex"
        >
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors hover:text-foreground">
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/aplikacja">Otwórz aplikację</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/pobierz">
              <Download /> Pobierz betę
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
