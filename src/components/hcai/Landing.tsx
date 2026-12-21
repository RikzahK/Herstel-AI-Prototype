import { useEffect, useState } from "react";
import { Briefcase, ChevronRight, Gavel, KeyRound, Loader2, Lock, ShieldCheck, User, CheckCircle2, FileText, HandCoins } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import logo from "@/assets/dienst-toeslagen-logo.png.asset.json";
import loginLogo from "@/assets/login-security-shield.png.asset.json";
import { cn } from "@/lib/utils";
import building from "@/assets/government_building.webp.asset.json";
import emblem from "@/assets/heraldic_emblem.png.asset.json";
import { useT } from "./shared";
import type { Hcai, View } from "./state";

const ROLES: { v: View; icon: typeof User; t: [string, string]; d: [string, string]; link: [string, string]; badge: string }[] = [
  { v: "B", icon: User, t: ["Citizen", "Burger"], d: ["See why your allowance was scored, check your documents and object.", "Zie waarom uw toeslag een score kreeg, controleer documenten en maak bezwaar."], link: ["Log in to Mijn Toeslagen", "Inloggen op Mijn Toeslagen"], badge: "DigiD" },
  { v: "A", icon: Briefcase, t: ["Caseworker", "Medewerker"], d: ["Review the queue with explanations, a what-if simulator and an Awb decision gate.", "Beoordeel de wachtrij met uitleg, what-if simulator en Awb-beslispoort."], link: ["Open decision console", "Open beslisconsole"], badge: "eHerkenning 3" },
  { v: "D", icon: Gavel, t: ["DPO Auditor", "FG-auditor"], d: ["Inspect proxy bias, human-oversight metrics and the tamper-evident ledger.", "Controleer proxybias, toezichtsmetrieken en het fraudebestendige logboek."], link: ["Open governance lab", "Open governancelab"], badge: "eHerkenning 3" },
];

const STAGES: [string, string][] = [
  ["Connecting to DigiD gateway (simulated)", "Verbinden met DigiD-gateway (gesimuleerd)"],
  ["Negotiating eHerkenning Level 3 assurance", "eHerkenning niveau 3 afspreken"],
  ["Verifying signed SAML assertion", "Ondertekende SAML-verklaring controleren"],
  ["Opening blind-processing session", "Blinde verwerkingssessie openen"],
];

