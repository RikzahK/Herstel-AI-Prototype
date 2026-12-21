import { ChevronLeft, ChevronRight, X, BookOpen } from "lucide-react";
import { useT } from "./shared";
import type { Hcai, View } from "./state";
import type { Mode } from "@/lib/hcai";

const STEPS: { t: [string, string]; b: [string, string]; view?: View; mode?: Mode }[] = [
  { t: ["1 · The Toeslagenaffaire", "1 · De Toeslagenaffaire"], b: ["The 2020 parliamentary report “Ongekend onrecht” described severe failures of the rule of law in childcare benefits. This prototype uses illustrative scenarios.", "Het parlementaire rapport “Ongekend onrecht” (2020) beschreef ernstige rechtsstatelijke tekortkomingen bij kinderopvangtoeslag. Dit prototype gebruikt illustratieve scenario’s."] },
  { t: ["2 · The 2019 black box", "2 · De zwarte doos van 2019"], b: ["Switch to Legacy 2019: nationality and postcode are live inputs, every flag freezes benefits and overrides are locked.", "Schakel naar Oud systeem 2019: nationaliteit en postcode zijn invoer, elke markering bevriest de toeslag en overrules zijn geblokkeerd."], view: "A", mode: "2019" },
  { t: ["3 · 2026 HCAI safeguards", "3 · HCAI-waarborgen 2026"], b: ["Back in 2026 mode: proxies purged, scores are advisory, and a person must justify each decision under the Awb.", "Terug in 2026-modus: proxies verwijderd, scores adviserend en een mens motiveert elk besluit volgens de Awb."], view: "A", mode: "2026" },
  { t: ["4 · Citizen recourse", "4 · Rechtsbescherming burger"], b: ["Citizens see a plain explanation, verify their documents and can file a Bezwaar that freezes any reduction.", "Burgers zien een begrijpelijke uitleg, controleren hun documenten en kunnen bezwaar maken dat elke korting bevriest."], view: "B" },
  { t: ["5 · Verify compliance", "5 · Naleving controleren"], b: ["The auditor lab shows the postcode bias map, the Art. 14 oversight panel and a tamper-evident Hash-chained ledger.", "Het auditorlab toont de postcode-biaskaart, de art. 14-panel en een fraudebestendig Hash-chained-logboek."], view: "D" },
];

export function TourBar({ s }: { s: Hcai }) {
  const T = useT();
  if (s.tour === null) return null;
  const i = s.tour, st = STEPS[i];
  if (!st) return null;
  const go = (n: number) => {
    const t = STEPS[n];
    if (!t) return;
    s.setTour(n);
    if (t.view) { s.setView(t.view); s.setEntered(true); }
    if (t.mode && t.mode !== s.mode) s.setMode(t.mode);
  };
  return (
    <div className="border-b-2 border-gold bg-gold-soft">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
        <BookOpen className="h-5 w-5 shrink-0 text-gold" />
        <div className="min-w-0 flex-1"><b className="text-primary">{T(...st.t)}</b> <span className="text-foreground/80">{T(...st.b)}</span></div>
        <div className="flex items-center gap-1">
          {STEPS.map((_, n) => <button key={n} aria-label={T(`Step ${n + 1}`, `Stap ${n + 1}`)} onClick={() => go(n)} className={n === i ? "h-6 w-6 rounded-full bg-primary font-mono text-xs font-bold text-primary-foreground" : "h-6 w-6 rounded-full bg-primary/15 font-mono text-xs font-bold text-primary"}>{n + 1}</button>)}
        </div>
        <button disabled={i === 0} onClick={() => go(i - 1)} className="rounded-md p-1.5 hover:bg-card disabled:opacity-30" aria-label={T("Previous", "Vorige")}><ChevronLeft className="h-4 w-4" /></button>
        {i < STEPS.length - 1
          ? <button onClick={() => go(i + 1)} className="flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">{T("Next", "Volgende")}<ChevronRight className="h-3.5 w-3.5" /></button>
          : <button onClick={() => s.setTour(null)} className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">{T("Finish", "Afronden")}</button>}
        <button onClick={() => s.setTour(null)} aria-label={T("Close tour", "Rondleiding sluiten")} className="rounded-md p-1.5 hover:bg-card"><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
