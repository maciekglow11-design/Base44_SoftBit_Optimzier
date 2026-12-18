import { SectionHeading } from "./section-heading";

type Risk = "safe" | "moderate" | "advanced";

const SAMPLE: { name: string; risk: Risk; admin: boolean; reboot: boolean }[] = [
  { name: "Disable background apps", risk: "safe", admin: false, reboot: false },
  { name: "Disable UI animations & transparency", risk: "safe", admin: false, reboot: false },
  { name: "Instant menus (MenuShowDelay = 0)", risk: "safe", admin: false, reboot: false },
  { name: "Disable startup app delay", risk: "safe", admin: false, reboot: true },
  { name: "Ultimate Performance power plan", risk: "safe", admin: true, reboot: false },
  { name: "Disable SysMain (Superfetch)", risk: "moderate", admin: true, reboot: true },
  { name: "Disable telemetry service (DiagTrack)", risk: "moderate", admin: true, reboot: true },
  { name: "Disable hibernation & fast startup", risk: "moderate", admin: true, reboot: true },
];

const RISK_DOT: Record<Risk, string> = {
  safe: "bg-success",
  moderate: "bg-warning",
  advanced: "bg-destructive",
};

const RISK_TEXT: Record<Risk, string> = {
  safe: "text-success",
  moderate: "text-warning",
  advanced: "text-destructive",
};

export function TweakSample() {
  return (
    <section id="catalog" className="scroll-mt-24 border-b border-border py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            label="02 — From the catalog"
            title="What a tweak entry looks like."
            description="Every entry carries the same fields: what it writes, how risky it is, whether it needs elevation, and whether it needs a restart. Nothing is applied without all four being known."
          />
          <p className="font-mono text-[11px] text-muted-foreground">
            8 of 184 shown · the rest is in the app
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-lg border border-border">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-muted/40 text-[11px] text-muted-foreground">
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Tweak
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Risk
                </th>
                <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">
                  Elevation
                </th>
                <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">
                  Restart
                </th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE.map((tweak) => (
                <tr key={tweak.name} className="border-t border-border/70 text-[13px]">
                  <td className="px-4 py-2.5">{tweak.name}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${RISK_TEXT[tweak.risk]}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${RISK_DOT[tweak.risk]}`} />
                      {tweak.risk}
                    </span>
                  </td>
                  <td className="hidden px-4 py-2.5 font-mono text-[11px] text-muted-foreground sm:table-cell">
                    {tweak.admin ? "UAC" : "—"}
                  </td>
                  <td className="hidden px-4 py-2.5 font-mono text-[11px] text-muted-foreground sm:table-cell">
                    {tweak.reboot ? "yes" : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
          Elevation is requested per tweak, not once for the whole session — a change to your own
          user hive never triggers a UAC prompt.
        </p>
      </div>
    </section>
  );
}
