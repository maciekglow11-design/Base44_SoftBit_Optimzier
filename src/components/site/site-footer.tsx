import { Link } from "@tanstack/react-router";

import logo from "@/assets/softbit-logo.png.asset.json";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <img src={logo.url} alt="" className="h-7 w-7 object-contain" />
            <span className="text-sm font-semibold tracking-tight">
              SoftBit <span className="text-primary">Optimizer</span>
            </span>
          </div>
          <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
            A Windows tuning utility with system readings, snapshots and a full change log. Built
            for people who want to know what was changed.
          </p>
        </div>
        <nav aria-label="Product">
          <p className="font-mono text-[11px] text-muted-foreground">Product</p>
          <ul className="mt-3.5 space-y-2.5 text-[13px]">
            <li>
              <a
                href="#features"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Features
              </a>
            </li>
            <li>
              <a
                href="#safety"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Safety
              </a>
            </li>
            <li>
              <a
                href="#licensing"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Licensing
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
        <nav aria-label="Download">
          <p className="font-mono text-[11px] text-muted-foreground">Download</p>
          <ul className="mt-3.5 space-y-2.5 text-[13px]">
            <li>
              <Link
                to="/pobierz"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                Installer (.exe)
              </Link>
            </li>
            <li>
              <Link
                to="/aplikacja"
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                App in the browser
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 font-mono text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 SoftBit · closed beta 1.2.0 · Windows 10/11 (64-bit)</p>
          <p>The beta installer isn't code-signed — SmartScreen may warn.</p>
        </div>
      </div>
    </footer>
  );
}
