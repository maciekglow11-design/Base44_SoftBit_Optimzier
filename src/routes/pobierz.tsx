import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/softbit-logo.png.asset.json";
import { installerManifest, installerReleaseUrl } from "@/lib/installer-download";

export const Route = createFileRoute("/pobierz")({
  head: () => ({
    meta: [
      { title: "Download — SoftBit Optimizer 1.2.0" },
      {
        name: "description",
        content:
          "Windows 10 and 11, 64-bit installer for the SoftBit Optimizer 1.2.0 closed beta, with download integrity checks.",
      },
      { property: "og:title", content: "Download SoftBit Optimizer 1.2.0" },
      {
        property: "og:description",
        content: "Closed beta Windows installer with a published SHA256.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DownloadInstaller,
});

function DownloadInstaller() {
  return (
    <main lang="en" className="site-root min-h-screen px-6 py-12 sm:py-20">
      <div className="mx-auto max-w-2xl">
        <div className="mb-12 flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost">
            <Link to="/">
              <ArrowLeft /> Home
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/aplikacja">Open the app</Link>
          </Button>
        </div>
        <img src={logo.url} alt="SoftBit" className="mb-6 h-16 w-16 object-contain" />
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">SoftBit Optimizer</h1>
        <p className="mt-3 font-mono text-sm text-muted-foreground">
          1.2.0 · closed beta · Windows 10 / 11 (64-bit)
        </p>
        <section className="mt-10 border-y border-border py-8">
          <p className="break-all font-mono text-sm">{installerManifest.filename}</p>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {(installerManifest.size / 1024 / 1024).toFixed(1)} MiB · installer with shortcuts and
            an uninstaller
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="h-10 px-4">
              <a href={installerReleaseUrl}>
                <Download /> Download installer (.exe)
              </a>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            The file comes straight from this project's GitHub release. Check the SHA256 below
            against the downloaded file before you run it.
          </p>
        </section>
        <section className="py-8 text-sm leading-relaxed">
          <h2 className="text-base font-semibold">Before you install</h2>
          <p className="mt-3 text-muted-foreground">
            This beta isn't code-signed, so Windows may show a SmartScreen warning. Don't disable
            your antivirus for it. Startup and system-change testing on a real Windows machine is
            still required before a public release.
          </p>
          <p className="mt-3 text-muted-foreground">
            Uninstalling the app does not revert Windows tweaks. Recovery backups stay on the
            machine.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <a href="/downloads/przeczytaj-przed-instalacja.txt" download>
              <FileText /> Read before installing
            </a>
          </Button>
          <p className="mt-6 break-all font-mono text-xs">SHA256: {installerManifest.sha256}</p>
          <details className="mt-6 border-t border-border pt-5">
            <summary className="cursor-pointer">Installer from a repository copy</summary>
            <p className="mt-3 text-muted-foreground">
              In a downloaded copy of the repository, open the public/downloads/softbit-1.2.0 folder
              and run Polacz-instalator.cmd. All 17 parts must sit in that same folder. Compare the
              printed SHA256 with the value above before running the .exe.
            </p>
          </details>
        </section>
      </div>
    </main>
  );
}
