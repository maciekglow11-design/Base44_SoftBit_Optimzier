import { Link } from "@tanstack/react-router";
import { ArrowRight, Download } from "lucide-react";

import { Button } from "@/components/ui/button";

export function CtaBand() {
  return (
    <section className="py-20">
      <div className="mx-auto max-w-6xl px-5">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-12 text-center sm:px-12">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[32rem] -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative">
            <h2 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
              Sprawdź, co naprawdę siedzi w Twoim Windowsie.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Zamknięta beta 1.2.0. Pobierz instalator, aktywuj konto i zobacz odczyty swojego
              komputera — z możliwością cofnięcia każdej zmiany.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg">
                <Link to="/pobierz">
                  <Download /> Pobierz instalator
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/aplikacja">
                  Otwórz aplikację <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
