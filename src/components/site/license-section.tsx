import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SectionHeading } from "./section-heading";

const LICENSE_POINTS = [
  {
    number: "01",
    title: "Sign in, not a serial",
    description:
      "Use the email and password from your SoftBit store account. The server checks the purchase and issues a lease for this machine.",
  },
  {
    number: "02",
    title: "Seats, not copies",
    description:
      "Your account covers a set number of PCs. Free a seat from the account page when you move to a new machine — no support ticket.",
  },
  {
    number: "03",
    title: "Works offline",
    description:
      "The lease renews on every launch and lasts 14 days. Without a connection the app keeps running for 3 days.",
  },
];

export function LicenseSection() {
  return (
    <section id="licensing" className="scroll-mt-24 border-b border-border py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHeading
          label="05 — Licensing"
          title="A license tied to your account, not a file."
          description="Copying the installer doesn't copy the license. Activation issues a lease bound to the machine, so a shared download stops working on the second PC."
        />
        <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0">
          {LICENSE_POINTS.map((point, index) => (
            <div
              key={point.number}
              className={
                index === 0
                  ? "border-t border-border pt-5 md:pr-8"
                  : "border-t border-border pt-5 md:border-l md:border-border/70 md:pl-8 md:pr-8 md:last:pr-0"
              }
            >
              <span className="font-mono text-[11px] text-primary">{point.number}</span>
              <h3 className="mt-2 text-base font-medium">{point.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {point.description}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Button asChild>
            <Link to="/aplikacja">Activate in the app</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/pobierz">
              <Download /> Download installer
            </Link>
          </Button>
          <p className="font-mono text-[11px] text-muted-foreground">
            Pricing and checkout live in the SoftBit store
          </p>
        </div>
      </div>
    </section>
  );
}