export function Landing({ s }: { s: Hcai }) {
  const T = useT();
  const [pending, setPending] = useState<View | null>(null);
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (pending === null) return;
    if (stage >= STAGES.length) { const t = setTimeout(() => { s.setView(pending); s.setEntered(true); s.log("SYSTEM", "AUTH_HANDSHAKE", `Simulated DigiD/eHerkenning L3 session opened for portal ${pending}`); setPending(null); }, 450); return () => clearTimeout(t); }
    const t = setTimeout(() => setStage((x) => x + 1), 550);
    return () => clearTimeout(t);
  }, [pending, stage]);
  const start = (v: View) => { setStage(0); setPending(v); };

  const themes: [typeof User, string, string][] = [[HandCoins, "Childcare allowance", "Kinderopvangtoeslag"], [FileText, "Bezwaar & appeal", "Bezwaar & beroep"]];
  const links: [string, string][] = [["How the 2019 model worked", "Hoe het model van 2019 werkte"], ["Proxy purge & fairness", "Proxyverwijdering & eerlijkheid"], ["Your rights under GDPR Art. 22", "Uw rechten onder AVG art. 22"], ["Awb decision requirements", "Awb-eisen voor besluiten"], ["EU AI Act Art. 14 oversight", "EU AI-verordening art. 14"], ["Hash-chained audit log", "Hashgeketend auditlogboek"], ["Research disclaimer", "Onderzoeksdisclaimer"]];

  return (
    <div className="bg-card">
      {/* Hero */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground">
        <img src={building.url} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-20" />
        <div className="relative mx-auto max-w-6xl px-4 pb-36 pt-12">
          <p className="mt-2 text-lg opacity-90">{T("How can we help you?", "Waarmee kunnen we u helpen?")}</p>
          <div className="mt-6 inline-flex items-center gap-3 rounded-lg border border-primary-foreground/25 bg-primary-deep/70 px-4 py-3 text-sm">
            <img src={loginLogo.url} alt="" aria-hidden="true" className="h-9 w-9 shrink-0 rounded object-contain" />
            <div><b>{T("Secure login with DigiD / eHerkenning Level 3", "Veilig inloggen met DigiD / eHerkenning Level 3")}</b><div className="text-xs opacity-80">{T("Simulated handshake: no credentials are requested or stored.", "Gesimuleerde handshake: er worden geen inloggegevens gevraagd of opgeslagen.")}</div></div>
          </div>
        </div>
      </section>

      {/* Role cards overlapping hero */}
      <section className="relative mx-auto -mt-28 grid max-w-6xl gap-4 px-4 sm:grid-cols-3">
        {ROLES.map((r) => (
          <button key={r.v} onClick={() => start(r.v)} className="group flex flex-col border-t-4 border-gold bg-card p-5 text-left shadow-[var(--shadow-card-hover)] transition hover:-translate-y-1">
            <div className="flex items-center justify-between"><r.icon className="h-7 w-7 text-primary" /><span className="rounded bg-surface px-2 py-0.5 font-mono text-[11px] font-bold text-primary">{r.badge}</span></div>
            <div className="mt-3 text-lg font-bold">{T(...r.t)}</div>
            <p className="mt-1 flex-1 text-sm text-muted-foreground">{T(...r.d)}</p>
            <span className="mt-4 flex items-center gap-1 text-sm font-semibold text-primary group-hover:underline"><ChevronRight className="h-4 w-4" />{T(...r.link)}</span>
          </button>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-8">
        <p className="mb-6 border-l-4 border-gold pl-4 text-base font-medium leading-relaxed text-primary">{T("Introducing HERSTEL AI – an academic prototype reimagining public-sector decision-making through fairness, transparency and human accountability.", "Maak kennis met HERSTEL AI – een academisch prototype dat besluitvorming in de publieke sector opnieuw vormgeeft vanuit eerlijkheid, transparantie en menselijke verantwoordelijkheid.")}</p>
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">{T("Sourced Context & Systemic Failure", "Broncontext en systeemfalen")}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{T("The Dutch Tax Authority (Belastingdienst) used self-learning risk models that treated minor clerical errors as fraud and unlawfully processed nationality data.", "De Belastingdienst gebruikte zelflerende risicomodellen die kleine administratieve fouten als fraude behandelden en onrechtmatig nationaliteitsgegevens verwerkten.")}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {T("The ", "Het parlementaire onderzoek ")}<a className="text-primary underline" href="https://www.tweedekamer.nl/sites/default/files/atoms/files/20201217_eindverslag_parlementaire_ondervragingscommissie_kinderopvangtoeslag.pdf" target="_blank" rel="noreferrer">Ongekend onrecht (2020)</a>{T(" parliamentary inquiry confirmed rule-of-law violations, while the privacy regulator (", " bevestigde schendingen van de rechtsstaat, terwijl de privacytoezichthouder (")}<a className="text-primary underline" href="https://www.autoriteitpersoonsgegevens.nl/actueel/boete-belastingdienst-voor-discriminerende-en-onrechtmatige-werkwijze" target="_blank" rel="noreferrer">AP, 2021</a>{T(") issued fines for discriminatory profiling.", ") boetes oplegde voor discriminerende profilering.")}
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold">{T("Illustrative Design Objectives", "Illustratieve ontwerpdoelen")}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{T("HERSTEL AI replaces unaccountable automation with independent human judgement, proportionate decisions, understandable explanations, citizen recourse, and feedback-led model review.", "HERSTEL AI vervangt onverantwoordelijke automatisering door zelfstandig menselijk oordeel, evenredige besluiten, begrijpelijke uitleg, rechtsbescherming voor burgers en feedbackgestuurde modelbeoordeling.")}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{T("All cases, training data and bias maps are synthetic—not historical measurements or a deployed government model.", "Alle dossiers, trainingsgegevens en biaskaarten zijn synthetisch—geen historische metingen of een ingezet overheidsmodel.")}</p>
          </div>
        </div>
      </section>
      {/* Themes */}
      <section className="mt-12 bg-surface py-10">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-4 text-lg font-bold">{T("Important topics", "Belangrijke thema's")}</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {themes.map(([I, e, n]) => (
                <div key={e} className="grid aspect-[5/4] place-items-center bg-card p-3 text-center transition hover:shadow-md"><div><I className="mx-auto h-9 w-9 text-primary" /><div className="mt-2 text-sm">{T(e, n)}</div></div></div>
              ))}
            </div>
            <ul className="grid content-start sm:grid-cols-2 sm:gap-x-6">
              {links.map(([e, n]) => (
                <li key={e} className="flex items-center justify-between border-b border-muted-foreground/30 py-2.5 text-sm">{T(e, n)}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Dialog open={pending !== null} onOpenChange={() => {}}>
        <DialogContent className="isolate max-w-md overflow-hidden [&>button]:hidden">
          <img src={emblem.url} alt="" aria-hidden="true" draggable={false} className="prototype-watermark prototype-watermark--emblem" />
          <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-digid" />{T("Secure handshake", "Beveiligde handshake")}</DialogTitle>
          <img src={logo.url} alt="Dienst Toeslagen" className="h-14 w-auto self-start" />
          <ol className="space-y-2 text-sm">
            {STAGES.map((st, i) => (
              <li key={i} className={cn("flex items-center gap-2", i > stage && "opacity-40")}>
                {i < stage ? <CheckCircle2 className="h-4 w-4 text-success" /> : i === stage ? <Loader2 className="h-4 w-4 animate-spin text-digid" /> : <Lock className="h-4 w-4" />}{T(...st)}
              </li>
            ))}
          </ol>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-digid transition-all duration-500" style={{ width: `${(stage / STAGES.length) * 100}%` }} /></div>
          <p className="text-xs text-muted-foreground">{T("Simulation only. Never enter real DigiD credentials on non-government sites.", "Alleen simulatie. Voer nooit echte DigiD-gegevens in op niet-overheidssites.")}</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
