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

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SoftBit Optimizer — optymalizacja Windows z kopią i cofnięciem" },
      {
        name: "description",
        content:
          "SoftBit Optimizer: telemetria systemu, 184 tweaki dopasowane do sprzętu, profile gier i pełny dziennik zmian. Windows 10/11. Pobierz zamkniętą betę 1.2.0.",
      },
      {
        property: "og:title",
        content: "SoftBit Optimizer — Windows, który działa tak, jak powinien",
      },
      {
        property: "og:description",
        content:
          "Odczyty zamiast obietnic: telemetria, tweaki z kopią zapasową, wykrywanie konfliktów i cofanie zmian jednym kliknięciem.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div lang="pl" className="site-root min-h-screen">
      <SiteHeader />
      <main>
        <Hero />
        <FeatureGrid />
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
