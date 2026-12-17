import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/softbit-logo.png.asset.json";
import { assembleInstaller, installerDirectory, installerManifest } from "@/lib/installer-download";

export const Route = createFileRoute("/pobierz")({
  head: () => ({
    meta: [
      { title: "Pobierz instalator — SoftBit Optimizer 1.2.0" },
      {
        name: "description",
        content: "Instalator zamkniętej bety SoftBit Optimizer 1.2.0 dla Windows 10 i 11, 64-bit.",
      },
      { property: "og:title", content: "Pobierz SoftBit Optimizer 1.2.0" },
      {
        property: "og:description",
        content: "Instalator Windows zamkniętej bety z weryfikacją integralności pobrania.",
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
  const controller = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | null>(null);

  useEffect(
    () => () => {
      controller.current?.abort();
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );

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
      setMessage("Instalator sprawdzony. Plik został przekazany do pobrania przez przeglądarkę.");
    } catch (error) {
      setMessage(
        current.signal.aborted
          ? "Pobieranie anulowane."
          : error instanceof Error
            ? error.message
            : "Pobieranie nie powiodło się. Spróbuj ponownie.",
      );
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }

  return (
    <main
      lang="pl"
      className="optimizer-root min-h-screen bg-background px-6 py-12 text-foreground sm:py-20"
    >
      <div className="mx-auto max-w-2xl">
        <div className="mb-12 flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost">
            <Link to="/">
              <ArrowLeft /> Strona główna
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/aplikacja">Otwórz aplikację</Link>
          </Button>
        </div>
        <img src={logo.url} alt="SoftBit" className="mb-6 h-20 w-20 object-contain" />
        <h1 className="text-3xl font-semibold sm:text-4xl">SoftBit Optimizer</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          1.2.0 · Zamknięta beta · Windows 10 / 11 (64-bit)
        </p>
        <section className="mt-10 border-y border-border py-8">
          <p className="break-all text-sm">{installerManifest.filename}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            132,9 MiB · Instalator ze skrótami i deinstalatorem
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={download} disabled={busy}>
              <Download />
              {busy ? "Pobieranie…" : "Pobierz instalator .exe"}
            </Button>
            {busy && (
              <Button variant="outline" onClick={() => controller.current?.abort()}>
                <X /> Anuluj
              </Button>
            )}
          </div>
          {busy && (
            <div className="mt-5">
              <progress
                aria-label="Postęp pobierania"
                value={received}
                max={installerManifest.size}
                className="h-3 w-full accent-primary"
              />
              <p className="mt-2 text-sm text-muted-foreground">
                {Math.floor((received / installerManifest.size) * 100)}%
                {received === installerManifest.size ? " · Sprawdzanie pliku…" : ""}
              </p>
            </div>
          )}
          <p role="status" aria-live="polite" className="mt-4 min-h-12 text-sm">
            {message}
          </p>
        </section>
        <section className="py-8 text-sm leading-relaxed">
          <h2 className="text-lg font-semibold">Przed instalacją</h2>
          <p className="mt-3 text-muted-foreground">
            Ta beta nie ma podpisu wydawcy. Windows może wyświetlić ostrzeżenie. Nie wyłączaj
            antywirusa. Testy uruchomienia i zmian systemowych na prawdziwym Windowsie nadal są
            wymagane przed publiczną premierą.
          </p>
          <p className="mt-3 text-muted-foreground">
            Odinstalowanie aplikacji nie cofa zmian w Windowsie. Kopie odzyskiwania pozostają na
            komputerze.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <a href={installerDirectory + "Przeczytaj-przed-instalacja.txt"} download>
              <FileText /> Przeczytaj przed instalacją
            </a>
          </Button>
          <details className="mt-8 border-t border-border pt-5">
            <summary className="cursor-pointer">Instalator z kopii repozytorium</summary>
            <p className="mt-3 text-muted-foreground">
              W pobranej kopii repozytorium otwórz folder public/downloads/softbit-1.2.0 i uruchom
              Polacz-instalator.cmd. Wszystkie 17 części musi znajdować się w tym samym folderze.
              Porównaj wyświetloną sumę SHA256 z oczekiwaną przed uruchomieniem pliku .exe.
            </p>
            <p className="mt-3 break-all font-mono text-xs">SHA256: {installerManifest.sha256}</p>
          </details>
        </section>
      </div>
    </main>
  );
}
