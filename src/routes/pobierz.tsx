import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/softbit-logo.png.asset.json";
import { assembleInstaller, installerAvailable, installerManifest } from "@/lib/installer-download";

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
        content: "Closed beta Windows installer with per-part download verification.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DownloadInstaller,
});

function DownloadInstaller() {
  const [busy, setBusy] = useState(false);
  const [received, setReceived] = useState(0);
  const [message, setMessage] = useState("");
  const [available, setAvailable] = useState<boolean | null>(null);
  const controller = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | null>(null);

  useEffect(
    () => () => {
      controller.current?.abort();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );

  useEffect(() => {
    const current = new AbortController();
    installerAvailable(current.signal).then((ok) => {
      if (!current.signal.aborted) setAvailable(ok);
    });
    return () => current.abort();
  }, []);

  async function download() {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setReceived(0);
    setMessage("");
    try {
      const blob = await assembleInstaller(current.signal, setReceived);
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl.current;
      anchor.download = installerManifest.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setMessage("Installer verified. Your browser is handing the file over now.");
    } catch (error) {
      setMessage(
        current.signal.aborted
          ? "Download cancelled."
          : error instanceof Error
            ? error.message
            : "The download failed. Please try again.",
      );
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }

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
            132.9 MiB · installer with shortcuts and an uninstaller
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={download} disabled={busy || available !== true} className="h-10 px-4">
              <Download />
              {busy
                ? "Downloading…"
                : available === false
                  ? "Installer not in this build"
                  : "Download installer (.exe)"}
            </Button>
            {busy && (
              <Button
                variant="outline"
                onClick={() => controller.current?.abort()}
                className="h-10"
              >
                <X /> Cancel
              </Button>
            )}
          </div>
          {busy && (
            <div className="mt-5">
              <progress
                aria-label="Download progress"
                value={received}
                max={installerManifest.size}
                className="h-2 w-full accent-primary"
              />
              <p className="mt-2 font-mono text-xs text-muted-foreground">
                {Math.floor((received / installerManifest.size) * 100)}%
                {received === installerManifest.size ? " · verifying file…" : ""}
              </p>
            </div>
          )}
          {available === false && (
            <p className="mt-4 text-sm text-muted-foreground">
              This build doesn't contain the 1.2.0 installer files, so there is nothing to download
              yet. The 17 parts belong in public/downloads/softbit-1.2.0 — see "Installer from a
              repository copy" below.
            </p>
          )}
          <p role="status" aria-live="polite" className="mt-4 min-h-12 text-sm">
            {message}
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
          <details className="mt-8 border-t border-border pt-5">
            <summary className="cursor-pointer">Installer from a repository copy</summary>
            <p className="mt-3 text-muted-foreground">
              In a downloaded copy of the repository, open the public/downloads/softbit-1.2.0 folder
              and run Polacz-instalator.cmd. All 17 parts must sit in that same folder. Compare the
              printed SHA256 with the expected value before running the .exe.
            </p>
            <p className="mt-3 break-all font-mono text-xs">SHA256: {installerManifest.sha256}</p>
          </details>
        </section>
      </div>
    </main>
  );
}
