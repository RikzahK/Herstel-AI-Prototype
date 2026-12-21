import { mlAdvisory } from "@/lib/ml";
import { CheckCircle2, FileText, Fingerprint, Gavel, ShieldCheck, Snowflake, Upload, Clock, Phone } from "lucide-react";
import { BN, REC, caseName, abstains, completenessText, band, contrib, shapText, legacyLabel, rawScore, score, scoreSumText, uncertainty } from "@/lib/hcai";
import { cn } from "@/lib/utils";
import { Avatar, Btn, Card, CardTitle, Crest, DocPreview, Pill, QR, Stamp, bandText, useLang, useT } from "./shared";
import type { Hcai } from "./state";
import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { UPLOAD_TYPES, uploadError } from "@/lib/hcai";
import { DocViewer, type DocInfo } from "./DocViewer";
import { BezwaarWizard } from "./BezwaarWizard";
import { CitizenMlCard } from "./MlPanels";
import tax from "@/assets/loonaangifte.png.asset.json";
import contract from "@/assets/kinderopvang_contract.webp.asset.json";
import payroll from "@/assets/salarisstrook.png.asset.json";

/** In-memory only: file contents are never persisted or sent anywhere. */
const uploadedUrls = new Map<string, string>();
export function CitizenView({ s }: { s: Hcai }) {
  const T = useT(), lang = useLang(), L = lang === "nl" ? 1 : 0;
  const id = s.cid, c = s.cases[id]!, sc = score(c.f, s.ctx(id)), b = band(sc), d = s.dec[id];
  const abst0 = abstains(c.f, s.mode);
  // Baseline first, then every factor that adds to the score, so the list adds up to the total shown.
  const all = contrib(c.f, lang, s.ctx(id));
  const co = abst0 ? all.slice(1).filter((x) => x.v > 0) : [all[0]!, ...all.slice(1).sort((a, z) => z.v - a.v)];
  const ld = all;
  const sumLine = `${T("Total", "Totaal")}: ${scoreSumText(c.f, lang, s.ctx(id))}`;
  const [doc, setDoc] = useState<DocInfo | null>(null);
  const docs: DocInfo[] = [
    { title: T("Loonaangifte / income tax", "Loonaangifte / inkomstenbelasting"), file: "aangifte_2025.pdf", fields: [[T("Dossier", "Dossier"), "CASE #" + id], [T("Tax year", "Belastingjaar"), "2025"], [T("Taxable income", "Belastbaar inkomen"), "€ 31.480"], [T("Filed on", "Ingediend op"), "28-03-2026"]] },
    { title: T("Childcare contract", "Kinderopvangcontract"), file: "contract_kdv.pdf", fields: [[T("Provider LRK no.", "LRK-nummer"), "184 552 907"], [T("Hours / month", "Uren / maand"), "96"], [T("Hourly rate", "Uurtarief"), "€ 9,12"], [T("Start date", "Ingangsdatum"), "01-01-2026"]] },
    { title: T("Payslip", "Loonstrook"), file: "loonstrook.pdf", fields: [[T("Period", "Periode"), "02-2026"], [T("Gross salary", "Brutoloon"), "€ 2.640,00"], [T("Net salary (synthetic)", "Nettoloon (synthetisch)"), "€ 2.150,00"], [T("Employer", "Werkgever"), "Gemeente (fictief)"], [T("Payroll tax no.", "Loonheffingennr."), "8123.45.678.L01"]] },
  ];
  const picker = useRef<HTMLInputElement>(null);
  const [fileErr, setFileErr] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const sent = c.upload, url = uploadedUrls.get(`${s.mode}:${id}`);
  const pick = (file: File) => {
    const bad = uploadError(file);
    setFileErr(bad === "type" ? T("Unsupported file type. Choose a PDF, PNG, JPEG or WebP file.", "Niet-ondersteund bestandstype. Kies een PDF-, PNG-, JPEG- of WebP-bestand.")
      : bad ? T("The file must be larger than 0 bytes and at most 2.8 MB.", "Het bestand moet groter dan 0 bytes en maximaal 2,8 MB zijn.") : "");
    if (bad) return;
    uploadedUrls.set(`${s.mode}:${id}`, URL.createObjectURL(file));
    s.upload(file);
  };
  const legacy = s.mode === "2019", abst = abstains(c.f, s.mode);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <DocViewer doc={doc} onClose={() => setDoc(null)} />
      <Dialog open={showUpload && !!sent} onOpenChange={setShowUpload}>
        <DialogContent className="max-w-3xl">
          <DialogTitle className="break-all">{sent?.name}</DialogTitle>
          {!url ? <p className="text-sm">{T("The file contents are not kept after a page reload in this prototype. Only the file name and size are recorded.", "De inhoud van het bestand wordt na herladen niet bewaard in dit prototype. Alleen de naam en grootte zijn vastgelegd.")}</p>
            : sent?.type === "application/pdf" ? <iframe title={sent.name} src={url} className="h-[70vh] w-full" />
            : <img src={url} alt={sent?.name} className="max-h-[70vh] w-full object-contain" />}
        </DialogContent>
      </Dialog>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Avatar id={id} size="lg" />
          <div>
            <div className="flex items-center gap-2 text-lg font-bold"><Fingerprint className="h-5 w-5 text-accent" />{T("Mijn Toeslagen: logged in with DigiD", "Mijn Toeslagen: ingelogd met DigiD")}</div>
            <div className="text-sm text-muted-foreground">{caseName(c, lang)} · DigiD ****{id.slice(-2)}</div>
          </div>
        </div>
        <label className="text-sm">{T("Demo as case", "Demo als zaak")}{" "}
          <select className="rounded-lg border bg-card px-2 py-1.5" value={id} onChange={(e) => s.setCid(e.target.value)}>
            {Object.keys(s.cases).map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
      </Card>

      <Card className="relative overflow-hidden sm:pr-32">
        <Crest size={220} className="pointer-events-none absolute -right-6 top-6 opacity-[0.06]" />
        <div className="absolute right-5 top-5 flex flex-col items-end gap-2"><Stamp tone="gold">{T("Official receipt", "Officieel bewijs")}</Stamp><QR seed={id + "rcpt"} size={44} /></div>
        {legacy ? (
          <>
            <CardTitle icon={FileText}>{T("Automated risk notice (2019 system)", "Geautomatiseerde risicomelding (systeem 2019)")}</CardTitle>
            <div className="mb-3"><Stamp tone="destructive">{T("Automated benefit freeze", "Automatische toeslagstop")}</Stamp></div>
            <p className="text-sm">{T("Risk score", "Risicoscore")}: <b className={`font-mono tabular-nums ${b === 0 ? "" : "text-destructive"}`}>{sc.toFixed(2)} ({legacyLabel(sc, lang)})</b>. {b === 0 ? T("The automated risk-scoring algorithm did not flag your file; your childcare allowance continues without human review.", "Het geautomatiseerde risicoalgoritme heeft uw dossier niet gemarkeerd; uw kinderopvangtoeslag loopt door zonder menselijke beoordeling.") : T("An automated risk-scoring algorithm flagged your file and suspended your childcare allowance immediately without prior human review.", "Een geautomatiseerd risicoalgoritme heeft uw dossier gemarkeerd en uw kinderopvangtoeslag direct stopgezet zonder voorafgaande menselijke beoordeling.")}</p>
            <div className="mt-4 text-sm font-semibold">{T("Active drivers", "Actieve factoren")}</div>
            <ul className="ml-5 mt-1 list-disc font-mono text-sm tabular-nums">
              {ld.map((x, i) => <li key={x.k} className={x.legacy ? "font-bold text-destructive" : undefined}>{x.k} ({shapText(x.v)})</li>)}
            </ul>
            <p className="mt-1 font-mono text-sm font-semibold tabular-nums">{sumLine}</p>
            {rawScore(c.f, s.ctx(id)) > 1 && <p className="text-xs">{T("Scores cannot exceed 1.00, so the sum is capped.", "Scores kunnen niet hoger zijn dan 1,00; de som is daarom afgetopt.")}</p>}
            <div className="mt-4 rounded-lg border border-destructive/50 bg-destructive-soft p-3 text-sm font-bold text-destructive">{T("Proxy and nationality profiling active (2019 demonstration model)", "Proxy- en nationaliteitsprofilering actief (demonstratiemodel 2019)")}</div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm"><b>{T("Human review status", "Status menselijke beoordeling")}:</b>
              <Pill tone={2}>{T("Human review bypassed — automated freeze", "Menselijke beoordeling overgeslagen — automatische stop")}</Pill></div>
            <p className="mt-3 text-xs text-muted-foreground">{T("Demonstration figures for academic research.", "Demonstratiecijfers voor academisch onderzoek.")}</p>
          </>
        ) : (<>
        <CardTitle icon={FileText}>{T("Explanation receipt (GDPR Arts. 15(1)(h) and 22)", "Uitlegbewijs (AVG art. 15(1)(h) en 22)")}</CardTitle>
        {abst ? <p className="text-sm"><b>{T("No AI score was issued because evidence is missing or the estimate is uncertain.", "Er is geen AI-score afgegeven omdat bewijs ontbreekt of de schatting onzeker is.")}</b> {T("A trained caseworker makes every decision, and cannot approve or reject your application until the missing evidence has been supplied.", "Een opgeleide medewerker neemt elk besluit, en kan uw aanvraag pas toekennen of afwijzen als het ontbrekende bewijs is aangeleverd.")}</p>
        : <p className="text-sm">{T("A computer program gave your application a score of", "Een computerprogramma gaf uw aanvraag een score van")}{" "}
          <b className={bandText[b]}>{`${(mlAdvisory(c.f, s.ctx(id)).prediction.p * 100).toFixed(1)}% (${T("90% range", "90%-bereik")} ${(mlAdvisory(c.f, s.ctx(id)).prediction.lo * 100).toFixed(1)}%–${(mlAdvisory(c.f, s.ctx(id)).prediction.hi * 100).toFixed(1)}%, ${BN[b]?.[L] ?? ""})`}</b>. {T("The score is only advice. It never stops your allowance by itself. A trained caseworker makes every decision.", "De score is alleen advies. Hij stopt uw toeslag nooit zelf. Een opgeleide medewerker neemt elk besluit.")}</p>}
        <div className="mt-4 text-sm font-semibold">{abst ? T("Points in your file the caseworker will look at", "Punten in uw dossier waar de medewerker naar kijkt") : T("How the score is built up", "Hoe de score is opgebouwd")}</div>
        <ul className="ml-5 mt-1 list-disc text-sm">
          {co.length ? co.map((x, i) => <li key={x.k}>{x.k}{!abst && ` (SHAP ${shapText(x.v)} log-odds)`}</li>) : <li>{T("Nothing unusual was found.", "Er is niets bijzonders gevonden.")}</li>}
        </ul>
        {!abst && <p className="mt-1 font-mono text-sm font-semibold tabular-nums">{sumLine}</p>}
        <div className="mt-4 rounded-lg border border-success/40 bg-success-soft p-3 text-sm text-success"><ShieldCheck className="mr-1 inline h-4 w-4 align-[-3px]" />{T("Your nationality, second nationality and origin are never used.", "Uw nationaliteit, tweede nationaliteit en afkomst worden nooit gebruikt.")}</div>
        <div className="mt-4 flex items-center gap-2 text-sm">
          <b>{T("Human review status", "Status menselijke beoordeling")}:</b>
          {d ? <Pill tone={0}><CheckCircle2 className="h-3 w-3" />{T("Decided by a caseworker: ", "Beslist door medewerker: ")}{T(...(REC.find((x) => x[0] === d.choice)!.slice(1) as [string, string]))}</Pill>
            : <Pill tone="neutral"><Clock className="h-3 w-3" />{T("Waiting for a trained caseworker (Mandatory HITL)", "Wacht op een opgeleide medewerker (verplichte HITL)")}</Pill>}
        </div>
        </>)}
      </Card>

      {!legacy && <CitizenMlCard s={s} id={id} c={c} />}

      {legacy ? (
        <Card className="border-destructive/50 bg-destructive-soft text-destructive">
          <CardTitle icon={Gavel}>{T("No accessible recourse in the 2019 system", "Geen toegankelijke rechtsbescherming in het systeem van 2019")}</CardTitle>
          <ul className="ml-5 list-disc space-y-2 text-sm">
            <li>{T("No plain-language explanation.", "Geen uitleg in begrijpelijke taal.")}</li>
            <li>{T("No counterfactual advice.", "Geen advies over wat de uitkomst zou veranderen.")}</li>
            <li>{T("No call-back.", "Geen terugbelmogelijkheid.")}</li>
            <li>{T("No accessible appeal path.", "Geen toegankelijke bezwaarprocedure.")}</li>
            <li>{T("Recovery already started (simulated).", "Terugvordering is al gestart (gesimuleerd).")}</li>
            <li>{T("This is a limitation of the simulated Legacy interface, not proof that Dutch law offered no legal remedies. Suspension and recovery are simulated behaviour in this academic reconstruction.", "Dit is een beperking van de gesimuleerde oude interface, geen bewijs dat de wet geen rechtsmiddelen bood. Stopzetting en terugvordering zijn gesimuleerd in deze academische reconstructie.")}</li>
          </ul>
        </Card>
      ) : <Card>
        <CardTitle icon={FileText}>{T("What would change this outcome?", "Wat kan deze uitkomst veranderen?")}</CardTitle>
        <p className="mb-2 text-sm">{T("Clerical errors, missing signatures and incomplete documents are not proof of fraud or deliberate wrongdoing.", "Administratieve fouten, ontbrekende handtekeningen en onvolledige documenten zijn geen bewijs van fraude of opzet.")}</p>
        <ul className="ml-5 list-disc space-y-2 text-sm">
          {c.f.sig && <li>{T("Sign the form. You can fix this.", "Onderteken het formulier. Dit kunt u herstellen.")}</li>}
          {c.f.cle && <li>{T("Correct the typing error. A caseworker will check the correction.", "Herstel de typfout. Een medewerker controleert de wijziging.")}</li>}
          {c.f.doc && <li>{T("Send the missing payslip. This gives the caseworker more information.", "Stuur de ontbrekende loonstrook. Zo heeft de medewerker meer informatie.")}</li>}
          <li>{T("If your income is different, explain why and send proof. A person will look at your situation. None of these steps guarantees approval.", "Is uw inkomen anders? Leg uit waarom en stuur bewijs. Een mens kijkt naar uw situatie. Deze stappen garanderen geen toekenning.")}</li>
        </ul>
        <Btn variant="outline" className="mt-3" disabled={!!s.callback[id]} onClick={s.requestCallback}><Phone className="h-4 w-4" />{s.callback[id] ? T("Call-back requested", "Terugbelverzoek ontvangen") : T("Request human contact / call-back", "Vraag menselijk contact / terugbellen")}</Btn>
      </Card>}

      <Card>
        <CardTitle icon={FileText}>{T("My documents", "Mijn documenten")}</CardTitle>
        <p className="mb-3 text-sm">{completenessText(c.f, lang)}{c.f.doc && c.f.sig && <b> {T("Missing: payslip and signed annual form.", "Ontbreekt: loonstrook en ondertekend jaarformulier.")}</b>}</p>
        <div className="mb-5 grid gap-4 sm:grid-cols-3">
          <DocPreview backgroundImage={tax.url} title={T("Loonaangifte / income tax", "Loonaangifte / inkomstenbelasting")} meta="aangifte_2025.pdf · 212 KB" seed={id + "a"} onOpen={() => setDoc(docs[0]!)} />
          <DocPreview backgroundImage={contract.url} title={T("Childcare contract", "Kinderopvangcontract")} meta="contract_kdv.pdf · 96 KB" seed={id + "b"} onOpen={() => setDoc(docs[1]!)} />
          <DocPreview backgroundImage={payroll.url} title={T("Payslip", "Loonstrook")} meta={c.f.doc ? undefined : sent ? `${sent.name} · ${Math.max(1, Math.round(sent.size / 1024))} KB` : "loonstrook.pdf · 48 KB"} missing={c.f.doc} missingLabel={T("Payslip missing", "Loonstrook ontbreekt")} onOpen={() => (sent ? setShowUpload(true) : setDoc(docs[2]!))} />
        </div>
        {!legacy && <>
        <div className="mb-2 text-sm font-bold">{T("Add or correct documents", "Documenten toevoegen of aanvullen")}</div>
        {c.f.doc ? <><input ref={picker} type="file" hidden data-testid="evidence-file" accept={UPLOAD_TYPES.join(",")} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) pick(file); }} />
          <Btn onClick={() => picker.current?.click()}><Upload className="h-4 w-4" />{T("Upload missing document (1 click)", "Ontbrekend document uploaden (1 klik)")}</Btn>
          {fileErr && <p role="alert" className="mt-2 text-sm text-destructive">{fileErr}</p>}</>
          : <div className="text-sm text-success"><CheckCircle2 className="mr-1 inline h-4 w-4 align-[-3px]" />{T("All required documents received.", "Alle benodigde documenten ontvangen.")}</div>}
        </>}
      </Card>

      {!legacy && <Card>
        <CardTitle icon={Gavel}>{T("Disagree? Object (Bezwaar)", "Het oneens? Maak bezwaar")}</CardTitle>
        {s.appeal[id] ? (
          <div className={cn("rounded-lg border border-success/40 bg-success-soft p-3 text-sm")}><Snowflake className="mr-1 inline h-4 w-4 align-[-3px] text-success" /><b>{T("Objection filed", "Bezwaar ingediend")}</b>
            <ul className="ml-5 mt-1 list-disc">
              <li><b>{T("Paused", "Gepauzeerd")}:</b> {T("recovery of amounts already paid and any reduction of your monthly allowance.", "terugvordering van al betaalde bedragen en elke verlaging van uw maandbedrag.")}</li>
              <li><b>{T("Still paid", "Wordt doorbetaald")}:</b> {T(`your childcare allowance of €${c.amt} per month, until an independent reviewer decides on your objection.`, `uw kinderopvangtoeslag van €${c.amt} per maand, totdat een onafhankelijke beoordelaar op uw bezwaar beslist.`)}</li>
            </ul></div>
        ) : (
          <>
            <p className="mb-3 text-sm">{T("Prototype-only protection: recovery and reductions pause while an objection is pending. Dutch law does not automatically suspend a decision because an objection is filed (Art. 6:16 Awb).", "Alleen in dit prototype: terugvordering en korting pauzeren tijdens bezwaar. Volgens de wet schort bezwaar een besluit niet automatisch op (art. 6:16 Awb).")}</p>
            <BezwaarWizard id={id} amt={c.amt} onFile={s.bezwaar} />
          </>
        )}
      </Card>}
    </div>
  );
}
