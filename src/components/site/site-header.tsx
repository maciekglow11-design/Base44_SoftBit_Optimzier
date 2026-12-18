import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import logo from "@/assets/softbit-logo.png.asset.json";

const NAV = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#safety", label: "Safety" },
  { href: "#licensing", label: "Licensing" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5">
        <Link to="/" className="flex items-center gap-2.5" aria-label="SoftBit Optimizer — home">
          <img src={logo.url} alt="" className="h-7 w-7 object-contain" />
          <span className="text-sm font-semibold tracking-tight">
            SoftBit <span className="text-primary">Optimizer</span>
          </span>
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-5 text-[13px] lg:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/aplikacja"
            className="hidden text-[13px] text-muted-foreground transition-colors hover:text-foreground sm:block"
          >
            Open the app
          </Link>
          <Button asChild size="sm" className="h-8 px-3">
            <Link to="/pobierz">
              <Download /> Download
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
