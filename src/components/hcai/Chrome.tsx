import { Briefcase, Gavel, Languages, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/dienst-toeslagen-logo.png.asset.json";
import { ComplianceMap } from "./Compliance";
import { cn } from "@/lib/utils";
import { useT } from "./shared";
import type { Hcai, View } from "./state";

export function Header({ s }: { s: Hcai }) {
  const T = useT();
  const V: Record<View, [string, string, typeof Briefcase]> = {
    A: ["Caseworker", "Medewerker", Briefcase],
    B: ["Citizen", "Burger", User],
    D: ["DPO Auditor", "FG-auditor", Gavel],
  };
  const legacy = s.mode === "2019";
  return (
    <header className="sticky top-0 z-30 shadow-md">
      <div className="relative overflow-hidden bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2">
          <div className="flex flex-wrap items-center gap-4">
            <div className="leading-tight">
              <div className="text-base font-black tracking-tight text-primary">HERSTEL AI</div>
              <div className="text-xs font-medium text-muted-foreground">{T("Restoring Trust Through Responsible Intelligence", "Vertrouwen herstellen door verantwoorde intelligentie")}</div>
            </div>
            <Button variant="ghost" onClick={() => s.setEntered(false)} aria-label={T("Home", "Home")} className="h-auto max-w-full justify-start whitespace-normal border-l border-border p-0 pl-4 text-left hover:bg-transparent">
              <img src={logo.url} alt="Dienst Toeslagen — Ministerie van Financiën" className="h-12 w-auto shrink-0" />
            </Button>
          </div>
          <div role="radiogroup" aria-label={T("System mode", "Systeemmodus")} className="flex overflow-hidden rounded-lg border-2 border-primary text-xs font-bold">
            <button role="radio" aria-checked={!legacy} onClick={() => legacy && s.setMode("2026")} className={cn("px-3 py-2 transition", !legacy ? "bg-primary text-primary-foreground" : "bg-card text-primary hover:bg-primary-soft")}>2026 HCAI {T("Safeguarded", "Beveiligd")}</button>
            <button role="radio" aria-checked={legacy} onClick={() => !legacy && s.setMode("2019")} className={cn("px-3 py-2 transition", legacy ? "bg-destructive text-destructive-foreground" : "bg-card text-destructive hover:bg-destructive-soft")}>{T("Legacy 2019 Black Box", "Oud systeem 2019 (zwarte doos)")}</button>
          </div>
        </div>
      </div>
      <div className={cn(legacy ? "bg-destructive" : "bg-primary", "text-primary-foreground transition-colors")}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <nav className="flex flex-wrap gap-1" aria-label={T("Portals", "Portalen")}>
            {(Object.keys(V) as View[]).map((k) => {
              const Icon = V[k][2];
              return (
                <button key={k} onClick={() => { s.setView(k); s.setEntered(true); }} aria-current={s.view === k ? "page" : undefined}
                  className={cn("flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition", s.view === k ? "bg-card text-primary shadow" : "text-primary-foreground/90 hover:bg-primary-foreground/10")}>
                  <Icon className="h-4 w-4" />{T(V[k][0], V[k][1])}
                </button>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <ComplianceMap s={s} />
            {s.tour === null && <button onClick={() => s.setTour(0)} className="rounded-md px-2 py-1.5 text-xs font-semibold hover:bg-primary-foreground/10">{T("Guided tour", "Rondleiding")}</button>}
            <button onClick={() => s.setLang(s.lang === "en" ? "nl" : "en")} aria-label="Language / Taal"
              className="flex items-center gap-1.5 rounded-md bg-digid px-3 py-1.5 text-sm font-bold text-foreground shadow hover:brightness-95">
              <Languages className="h-4 w-4" />{s.lang === "en" ? "NL" : "EN"}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

