import { createFileRoute } from "@tanstack/react-router";

import { CtaBand } from "@/components/site/cta-band";
import { FaqSection } from "@/components/site/faq-section";
import { FeatureGrid } from "@/components/site/feature-grid";
import { Hero } from "@/components/site/hero";
import { HowItWorks } from "@/components/site/how-it-works";
import { LicenseSection } from "@/components/site/license-section";
import { SafetySection } from "@/components/site/safety-section";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { TweakSample } from "@/components/site/tweak-sample";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SoftBit Optimizer — Windows tuning with a backup and an undo" },
      {
        name: "description",
        content:
          "SoftBit Optimizer reads your hardware, proposes 184 tweaks that fit it, and saves the previous state before changing anything. Windows 10/11. Closed beta 1.2.0.",
      },
      { property: "og:title", content: "SoftBit Optimizer — Windows tuning that keeps receipts" },
      {
        property: "og:description",
        content:
          "Readings instead of promises: live telemetry, tweaks with snapshots, conflict detection and one-click revert.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div lang="en" className="site-root min-h-screen">
      <SiteHeader />
      <main>
        <Hero />
        <FeatureGrid />
        <TweakSample />
        <HowItWorks />
        <SafetySection />
        <LicenseSection />
        <FaqSection />
        <CtaBand />
      </main>
      <SiteFooter />
    </div>
  );
}
