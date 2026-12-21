import { useState } from "react";
import { BookOpen, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Btn, CardTitle, useT } from "./shared";
import type { Hcai, View } from "./state";
import complianceBackdrop from "@/assets/compliance_backdrop.png.asset.json";

const MAP: [View, string, string, string, string, string, string][] = [
  ["A", "Human agency and oversight", "Menselijke regie en toezicht", "Preliminary assessment, Awb gate, documented overrides", "Voorlopige beoordeling, Awb-poort, gemotiveerde overrules", "Shneiderman (2022) · AI Act Art. 14 · GDPR Art. 22", "deployment"],
  ["D", "Technical robustness and safety", "Technische robuustheid en veiligheid", "Abstention, uncertainty intervals, simulated ledger tamper demo (not production security)", "Onthouding, onzekerheidsintervallen, gesimuleerde manipulatiedemo (geen productiebeveiliging)", "EU HLEG · GDPR Art. 32", "validation"],
  ["D", "Privacy and data governance", "Privacy en datagovernance", "2026: proxy inputs removed; Legacy 2019: nationality and postcode are inputs; simulated access log", "2026: proxy-invoer verwijderd; 2019: nationaliteit en postcode zijn invoer; gesimuleerd toegangslog", "GDPR Art. 5 · DPIA", "data"],
  ["B", "Transparency", "Transparantie", "Explanation receipt and plain-language counterfactuals (unavailable when the model abstains)", "Uitlegbewijs en begrijpelijke alternatieven (niet bij onthouding)", "AI Act Art. 13 · GDPR Art. 13–15", "deployment"],
  ["D", "Diversity, non-discrimination and fairness", "Diversiteit, non-discriminatie en eerlijkheid", "Four-fifths check, FPR parity, data fairness", "Vier-vijfde-controle, FPR-pariteit, data-eerlijkheid", "EU HLEG · FRIA", "validation"],
  ["B", "Societal and environmental wellbeing", "Maatschappelijk en milieuwelzijn", "Proportionate decisions protect family livelihoods; lightweight browser-only prototype", "Evenredige besluiten beschermen gezinnen; licht browserprototype", "EU HLEG · Awb 3:4", "design"],
  ["D", "Accountability", "Verantwoording", "Review queue and audit trail", "Beoordelingswachtrij en auditspoor", "Shneiderman (2022) · EU HLEG · AI Act Art. 12", "monitoring"],
];
export function DpiaSummary() {
  const T = useT();
  const rows: [string, string, string, string][] = [
    ["Purpose limitation", "Doelbinding", "Academic eligibility-review simulation only; no real benefit decisions.", "Alleen academische simulatie; geen echte toeslagbesluiten."],
    ["Data minimisation", "Dataminimalisatie", "Synthetic evidence only. No faces; nationality excluded from 2026 scoring.", "Alleen synthetisch bewijs. Geen gezichten; nationaliteit uitgesloten van 2026-scores."],
    ["Retention", "Bewaartermijn", "Browser storage until Reset demo data; charts can be downloaded locally; the app does not collect or check consent. No remote retention.", "Browseropslag tot Demogegevens wissen; grafieken zijn lokaal te downloaden; de app vraagt of controleert geen toestemming. Geen opslag op afstand."],
    ["Access log", "Toegangslog", "Simulated portal entry, decisions, and objections recorded in the audit log.", "Gesimuleerde portaaltoegang, besluiten, en bezwaren vastgelegd in het auditlog."],
    ["Role-based visibility", "Rolgebonden zichtbaarheid", "Citizen: own dossier; caseworker: evidence; auditor: group metrics. Roles are simulated, not secure access controls.", "Burger: eigen dossier; medewerker: bewijs; auditor: groepscijfers. Rollen zijn gesimuleerd, geen veilige toegangscontrole."],
  ];
  return <div><CardTitle icon={ShieldCheck}>{T("DPIA / FRIA summary", "DPIA / FRIA-samenvatting")}</CardTitle>
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(([e, n, b, bn]) => <div key={e}><dt className="text-sm font-semibold">{T(e, n)}</dt><dd className="mt-1 text-xs text-muted-foreground">{T(b, bn)}</dd></div>)}</dl>
    <p className="mt-3 text-xs text-muted-foreground">{T("Residual rights risks: false accusations, automation bias, inaccessible explanations and unequal treatment. Mitigations are demonstrated, not certified. A formal DPIA/FRIA, stakeholder consultation and independent validation are required before real deployment.", "Resterende rechtenrisico’s: valse beschuldigingen, automatiseringsbias, ontoegankelijke uitleg en ongelijke behandeling. Maatregelen zijn gedemonstreerd, niet gecertificeerd. Voor echt gebruik zijn een formele DPIA/FRIA, overleg en onafhankelijke validatie nodig.")}</p>
  </div>;
}
export function ComplianceMap({ s }: { s: Hcai }) {
  const T = useT();
  const phases: Record<string, [string, string]> = { design: ["Design", "Ontwerp"], data: ["Data preparation", "Datavoorbereiding"], validation: ["Validation", "Validatie"], deployment: ["Deployment", "Ingebruikname"], monitoring: ["Monitoring and iteration", "Monitoring en iteratie"] };
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Btn variant="outline" className="px-2 py-1.5 text-xs"><BookOpen className="h-4 w-4" />{T("Design rationale", "Ontwerpverantwoording")}</Btn></DialogTrigger>
    <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto"><div className="compliance-map relative isolate grid gap-4"><img src={complianceBackdrop.url} alt="" aria-hidden="true" draggable={false} className="compliance-backdrop" /><DialogTitle>{T("Design Rationale & Compliance Map (CP70070O)", "Ontwerpverantwoording & Compliance-overzicht (CP70070O)")}</DialogTitle>
      <p className="text-xs text-muted-foreground">{T("MSc Responsible AI · Student ID 21587109. Shneiderman HCAI: reliable automation plus accountable human control. The seven EU HLEG requirements below guide the lifecycle.", "MSc Responsible AI · Studentnummer 21587109. Shneiderman HCAI: betrouwbare automatisering met verantwoordelijke menselijke controle. De zeven EU HLEG-eisen hieronder sturen de levenscyclus.")}</p>
      <ul className="space-y-2">{MAP.map(([view, e, n, b, bn, ref, phase]) => <li key={e} className="hcai-gold-card border-b pb-2"><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">{T(e, n)}</b><span className="text-xs text-muted-foreground">{T(...(phases[phase] ?? [phase, phase]))}</span></div><p className="text-xs">{T(b, bn)}</p><div className="mt-1 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{ref}</span><Btn variant="outline" className="px-2 py-1 text-xs" onClick={() => { s.setView(view); s.setEntered(true); setOpen(false); }}>{T("Go to feature", "Naar onderdeel")} →</Btn></div></li>)}</ul>
      <DpiaSummary />
      <div className="hcai-gold-card border-t pt-3"><h3 className="font-semibold">{T("Reflection and limitations", "Reflectie en beperkingen")}</h3><p className="mt-1 text-xs text-muted-foreground">{T("The models are trained on synthetic data, so their scores, intervals and fairness figures do not show real-world validity. FPR parity alone does not establish full equalised odds (TPR also matters). The 80% rule is a screening heuristic, not Dutch legal compliance. Hashes in editable browser storage are not an immutable security system. DigiD, OCR and legal protections are simulations. Recovery pause is a prototype policy, not a statement of automatic statutory effect. Carbon use and societal impact have not been measured.", "De modellen zijn getraind op synthetische gegevens; scores, intervallen en eerlijkheidscijfers tonen geen geldigheid in de praktijk. FPR-pariteit alleen bewijst geen volledige equalised odds (TPR telt ook). De 80%-regel is een screeningsregel, geen Nederlandse wettelijke conformiteit. Hashes in wijzigbare browseropslag zijn geen onveranderlijk beveiligingssysteem. DigiD, OCR en rechtsbescherming zijn simulaties. De terugvorderingspauze is prototypebeleid, geen automatische wettelijke werking. CO₂-gebruik en maatschappelijke impact zijn niet gemeten.")}</p></div>
    </div></DialogContent></Dialog>;
}
