import { Link } from "@tanstack/react-router";
import { ArrowRight, Download } from "lucide-react";

import { Button } from "@/components/ui/button";

export function CtaBand() {
  return (
    <section className="py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <div className="border-t border-border pt-10">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold leading-tight tracking-tight sm:text-[1.9rem]">
                Find out what's actually running on your PC.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Closed beta 1.2.0. Install it, sign in, and look at the readings before you change a
                single setting.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="h-11 px-5">
                <Link to="/pobierz">
                  <Download /> Download installer
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5">
                <Link to="/aplikacja">
                  Open the app <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
          <p className="mt-8 font-mono text-[11px] text-muted-foreground">
            Windows 10 &amp; 11 · 64-bit · 139 MB · beta build, not code-signed
          </p>
        </div>
      </div>
    </section>
  );
}
