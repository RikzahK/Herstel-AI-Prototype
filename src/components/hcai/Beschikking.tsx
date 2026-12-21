import { Printer } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { REC, letterAllowed, caseName, abstains, contrib, legacyLabel, band, score, scoreSumText, type CaseRec, type Decision , STATUS } from "@/lib/hcai";
import logo from "@/assets/dienst-toeslagen-logo.png.asset.json";
import { Btn, QR, Stamp, useLang, useT } from "./shared";

function Barcode({ seed }: { seed: string }) {
  const bars = Array.from({ length: 60 }, (_, i) => ((seed.charCodeAt(i % seed.length) * (i + 7)) % 4) + 1);
  let x = 0;
  return (
    <svg viewBox="0 0 220 34" className="h-9 w-56" aria-label="barcode">
      {bars.map((w, i) => { const r = i % 2 === 0 ? <rect key={i} x={x} y="0" width={w * 0.9} height="28" className="fill-foreground" /> : null; x += w * 0.9; return r; })}
      <text x="0" y="34" fontSize="6" className="fill-foreground font-mono">{seed}</text>
    </svg>
  );
}

/** A4-style ministerial decision letter (Beschikking) with Bezwaar rights. */
export function Beschikking({ open, onOpenChange, id, c, d }: { open: boolean; onOpenChange: (o: boolean) => void; id: string; c: CaseRec; d: Decision }) {
  const T = useT(), lang = useLang();
  const today = new Date().toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
  const noScore = d.noScore ?? abstains(c.f, "2026");
  const ref = `DT/${id}/2026/${noScore ? "0000" : Math.round(d.s * 1000).toString().padStart(4, "0")}`;
  const label = REC.find((x) => x[0] === d.choice);
  if (!label || !letterAllowed(d)) return null;
  const yearly = d.choice === "approve" ? c.amt * 12 : 0;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto bg-muted p-6">
        <DialogTitle className="sr-only">Beschikking {id}</DialogTitle>
        <article className="relative mx-auto aspect-[1/1.414] w-full overflow-hidden bg-card px-10 py-8 font-serif text-[13px] leading-relaxed text-foreground shadow-2xl">
          <img src={logo.url} alt="Dienst Toeslagen — Ministerie van Financiën" className="pointer-events-none absolute -right-20 top-1/3 w-[520px] opacity-[0.05] mix-blend-multiply" />
          <div className="flex justify-center"><img src={logo.url} alt="Dienst Toeslagen — Ministerie van Financiën" className="h-24" /></div>
          <div className="mt-6 flex justify-between gap-6">
            <div className="font-sans text-xs">
              <div className="text-muted-foreground">{T("Return address", "Retouradres")}: Postbus 2400, 2500 CL Den Haag</div>
              <div className="mt-3 font-semibold">{T("To", "Aan")}: {caseName(c, lang)}</div>
              <div>{T("Dossier", "Dossier")} CASE #{id}</div>
            </div>
            <dl data-status={STATUS[d.choice][0]} className="w-48 shrink-0 space-y-1 text-right font-sans text-xs">
              {[[T("Date", "Datum"), today], [T("Our reference", "Ons kenmerk"), ref], [T("Status", "Status"), T(STATUS[d.choice][0], STATUS[d.choice][1])], [T("Subject", "Onderwerp"), T("Childcare allowance 2026", "Kinderopvangtoeslag 2026")], ["Awb", "art. 3:46, 6:7"]].map(([k, v]) => (
                <div key={k}><dt className="font-bold text-primary">{k}</dt><dd className="font-mono tabular-nums">{v}</dd></div>
              ))}
            </dl>
          </div>
          <h2 className="mt-6 font-sans text-lg font-bold text-primary">{T("Decision (Beschikking)", "Beschikking")}</h2>
          <p className="mt-2">{T("Dear applicant, after a human review of your file we have decided:", "Geachte aanvrager, na menselijke beoordeling van uw dossier hebben wij besloten:")} <b>{T(label[1], label[2])}</b>.</p>
          <table className="mt-3 w-full font-sans text-xs">
            <tbody className="[&_td]:border-b [&_td]:py-1.5">
              <tr><td>{T("Monthly allowance", "Maandbedrag")}</td><td className="text-right font-mono tabular-nums">€ {c.amt.toFixed(2)}</td></tr>
              <tr><td>{T("Annual amount granted", "Toegekend jaarbedrag")}</td><td className="text-right font-mono tabular-nums">{d.choice === "approve" || d.choice === "reject" ? `€ ${yearly.toFixed(2)}` : T("Not yet determined (no final decision)", "Nog niet vastgesteld (geen eindbesluit)")}</td></tr>
              <tr><td>{T("Recovery / repayment", "Terugvordering")}</td><td className="text-right font-mono tabular-nums">€ 0.00</td></tr>
            </tbody>
          </table>
          <p className="mt-3"><b>{T("Reasoning", "Motivering")}:</b> “{d.reason}”</p>
          {d.choice === "info" && <p className="mt-2">{T("Holding your case to request missing evidence is not a rejection, proof of fraud or an adverse final decision.", "Aanhouden om ontbrekend bewijs op te vragen is geen afwijzing, geen bewijs van fraude en geen nadelig eindbesluit.")}</p>}
          <div className="mt-4 rounded border-l-4 border-gold bg-gold-soft p-3 font-sans text-xs">
            <b>{T("Do you disagree? Object within 6 weeks.", "Bent u het niet eens? Maak binnen 6 weken bezwaar.")}</b> {T("Under Art. 6:7 Awb you may file a Bezwaar within six weeks of the date of this letter, free of charge, via Mijn Toeslagen. Filing freezes any reduction (simulated protection in this prototype, not an automatic legal suspension).", "Op grond van art. 6:7 Awb kunt u binnen zes weken na de datum van deze brief kosteloos bezwaar maken via Mijn Toeslagen. Bezwaar bevriest elke korting (gesimuleerde bescherming in dit prototype, geen automatische wettelijke opschorting).")}
          </div>
          <div className="absolute inset-x-10 bottom-6 flex items-end justify-between">
            <Barcode seed={ref} />
            <Stamp tone="gold" className="text-xs">{T("Human decision", "Menselijk besluit")}<br />{today}</Stamp>
            <QR seed={ref} size={56} />
          </div>
        </article>
        <div className="mt-3 flex justify-between font-sans text-xs text-muted-foreground">
          <span>{T("Illustrative letter for academic research. Not a real decision.", "Illustratieve brief voor academisch onderzoek. Geen echt besluit.")}</span>
          <Btn variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />{T("Print", "Afdrukken")}</Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Reconstruction of the 2019 automated notice: no human-review, GDPR Art. 22 or identity-blind claims, because none applied. */
export function LegacyNotice({ open, onOpenChange, id, c }: { open: boolean; onOpenChange: (o: boolean) => void; id: string; c: CaseRec }) {
  const T = useT(), lang = useLang();
  const ctx = { mode: "2019" as const, presumption: false, grp: c.grp }, sc = score(c.f, ctx), flagged = band(sc) >= 1;
  const ref = `BD/${id}/2019`;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto bg-muted p-3 sm:p-6">
        <DialogTitle className="sr-only">{T("2019 automated notice", "Geautomatiseerde kennisgeving 2019")} {id}</DialogTitle>
        <article data-letter="2019" className="relative mx-auto w-full overflow-hidden bg-card px-5 py-6 font-serif text-[13px] leading-relaxed text-foreground shadow-2xl sm:px-10 sm:py-8">
          <div className="flex justify-center"><img src={logo.url} alt="Dienst Toeslagen — Ministerie van Financiën" className="h-20" /></div>
          <div className="mt-6 flex flex-wrap justify-between gap-6">
            <div className="font-sans text-xs">
              <div className="text-muted-foreground">{T("Return address", "Retouradres")}: Postbus 2400, 2500 CL Den Haag</div>
              <div className="mt-3 font-semibold">{T("To", "Aan")}: {caseName(c, lang)}</div>
              <div>{T("Dossier", "Dossier")} CASE #{id}</div>
            </div>
            <dl className="w-48 shrink-0 space-y-1 font-sans text-xs sm:text-right">
              {[[T("Year", "Jaar"), T("2019 (reconstruction)", "2019 (reconstructie)")], [T("Reference", "Kenmerk"), ref], [T("Status", "Status"), legacyLabel(sc, lang)], [T("Subject", "Onderwerp"), T("Childcare allowance 2019", "Kinderopvangtoeslag 2019")]].map(([k, v]) => (
                <div key={k}><dt className="font-bold text-primary">{k}</dt><dd className="font-mono tabular-nums">{v}</dd></div>
              ))}
            </dl>
          </div>
          <h2 className="mt-6 font-sans text-lg font-bold text-primary">{T("Automated notice (2019 system)", "Geautomatiseerde kennisgeving (systeem 2019)")}</h2>
          <p className="mt-2">{flagged
            ? T("Your childcare allowance has been stopped with immediate effect. The advance payments you received are being recovered in full.", "Uw kinderopvangtoeslag is per direct stopgezet. De voorschotten die u heeft ontvangen worden volledig teruggevorderd.")
            : T("Your childcare allowance continues. Your file was not reviewed.", "Uw kinderopvangtoeslag loopt door. Uw dossier is niet beoordeeld.")}</p>
          <table className="mt-3 w-full font-sans text-xs">
            <tbody className="[&_td]:border-b [&_td]:py-1.5">
              <tr><td>{T("Monthly allowance", "Maandbedrag")}</td><td className="text-right font-mono tabular-nums">€ {c.amt.toFixed(2)}</td></tr>
              <tr><td>{T("Outcome", "Uitkomst")}</td><td className="text-right font-semibold">{legacyLabel(sc, lang)}</td></tr>
              <tr><td>{T("Recovery / repayment", "Terugvordering")}</td><td className="text-right">{flagged ? T("All advances paid (no amount calculated in this prototype)", "Alle betaalde voorschotten (geen bedrag berekend in dit prototype)") : T("None", "Geen")}</td></tr>
            </tbody>
          </table>
          <p className="mt-3 text-xs">{T("In this reconstruction the notice states no reasons, no person reviewed the file before the outcome took effect, and nationality and postcode were model inputs. Suspension and recovery are simulated behaviour in this academic reconstruction.", "In deze reconstructie noemt de kennisgeving geen redenen, heeft geen mens het dossier beoordeeld voordat de uitkomst inging, en waren nationaliteit en postcode invoer van het model. Stopzetting en terugvordering zijn gesimuleerd in deze academische reconstructie.")}</p>
          <div className="mt-6 flex items-end justify-between gap-3">
            <Barcode seed={ref} />
            <Stamp tone="destructive" className="text-xs">{T("Automated", "Geautomatiseerd")}<br />{T("no human review", "geen menselijke beoordeling")}</Stamp>
          </div>
        </article>
        <div className="mt-3 flex flex-wrap justify-between gap-2 font-sans text-xs text-muted-foreground">
          <span>{T("Illustrative reconstruction for academic research. Not a real letter or decision.", "Illustratieve reconstructie voor academisch onderzoek. Geen echte brief of echt besluit.")}</span>
          <Btn variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" />{T("Print", "Afdrukken")}</Btn>
        </div>
      </DialogContent>
    </Dialog>
  );
}
