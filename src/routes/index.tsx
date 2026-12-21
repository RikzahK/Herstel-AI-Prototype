import { createFileRoute } from "@tanstack/react-router";
import { CaseworkerView } from "@/components/hcai/CaseworkerView";
import { CitizenView } from "@/components/hcai/CitizenView";
import { Header } from "@/components/hcai/Chrome";
import { Footer } from "@/components/hcai/Footer";
import { GovernanceView } from "@/components/hcai/GovernanceView";
import { Landing } from "@/components/hcai/Landing";
import { TourBar } from "@/components/hcai/Tour";
import { cn } from "@/lib/utils";
import { LangCtx, Pill, SecuritySeal } from "@/components/hcai/shared";
import { Fingerprint, ShieldCheck, EyeOff } from "lucide-react";
import { useHcai } from "@/components/hcai/state";
import { SEALS, tr } from "@/lib/hcai";
import { useEffect } from "react";
import caseworkerBackground from "@/assets/caseworker_page.png.asset.json";
import citizenBackground from "@/assets/citizen_page.png.asset.json";
import auditorBackground from "@/assets/auditor_page.png.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HERSTEL AI — Restoring Trust Through Responsible Intelligence" },
      { name: "description", content: "HERSTEL AI is an independent academic prototype exploring fair, transparent and accountable public-sector AI through explainability, human oversight and synthetic research scenarios." },
      { property: "og:title", content: "HERSTEL AI — Responsible Intelligence" },
      { property: "og:description", content: "An academic human-centred AI prototype reimagining public-sector decision-making through fairness, transparency and human accountability." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  ssr: false,
  component: Index,
});

const HT = { A: ["Caseworker Decision Console", "Behandelaar Beslissingsconsole"], B: ["Citizen Transparency Portal", "Transparantieportaal voor burgers"], D: ["Governance Lab: DPO Auditor", "Governancelab: FG-auditor"] } as const;
const PAGE_BACKGROUNDS = { A: caseworkerBackground.url, B: citizenBackground.url, D: auditorBackground.url } as const;
const SEAL_ICONS = { oversight: ShieldCheck, blind: EyeOff, digid: Fingerprint } as const;

function Index() {
  const s = useHcai();
  const T = tr(s.lang);
  // Declare the page language so screen readers and translators follow the EN/NL switch.
  useEffect(() => { document.documentElement.lang = s.lang; document.title = s.lang === "nl" ? "HERSTEL AI — Vertrouwen herstellen door verantwoorde intelligentie" : "HERSTEL AI — Restoring Trust Through Responsible Intelligence"; }, [s.lang]);
  return (
    <LangCtx.Provider value={s.lang}>
      <div className={cn("portal-page min-h-screen bg-background transition-colors duration-500", s.mode === "2019" && "legacy")} lang={s.lang}>
        {s.entered && <img src={PAGE_BACKGROUNDS[s.view]} alt="" aria-hidden="true" draggable={false} className="portal-page-background" />}
        <Header s={s} />
        <TourBar s={s} />
        {!s.entered ? <Landing s={s} /> : (
        <main key={s.view + s.lang} className="animate-fade mx-auto max-w-7xl px-4 py-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs text-muted-foreground">Rijksoverheid › Belastingdienst › Toeslagen</div>
              <h1 className="text-2xl font-bold text-primary md:text-3xl">{T(HT[s.view][0], HT[s.view][1])}</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <Pill tone={0}>{Object.keys(s.dec).length} {T("decisions", "besluiten")}</Pill>
              <Pill tone={1}>{Object.values(s.dec).filter((x) => x.ov).length} {T("overrides", "overrules")}</Pill>
              <Pill tone={2}>{Object.keys(s.appeal).length} Bezwaar</Pill>
            </div>
          </div>
          <div className="mb-6 flex flex-wrap gap-2">
            {SEALS[s.mode].map((x) => <SecuritySeal key={x.key} icon={SEAL_ICONS[x.key]} label={T(x.en, x.nl)} danger={x.danger} />)}
          </div>
          {s.view === "A" ? <CaseworkerView s={s} /> : s.view === "B" ? <CitizenView s={s} /> : <GovernanceView s={s} />}
        </main>)}
        <Footer onReset={s.resetAll} />
      </div>
    </LangCtx.Provider>
  );
}
