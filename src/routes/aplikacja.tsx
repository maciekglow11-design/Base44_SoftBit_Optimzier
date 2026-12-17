import { createFileRoute } from "@tanstack/react-router";

import { OptimizerApp } from "@/components/optimizer/app-shell";
import { LicenseProvider } from "@/hooks/use-license";

export const Route = createFileRoute("/aplikacja")({
  head: () => ({
    meta: [
      { title: "SoftBit Optimizer — Windows Safety & Performance" },
      {
        name: "description",
        content:
          "Desktop PC optimizer by SoftBit: live system telemetry, adaptive AI autopilot, 184 Windows tweaks, process/startup/service control, frame generation tools and a self-learning performance engine.",
      },
      { property: "og:title", content: "SoftBit Optimizer — Closed Beta" },
      {
        property: "og:description",
        content:
          "Windows optimization toolkit: system detection, tweak library, script builder and cleanup tools.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AppPage,
});

function AppPage() {
  return (
    <LicenseProvider>
      <OptimizerApp />
    </LicenseProvider>
  );
}
