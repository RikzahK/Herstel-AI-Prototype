import { EVALUATION, featureLabel } from "@/lib/ml";
import { mlAdvisory } from "@/lib/ml";
import { AlertTriangle, BarChart3, Inbox, Info, Lock, RotateCcw, Scale, ScrollText, ShieldAlert, UserCheck, CheckCircle2 } from "lucide-react";
import { Bar as RBar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { auditDetail, shapText, canReopen, letterAllowed, actorLabel, caseName, caseNat, choiceBlocked, AWB, BN, MIN_REASON, REC, abstains, assessmentVisible, caseSummary, caseworkerScores, completenessText, humanOverride, band, completeness, contrib, counterfactuals, legacyLabel, modeParity, rec, score, uncertainty, STATUS, type Choice, type OverrideCat } from "@/lib/hcai";
import { useEffect, useState } from "react";
import { Columns2, Download, EyeOff, Timer } from "lucide-react";
import { downloadSlide } from "@/lib/slides";
import { Gavel, Network, ScaleIcon, Unlock } from "lucide-react";
import { Legend } from "recharts";
import { Beschikking, LegacyNotice } from "./Beschikking";
import { cn } from "@/lib/utils";
import { Avatar, Bar, Btn, Card, CardTitle, Gauge, Pill, QR, Stamp, bandText, useLang, useT } from "./shared";
import { Grid3x3 } from "lucide-react";
import type { Hcai } from "./state";
import { AiAssistantCard, MlAdvisoryCard } from "./MlPanels";

export function CaseworkerView({ s }: { s: Hcai }) {
  const id = s.cid, c = s.cases[id], f = s.wi[id];
  if (!c || !f) return null;
  return <CaseworkerDossier s={s} id={id} c={c} f={f} />;
}

function CaseworkerDossier({ s, id, c, f }: { s: Hcai; id: string; c: Hcai["cases"][string]; f: Hcai["wi"][string] }) {
  const T = useT(), lang = useLang(), L = lang === "nl" ? 1 : 0;
  const { saved: s0, whatIf: sc } = caseworkerScores(c.f, f, s.ctx(id)), b = band(s0), r = rec(s0), d = s.dec[id];
  const simulating = JSON.stringify(f) !== JSON.stringify(c.f);
  const co = contrib(simulating ? f : c.f, lang, s.ctx(id)).slice(1), p = modeParity(s.mode);
  const ov = humanOverride(s.choice, c.f, s.ctx(id));
  const cfLabels = { sig: ["Provide signature", "Handtekening aanleveren"], cle: ["Correct clerical error", "Administratieve fout herstellen"], doc: ["Supply missing document", "Ontbrekend document aanleveren"] } as const;
  const cf = counterfactuals(f, s.ctx(id));
  const legacy = s.mode === "2019";
  const flagText = (value: number) => legacyLabel(value, lang);
  const reconstructionNote = <p className="rounded-lg border bg-muted p-3 text-sm text-muted-foreground">{T("Auditor's reconstruction of the 2019 model. These explanations were never available to 2019 caseworkers or citizens.", "Reconstructie van het model van 2019 door de auditor. Deze uitleg was nooit beschikbaar voor medewerkers of burgers in 2019.")}</p>;
  const [letter, setLetter] = useState(false);
  const [notice, setNotice] = useState(false);
  const [pre, setPre] = useState<Choice | "">("");
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  const revealed = assessmentVisible(s.mode, s.prelim[id] ?? "", !!d);
  const abst = abstains(c.f, s.mode), u = uncertainty(c.f);
  // Each column reads its own system's dossier, so a 2026 upload never changes the 2019 figure (and vice versa).
  const f19 = s.modeCases["2019"][id]?.f ?? c.f, f26 = s.modeCases["2026"][id]?.f ?? c.f, abst26 = abstains(f26, "2026");
  const c19 = { mode: "2019" as const, presumption: false, grp: c.grp }, c26 = { mode: "2026" as const, presumption: false, grp: c.grp };
  const sc19 = score(f19, c19), sc26 = score(f26, c26);
  const cats: [OverrideCat, string, string][] = [["clerical", "Clerical error, not intent", "Administratieve fout, geen opzet"], ["evidence", "New evidence supplied", "Nieuw bewijs aangeleverd"], ["context", "Personal circumstances", "Persoonlijke omstandigheden"], ["model", "Model appears wrong", "Model lijkt onjuist"]];
  const missing = [
    !s.prelim[id] && T("Record your preliminary assessment (Step 1).", "Leg uw voorlopige beoordeling vast (stap 1)."),
    (!s.choice || choiceBlocked(s.choice, c.f, s.mode)) && T("Choose an available decision.", "Kies een beschikbaar besluit."),
    ov && !s.cat && T("Select a reason category for the override.", "Kies een redencategorie voor de overrule."),
    s.reason.trim().length < MIN_REASON && T(`Write a justification of at least ${MIN_REASON} characters.`, `Schrijf een motivering van minstens ${MIN_REASON} tekens.`),
    !s.ack && T("Confirm that you reviewed the documents yourself.", "Bevestig dat u de stukken zelf heeft beoordeeld."),
    !s.awb.every(Boolean) && T("Tick all three Awb checks.", "Vink alle drie de Awb-controles aan."),
  ].filter((x): x is string => typeof x === "string");
  const shap19 = EVALUATION.explanation_consistency.legacy_2019_model.mean_abs_shap_per_feature, shap26 = EVALUATION.explanation_consistency.hcai_2026_model.mean_abs_shap_per_feature;
  const mi = Object.keys(shap19).map((k) => ({ k: featureLabel(k, lang), y19: shap19[k] ?? 0, y26: shap26[k] ?? 0 }));
  const pdata = [
    { g: T("Group A", "Groep A"), full: s.mode === "2019" ? T("Group A: single nationality", "Groep A: enkele nationaliteit") : T("Group A", "Groep A"), rate: p.a * 100, n: p.g.A.n, fl: p.g.A.f },
    { g: T("Group B", "Groep B"), full: s.mode === "2019" ? T("Group B: dual/other nationality", "Groep B: dubbele/andere nationaliteit") : T("Group B", "Groep B"), rate: p.b * 100, n: p.g.B.n, fl: p.g.B.f },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Queue */}
      <Card className="self-start overflow-hidden p-0 lg:col-span-3">
        <div className="flex items-center gap-2 border-b px-4 py-3 text-sm font-bold"><Inbox className="h-4 w-4 text-primary" />{T("Case queue", "Zaakwachtrij")}<Pill tone="primary" className="ml-auto">{Object.keys(s.cases).length}</Pill></div>
        {Object.entries(s.cases).map(([k, x]) => {
          const xs = score(x.f, s.ctx(k)), active = k === id;
          return (
            <button key={k} onClick={() => s.setCid(k)} className={cn("flex w-full gap-3 border-b border-l-4 px-4 py-3 text-left transition hover:bg-primary-soft/60", active ? "border-l-primary bg-primary-soft" : "border-l-transparent")}>
              <Avatar id={k} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="text-sm"><b>{k}</b> <span className="text-muted-foreground">{caseName(x, lang)}</span></div>
                <div className="line-clamp-3 text-xs text-muted-foreground">{caseSummary(x, lang)}</div>
                <div className="mt-1 flex items-center gap-2">
                  {(legacy || s.prelim[k] || s.dec[k]) && <span className={cn("text-xs font-bold tabular-nums", bandText[band(xs)])}>{legacy ? `${xs.toFixed(2)} · ${flagText(xs)}` : abstains(x.f, s.mode) ? T("No score", "Geen score") : `${(mlAdvisory(x.f, s.ctx(k)).prediction.p * 100).toFixed(1)}%`}</span>}
                  <Pill tone={s.dec[k] ? STATUS[s.dec[k]!.choice][2] : "neutral"}>{s.dec[k] ? T(STATUS[s.dec[k]!.choice][0], STATUS[s.dec[k]!.choice][1]) : T("Open", "Open")}</Pill>
                  {s.appeal[k] && <Pill tone={2}>Bezwaar</Pill>}
                </div>
                {legacy && band(xs) >= 1 && <Stamp tone="destructive" className="mt-2 rotate-[-3deg] text-[11px]">{T("Punitive fraud flag", "Punitieve fraudemarkering")}<br />{T("Instant benefit freeze", "Directe toeslagstop")}</Stamp>}
              </div>
            </button>
          );
        })}
      </Card>

      {/* Main */}
      <div className="min-w-0 space-y-5 lg:col-span-6">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-4">
              <Avatar id={id} size="lg" />
              <div>
                <div className="text-lg font-bold">{id} · {caseName(c, lang)}</div>
                <div className="text-sm text-muted-foreground">{T("Benefit", "Toeslag")}: <b className="text-foreground">€{c.amt}</b>/{T("month", "maand")} · {T("Childcare allowance", "Kinderopvangtoeslag")}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center">
                {!revealed ? (
                  <div className="grid h-28 w-40 place-items-center rounded-lg border border-dashed bg-muted text-center text-xs text-muted-foreground"><div><EyeOff className="mx-auto mb-1 h-5 w-5" />{T("Score hidden until your own assessment", "Score verborgen tot uw eigen beoordeling")}</div></div>
                ) : abst ? (
                  <div role="status" className="grid h-28 w-40 place-items-center rounded-lg border border-warning/50 bg-warning-soft p-2 text-center text-xs font-semibold text-foreground">{T("No score issued: evidence incomplete or estimate uncertain", "Geen score: bewijs onvolledig of schatting onzeker")}<span className="font-normal">{T("Evidence completeness", "Volledigheid bewijs")} {Math.round(completeness(c.f) * 100)}%</span></div>
                ) : (<>
                  <Gauge value={s0} color={["var(--success)", "var(--warning)", "var(--destructive)"][b] ?? "var(--primary)"} label={T("AI model prediction", "Voorspelling AI-model")} display={legacy ? s0.toFixed(2) : `${(mlAdvisory(c.f, s.ctx(id)).prediction.p * 100).toFixed(1)}%`} />
                  {!legacy && <span className="font-mono text-xs tabular-nums" aria-label={T("Uncertainty interval", "Onzekerheidsinterval")}>{T("90% interval", "90%-interval")} {(mlAdvisory(c.f, s.ctx(id)).prediction.lo * 100).toFixed(1)}%–{(mlAdvisory(c.f, s.ctx(id)).prediction.hi * 100).toFixed(1)}%</span>}
                  <Pill tone={b}>{legacy ? flagText(s0) : BN[b]?.[L]}</Pill>
                </>)}
              </div>
              <div className="hidden flex-col items-center gap-1 sm:flex"><QR seed={id} size={52} /><span className="font-mono text-[11px] text-foreground/80">{T("VERIFY", "VERIFIEER")} {id}</span></div>
            </div>
          </div>
          {revealed && !legacy && <p className="mt-3 text-xs text-muted-foreground"><b className="text-foreground">{T("Evidence completeness", "Volledigheid bewijs")}:</b> {completenessText(c.f, lang)}</p>}
          <div className={cn("mt-4 rounded-lg border p-3 text-sm", legacy ? "border-destructive/40 bg-destructive-soft text-destructive" : "border-warning/40 bg-warning-soft")}>
            <Info className={cn("mr-1 inline h-4 w-4 align-[-3px]", legacy ? "text-destructive" : "text-warning")} />
            <b>{legacy ? T("In 2019 the score was NOT advisory: a flag automatically froze the allowance.", "In 2019 was de score NIET adviserend: een markering bevroor automatisch de toeslag.") : T("The score is advisory. It cannot trigger suspension, recovery or sanction without a documented human decision.", "De score is adviserend. Hij kan geen opschorting, terugvordering of sanctie veroorzaken zonder een gedocumenteerd menselijk besluit.")}</b>
            {!legacy && <div className="mt-1 flex items-center gap-1 text-xs"><Timer className="h-3.5 w-3.5" />{T("Time on case", "Tijd aan zaak")}: <span className="font-mono tabular-nums">{d?.secs ?? s.secsOnCase(id)}s</span></div>}
            {s.appeal[id] && <div className="mt-2 font-bold text-destructive"><ShieldAlert className="mr-1 inline h-4 w-4 align-[-3px]" />{T(`Citizen filed Bezwaar: recovery and reductions paused; €${c.amt}/month still paid until the objection is decided.`, `Burger heeft bezwaar gemaakt: terugvordering en kortingen gepauzeerd; €${c.amt}/maand wordt doorbetaald tot op het bezwaar is beslist.`)}</div>}
          </div>
        </Card>

        {legacy ? (
          <div className="rounded-lg border-2 border-destructive bg-destructive-soft p-3 text-sm text-destructive"><Lock className="mr-1 inline h-4 w-4 align-[-3px]" />{T("Automation-bias safeguards bypassed in 2019: score shown first, no independent assessment, no minimum rationale, no time tracking.", "Waarborgen tegen automatiseringsbias overgeslagen in 2019: score eerst getoond, geen eigen beoordeling, geen minimale motivering, geen tijdregistratie.")}</div>
        ) : !revealed && (
          <Card>
            <CardTitle icon={UserCheck}>{T("Step 1: your independent preliminary assessment", "Stap 1: uw onafhankelijke voorlopige beoordeling")}</CardTitle>
            <p className="mb-3 text-sm text-muted-foreground">{T("Read the dossier first. The AI score appears only after you record your own view, to reduce automation bias.", "Lees eerst het dossier. De AI-score verschijnt pas nadat u uw eigen oordeel vastlegt, om automatiseringsbias te beperken.")}</p>
            <p className="mb-3 rounded-lg bg-surface p-3 text-sm">{legacy ? caseSummary(c, lang) : caseSummary(c, lang).replace(/^(Dual-nationality parent|Ouder met dubbele nationaliteit); /, "")}</p>
            {id === "C-1044" && <p className="mb-3 text-sm">{T("Holding to request missing evidence is not rejection, proof of fraud or an adverse final decision.", "Aanhouden om bewijs op te vragen is geen afwijzing, geen bewijs van fraude en geen nadelig eindbesluit.")}</p>}
              <div role="radiogroup" aria-label={T("Your preliminary assessment", "Uw voorlopige beoordeling")} className="grid gap-2 sm:grid-cols-2">
              {REC.map((x) => (
                <label key={x[0]} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm", pre === x[0] && "border-primary bg-primary-soft")}>
                  <input type="radio" name="pre" className="accent-primary" checked={pre === x[0]} onChange={() => setPre(x[0])} />{T(x[1], x[2])}</label>
              ))}
            </div>
            <Btn className="mt-3" disabled={!pre} onClick={() => pre && s.setPrelim(pre)}>{T("Record assessment and reveal AI score", "Beoordeling vastleggen en AI-score tonen")}</Btn>
          </Card>
        )}

        <Card>
          <CardTitle icon={Columns2} right={<Btn variant="outline" className="px-3 py-1.5" disabled={!revealed} onClick={() => downloadSlide("2019-vs-2026-" + id, `${id}: 2019 vs. 2026`, [{ label: T("2019 legacy (comparison, not a 2026 score)", "Oud systeem 2019 (vergelijking, geen 2026-score)"), value: sc19, max: 1, text: sc19.toFixed(2), color: "destructive" }, { label: "2026 HCAI", value: abst26 ? 0 : sc26, max: 1, text: abst26 ? T("No score issued", "Geen score afgegeven") : `${(sc26 * 100).toFixed(1)}%` }], T("Same applicant; each system uses its own separate records.", "Zelfde aanvrager; elk systeem gebruikt eigen, gescheiden gegevens."))}><Download className="h-3.5 w-3.5" />{T("Slide", "Dia")}</Btn>}>
            {T("Same dossier: 2019 vs. 2026", "Zelfde dossier: 2019 vs. 2026")}
          </CardTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {([[T("2019 legacy model", "2019 oud model"), sc19, c19, true, f19], [T("2026 HCAI model", "2026 HCAI-model"), sc26, c26, false, f26]] as const).map(([t, v, cx, old, fx]) => (
              <div key={t} className={cn("rounded-lg border p-3 text-sm", old ? "border-destructive/40 bg-destructive-soft/40" : "border-success/40 bg-success-soft/40")}>
                <div className="font-bold">{t}</div>
                <div className="font-mono text-2xl font-bold tabular-nums">{revealed ? (old ? v.toFixed(2) : abst26 ? T("No score issued", "Geen score afgegeven") : legacy ? v.toFixed(2) : `${(mlAdvisory(fx, s.ctx(id)).prediction.p * 100).toFixed(1)}%`) : "—"}</div>
                {revealed && old && !legacy && <div className="text-xs font-semibold text-destructive">{T("Legacy 2019 comparison, not a 2026 score", "Vergelijking met oud systeem 2019, geen 2026-score")}</div>}
                {revealed && <ul className="mt-1 space-y-0.5 text-xs">{contrib(fx, lang, cx).slice(1).map((x) => <li key={x.k} className={cn(x.legacy && "font-semibold text-destructive")}>{x.k}{(old || !abst26) && ` ${shapText(x.v)}`}</li>)}</ul>}
                <div className="mt-2 text-xs font-semibold">{!revealed ? T("Visible after your independent assessment", "Zichtbaar na uw onafhankelijke beoordeling") : old ? (band(v) >= 1 ? T("Outcome: automatic freeze and full recovery", "Uitkomst: automatische stop en volledige terugvordering") : T("Outcome: automatic approval", "Uitkomst: automatische toekenning")) : T("Outcome: advice only; a caseworker decides and the citizen can object", "Uitkomst: alleen advies; een medewerker beslist en de burger kan bezwaar maken")}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{T("Synthetic scenario data.", "Synthetische scenariodata.")}</p>
        </Card>


        <Card>
          <CardTitle icon={Network} right={<Btn variant="outline" className="px-2 py-1 text-xs" onClick={() => downloadSlide("feature-influence", T("Mean absolute SHAP value (log-odds)", "Gemiddelde absolute SHAP-waarde (log-odds)"), mi.map((x) => ({ label: x.k, value: legacy ? x.y19 : x.y26, max: Math.max(...mi.map((m) => Math.max(m.y19, m.y26))), text: (legacy ? x.y19 : x.y26).toFixed(2) + " bits" })), T("Synthetic scenario data. Evaluation-level metrics, not an individual case prediction", "Evaluatiecijfers, geen voorspelling voor één zaak. Synthetische scenariodata"))}><Download className="h-3 w-3" />{T("Slide", "Dia")}</Btn>}>{T("Feature influence: mean |SHAP| (log-odds)", "Invloed van kenmerken: gemiddelde |SHAP| (log-odds)")}</CardTitle>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mi} margin={{ left: -16, right: 8 }}>
                <XAxis dataKey="k" fontSize={11} stroke="var(--muted-foreground)" />
                <YAxis fontSize={11} stroke="var(--muted-foreground)" />
                <Tooltip cursor={{ fill: "var(--primary-soft)" }} formatter={(v: number) => v.toFixed(2) + " log-odds"} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <RBar dataKey="y19" name={T("2019 legacy", "2019 oud systeem")} fill="var(--destructive)" radius={[4, 4, 0, 0]} fillOpacity={legacy ? 1 : 0.35} />
                <RBar dataKey="y26" name={T("2026 HCAI", "2026 HCAI")} fill="var(--primary)" radius={[4, 4, 0, 0]} fillOpacity={legacy ? 0.35 : 1} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground">{T("Computed by the model evaluation (evaluation.json). Log-odds units, not percentage points. This shows influence on predictions, not proxy leakage.", "Berekend door de modelevaluatie (evaluation.json). Eenheid: log-odds, geen procentpunten. Dit toont invloed op voorspellingen, geen proxylekkage.")}</p>
        </Card>

        <Card>
          <CardTitle icon={Lock}>{T("Fairness-by-design: proxy purge", "Eerlijkheid door ontwerp: proxy-verwijdering")}</CardTitle>
          <div className="grid gap-2 text-sm sm:grid-cols-3">
            {[["Nationality", "Nationaliteit"], ["Second nationality", "Tweede nationaliteit"], ["Migration status", "Migratiestatus"]].map((x) => (
              <div key={x[0]} className="rounded-lg border border-dashed bg-muted p-3">
                <div className="text-xs text-muted-foreground">{T(x[0]!, x[1]!)}</div>
                {legacy ? (<>
                  <div className="flex items-center gap-1 font-mono font-bold text-destructive">{x[0] === "Nationality" ? caseNat(c, lang) : c.grp === "B" ? T("flagged", "gemarkeerd") : "—"} <Unlock className="h-3.5 w-3.5" /></div>
                  <div className="text-xs font-semibold text-destructive">{T("Unmasked: active model input", "Ontmaskerd: actieve modelinvoer")}</div>
                </>) : (<>
                  <div className="flex items-center gap-1 font-mono text-foreground/70">████████ <Lock className="h-3.5 w-3.5" /></div>
                  <div className="text-xs font-semibold text-success">{T("Purged: not an input", "Gewist: geen invoer")}</div>
                </>)}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{T("Removed under GDPR Art. 5(1)(a) after the AP’s €2.75M decision (2021). Group labels stay only in the governance monitor to detect disparate impact.", "Verwijderd o.g.v. AVG art. 5(1)(a) na het AP-besluit van €2,75 mln (2021). Groepslabels blijven alleen in de governance-monitor om ongelijke uitkomsten te detecteren.")}</p>
          {c.grp === "B" && <div className="mt-1 text-xs text-muted-foreground line-through">{T("Legacy model: “Nationality” (removed)", "Oud model: “Nationaliteit” (verwijderd)")}</div>}
        </Card>

        {revealed && <>
        {legacy && reconstructionNote}
        <MlAdvisoryCard s={s} id={id} c={c} />
        {!legacy && <AiAssistantCard key={`${id}:${JSON.stringify(c.f)}`} s={s} id={id} c={c} />}
        <Card>
          <CardTitle icon={BarChart3} right={<Btn variant="outline" className="px-3 py-1.5" onClick={s.resetWi}><RotateCcw className="h-3.5 w-3.5" />{T("Reset", "Herstel")}</Btn>}>
            {simulating && !abst ? T("What-if simulation: factor contributions (not the saved prediction)", "Wat-als-simulatie: bijdrage per factor (niet de opgeslagen voorspelling)") : abst ? T("Factors in the file: no 2026 AI score was issued (SHAP values, log-odds)", "Factoren in het dossier: geen 2026 AI-score afgegeven (SHAP-waarden, log-odds)") : T("AI model: factor contributions (SHAP, log-odds)", "AI-model: bijdrage per factor (SHAP, log-odds)")}
          </CardTitle>
          <div className="space-y-3">
            {abst ? <ul className="ml-5 list-disc text-sm">{contrib(c.f, lang, s.ctx(id)).slice(1).filter((x) => x.v > 0).map((x) => <li key={x.k}>{x.k}</li>)}</ul> : co.map((x) => (
              <div key={x.k + id}>
                <div className="mb-1 flex justify-between text-sm"><span className={cn(x.legacy && "font-bold text-destructive")}>{x.k}{x.legacy && " · " + T("unmasked proxy", "ontmaskerde proxy")}</span><b className="tabular-nums">{shapText(x.v)}</b></div>
                <Bar pct={Math.min(100, (Math.abs(x.v) / 0.5) * 100)} gradient={x.legacy ? "bg-destructive" : x.v !== 0 ? "bg-gradient-bar" : "bg-muted-foreground/30"}
                  tip={`${x.k}: SHAP ${shapText(x.v)} log-odds`} />
              </div>
            ))}
          </div>
          {abst ? <p role="status" className="mt-5 rounded-lg border border-warning/50 bg-warning-soft p-3 text-sm">{T("What-if simulation, counterfactual scores and factor values are unavailable for this dossier: the AI issued no score because evidence is missing or the estimate is uncertain. They return once the AI can issue a score.", "Wat-als-simulatie, contrafeitelijke scores en factorwaarden zijn voor dit dossier niet beschikbaar: de AI gaf geen score omdat bewijs ontbreekt of de schatting onzeker is. Ze komen terug zodra de AI een score kan geven.")}</p> : <div className="mt-5 rounded-lg border bg-muted/60 p-4">
            <div className="mb-3 text-sm font-semibold">{T("What-if simulator", "Wat-als-simulator")} <Pill tone={1}>{T("Simulation only: does not change the saved score", "Alleen simulatie: wijzigt de opgeslagen score niet")}</Pill></div>
            <div className="flex flex-wrap gap-2 text-sm">
              {([["sig", "Signature missing", "Handtekening ontbreekt"], ["cle", "Clerical error", "Administratieve fout"], ["doc", "Document missing", "Document ontbreekt"]] as const).map((x) => (
                <label key={x[0]} className={cn("flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 transition", f[x[0]] ? "border-primary bg-primary-soft text-primary" : "bg-card")}>
                  <input type="checkbox" className="accent-primary" checked={f[x[0]]} onChange={(e) => s.setWi(x[0], e.target.checked)} />{T(x[1], x[2])}
                </label>
              ))}
            </div>
            <label className="mt-3 block text-sm">{T("Income deviation", "Inkomensafwijking")}: <b>{f.inc}%</b>
              <input type="range" min={0} max={100} value={f.inc} className="mt-1 w-full accent-primary" onChange={(e) => s.setWi("inc", +e.target.value)} />
            </label>
            <div className="mt-2 grid gap-2 font-mono text-sm font-semibold tabular-nums sm:grid-cols-2">
              <div className="rounded-lg border bg-card p-2">{T("Saved score", "Opgeslagen score")}: {abst ? T("no AI score issued", "geen AI-score afgegeven") : legacy ? s0.toFixed(2) : `${(s0 * 100).toFixed(1)}%`}</div>
              <div className="rounded-lg border border-dashed bg-card p-2">{T("What-if score", "Wat-als-score")}: {abstains(f, s.mode) ? T("hidden (AI abstains)", "verborgen (AI onthoudt zich)") : legacy ? sc.toFixed(2) : `${(sc * 100).toFixed(1)}%`}</div>
            </div>
            <div className="mt-2 text-sm font-semibold">{T("Counterfactuals: smallest changes that lower the score", "Contrafeitelijk: kleinste wijzigingen die de score verlagen")}</div>
            <ul className="ml-5 mt-1 list-disc text-sm">
              {cf.length ? cf.map((x) => <li key={x.key}>{T(cfLabels[x.key][0], cfLabels[x.key][1])} → {abstains({ ...f, [x.key]: false }, s.mode) ? <b>{T("still no AI score", "nog geen AI-score")}</b> : <><b className={bandText[band(x.s)]}>{legacy ? x.s.toFixed(2) : `${(x.s * 100).toFixed(1)}%`}</b> ({legacy ? flagText(x.s) : BN[band(x.s)]?.[L]})</>}</li>)
                : <li>{T("No correctable factor left.", "Geen herstelbare factor meer.")}</li>}
            </ul>
          </div>}
        </Card></>}

        {revealed && <>
        {legacy && reconstructionNote}
        <Card>
          <CardTitle icon={Grid3x3}>{T("Attribution heatmap across the queue", "Attributie-heatmap over de wachtrij")}</CardTitle>
          <div className="overflow-x-auto">
            <div className="max-w-full overflow-x-auto"><table className="w-full border-separate border-spacing-1 text-xs">
              <thead><tr><th />{contrib(c.f, lang, s.ctx(id)).slice(1).map((x) => <th key={x.k} className="px-1 text-left font-semibold text-muted-foreground">{x.k.replace(/ \d+%$/, "")}</th>)}<th className="text-muted-foreground">{T("Score", "Score")}</th></tr></thead>
              <tbody>
                {Object.entries(s.cases).map(([k, x]) => {
                  const cc = contrib(x.f, lang, s.ctx(k)).slice(1), tot = score(x.f, s.ctx(k));
                  return (
                    <tr key={k} className={cn(k === id && "outline outline-2 outline-primary")}>
                      <td className="pr-2 font-mono font-bold">{k}</td>
                      {abstains(x.f, s.mode) ? cc.map((v) => <td key={v.k} className="h-9 rounded-md bg-muted text-center font-semibold text-muted-foreground" title={T("No AI score issued", "Geen AI-score afgegeven")}>—</td>) : cc.map((v) => (
                        <td key={v.k} title={`${k} · ${v.k}: ${shapText(v.v)}`} className="h-9 rounded-md text-center font-semibold tabular-nums transition hover:scale-105"
                          style={{ background: `color-mix(in oklab, var(--primary) ${Math.round(Math.min(100, (Math.abs(v.v) / 0.5) * 100))}%, var(--muted))`, color: Math.abs(v.v) > 0.2 ? "var(--primary-foreground)" : "var(--foreground)" }}>{shapText(v.v)}</td>
                      ))}
                      {abstains(x.f, s.mode) ? <td className="text-center font-bold text-muted-foreground" title={T("No AI score issued", "Geen AI-score afgegeven")}>—</td> : <td className={cn("text-center font-bold tabular-nums", bandText[band(tot)])}>{legacy ? tot.toFixed(2) : `${(tot * 100).toFixed(1)}%`}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{T("Cells are SHAP values in log-odds, not percentage points. Shows saved case predictions, not what-if settings. Rows show — where the AI issued no score.", "Cellen zijn SHAP-waarden in log-odds, geen procentpunten. Toont opgeslagen voorspellingen, niet de wat-als-instellingen. Rijen tonen — waar de AI geen score gaf.")}</p>
        </Card></>}

        <Card>
          <CardTitle icon={UserCheck}>{T("Human-in-the-loop decision gate", "Menselijke beslispoort")}</CardTitle>
          {d ? (
            <div className="rounded-lg border border-success/40 bg-success-soft p-4 text-sm">
              <CheckCircle2 className="mr-1 inline h-4 w-4 align-[-3px] text-success" />
              <Pill tone={STATUS[d.choice][2]}>{T(STATUS[d.choice][0], STATUS[d.choice][1])}</Pill> <b>{T("Decision recorded", "Besluit vastgelegd")}:</b> {T(...(REC.find((x) => x[0] === d.choice)!.slice(1) as [string, string]))}{" "}
              {d.noScore ? <span className="font-bold">({T("Human decision (no AI score)", "Menselijk besluit (geen AI-score)")})</span> : d.ov && <span className="font-bold text-warning">({T("human override of AI", "menselijke overrule van AI")})</span>}
              <p className="mt-1 italic">“{d.reason}”</p>
              {letterAllowed(d) ? <Btn variant="outline" className="mt-3" onClick={() => setLetter(true)}><Gavel className="h-4 w-4" />{T("Generate Beschikking letter", "Beschikking genereren")}</Btn>
                : <p role="status" className="mt-3 rounded-lg border border-warning/50 bg-warning-soft p-2 text-foreground">{T("No decision letter can be generated: this final decision was recorded without an AI score while the AI issued no score.", "Er kan geen beschikking worden gegenereerd: dit eindbesluit is vastgelegd zonder AI-score terwijl de AI geen score gaf.")}</p>}
              {canReopen(d, c.f, s.mode) && <div className="mt-3 border-t border-success/30 pt-3"><p className="mb-2 text-foreground">{T("The missing evidence has been supplied and the AI now issues a score. You can reopen this case to take a final decision.", "Het ontbrekende bewijs is aangeleverd en de AI geeft nu een score. U kunt deze zaak heropenen om een eindbesluit te nemen.")}</p><Btn variant="outline" onClick={s.reopen}>{T("Reopen for a final decision", "Heropenen voor eindbesluit")}</Btn></div>}
            </div>
          ) : legacy ? (
            <div className="rounded-lg border-2 border-destructive bg-destructive-soft p-4 text-sm text-destructive">
              <Lock className="mr-1 inline h-4 w-4 align-[-3px]" /><b>{T("Human override locked.", "Menselijke overrule geblokkeerd.")}</b> {T("In 2019 the model's flag triggered an automatic benefit freeze and full recovery. No caseworker justification was required or possible. (Simulated behaviour in this academic reconstruction.)", "In 2019 leidde een markering automatisch tot stopzetting en volledige terugvordering. Er was geen motivering van een medewerker nodig of mogelijk. (Gesimuleerd gedrag in deze academische reconstructie.)")}
              <div className="mt-3 flex flex-wrap items-center gap-4"><Stamp tone="destructive">{band(s0) >= 1 ? T("Auto-freeze executed", "Automatisch bevroren") : T("Auto-approved", "Automatisch toegekend")}</Stamp><Btn variant="outline" onClick={() => setNotice(true)}><Gavel className="h-4 w-4" />{T("View 2019 automated notice", "Bekijk geautomatiseerde kennisgeving 2019")}</Btn></div>
            </div>
          ) : (
            <>
              {revealed && <p className="mb-3 text-sm">{abst ? T("No AI recommendation: evidence incomplete or estimate uncertain. Approving or rejecting is not possible while the AI issues no score; you can hold the case to request evidence, or escalate it.", "Geen AI-aanbeveling: bewijs onvolledig of schatting onzeker. Toekennen of afwijzen kan niet zolang de AI geen score geeft; u kunt de zaak aanhouden om bewijs op te vragen, of escaleren.") : <>{T("The AI explains the estimate only", "De AI legt alleen de schatting uit")}. {T("You decide.", "U beslist.")}</>}</p>}
            {id === "C-1044" && <p className="mb-3 text-sm">{T("Holding to request missing evidence is not rejection, proof of fraud or an adverse final decision.", "Aanhouden om bewijs op te vragen is geen afwijzing, geen bewijs van fraude en geen nadelig eindbesluit.")}</p>}
              <div role="radiogroup" aria-label={T("Your decision", "Uw besluit")} className="space-y-2">
                {REC.map((x) => { const blocked = choiceBlocked(x[0], c.f, s.mode); return (
                  <label key={x[0]} className={cn("flex cursor-pointer flex-wrap items-center gap-3 rounded-lg border p-3 text-sm transition hover:border-primary/50", s.choice === x[0] && "border-primary bg-primary-soft", blocked && "cursor-not-allowed opacity-60")}>
                    <input type="radio" name="ch" className="accent-primary" disabled={blocked} checked={s.choice === x[0]} onChange={() => s.setChoice(x[0])} />
                    {T(x[1], x[2])}{blocked && <span className="text-xs font-semibold">{T("Not available: no final decision while the AI issues no score.", "Niet beschikbaar: geen eindbesluit zolang de AI geen score geeft.")}</span>}
                  </label>
                ); })}
              </div>
              {s.prelim[id] && <p className="mb-2 text-xs text-muted-foreground">{T("Your preliminary assessment", "Uw voorlopige beoordeling")}: <b>{T(...(REC.find((x) => x[0] === s.prelim[id])!.slice(1) as [string, string]))}</b></p>}
              {ov && <div className="mt-2 text-sm font-medium text-foreground"><AlertTriangle className="mr-1 inline h-4 w-4 align-[-3px] text-warning" />{T("You are overriding the AI. State why.", "U overrulet de AI. Motiveer waarom.")}
                <select aria-label={T("Override reason", "Reden overrule")} value={s.cat} onChange={(e) => s.setCat(e.target.value as OverrideCat)} className="ml-2 rounded border bg-card px-2 py-1 text-xs">
                  <option value="">{T("Reason category…", "Redencategorie…")}</option>{cats.map((x) => <option key={x[0]} value={x[0]}>{T(x[1], x[2])}</option>)}</select></div>}
              <textarea className="mt-3 w-full rounded-lg border bg-card p-3 text-sm" rows={3} value={s.reason} onChange={(e) => s.setReason(e.target.value)}
                aria-label={T("Written justification", "Schriftelijke motivering")} aria-describedby="reason-hint" placeholder={T(`Written justification (min. ${MIN_REASON} characters)`, `Schriftelijke motivering (min. ${MIN_REASON} tekens)`)} />
              <div className="flex flex-wrap justify-between gap-2 text-xs"><span id="reason-hint" className="text-muted-foreground">{T(`Required: at least ${MIN_REASON} characters in your own words, so the decision rests on your reasoning and not only on the score.`, `Verplicht: minstens ${MIN_REASON} tekens in uw eigen woorden, zodat het besluit op uw motivering berust en niet alleen op de score.`)}</span><span className={cn("tabular-nums", s.reason.trim().length >= MIN_REASON ? "text-success-strong" : "text-muted-foreground")}>{s.reason.trim().length}/{MIN_REASON}</span></div>
              <label className="my-2 flex gap-2 text-sm"><input type="checkbox" className="accent-primary" checked={s.ack} onChange={(e) => s.setAck(e.target.checked)} />{T("I reviewed the underlying documents myself, not only the score.", "Ik heb de onderliggende stukken zelf beoordeeld, niet alleen de score.")}</label>
              <fieldset className="my-3 rounded-lg border bg-surface p-3">
                <legend className="px-1 text-xs font-bold text-primary">{T("Awb administrative-law compliance gate", "Awb-nalevingspoort bestuursrecht")}</legend>
                {AWB.map((a, i) => (
                  <label key={a[0]} className="flex gap-2 py-1 text-sm"><input type="checkbox" className="accent-primary" checked={s.awb[i]} onChange={(e) => s.setAwb((w) => w.map((v, j) => (j === i ? e.target.checked : v)))} />
                    <span><b className="font-mono text-xs text-primary">{a[0]}</b> {T(a[1], a[2])}</span></label>
                ))}
              </fieldset>
              <Btn aria-describedby="decision-missing" disabled={missing.length > 0} onClick={s.submitDec}>{T("Record decision", "Besluit vastleggen")}</Btn>
              <div id="decision-missing" role="status" aria-live="polite" className="mt-2 text-xs">{missing.length > 0 && <><b>{T("Still needed before you can record the decision:", "Nog nodig voordat u het besluit kunt vastleggen:")}</b><ul className="ml-5 list-disc">{missing.map((m) => <li key={m}>{m}</li>)}</ul></>}</div>
            </>
          )}
        </Card>
      </div>

      {/* Governance */}
      <div className="min-w-0 space-y-5 self-start lg:col-span-3">
        <Card>
          <CardTitle icon={Scale}>{T("Demographic parity monitor", "Monitor demografische pariteit")}</CardTitle>
          <p className="-mt-2 mb-1 text-xs text-muted-foreground">{T("Synthetic scenario data", "Synthetische scenariodata")}</p>
          <div className="flex justify-center"><Gauge value={p.ratio} color={p.ratio >= 0.8 ? "var(--success)" : "var(--destructive)"} label={T("Fairness ratio", "Eerlijkheidsratio")} display={p.ratio.toFixed(2)} /></div>
          <div className="h-36">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pdata} layout="vertical" margin={{ left: 0, right: 12 }}>
                <XAxis type="number" domain={[0, legacy ? 30 : 20]} tickFormatter={(v) => `${v}%`} fontSize={11} stroke="var(--muted-foreground)" />
                <YAxis type="category" dataKey="g" width={64} fontSize={11} stroke="var(--muted-foreground)" />
                <Tooltip cursor={{ fill: "var(--primary-soft)" }} content={({ payload }) => payload?.[0] ? (
                  <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-lg">
                    <div className="font-semibold">{payload[0].payload.full}</div>
                    <div>n={payload[0].payload.n}, {payload[0].payload.fl} {T("flagged", "gemarkeerd")}</div>
                    <div className="font-bold">{payload[0].payload.rate.toFixed(2)}%</div>
                  </div>) : null} />
                <ReferenceLine x={p.a * 100 * 0.8} stroke="var(--accent)" strokeDasharray="3 3" />
                <RBar dataKey="rate" radius={[0, 6, 6, 0]} animationDuration={700}>
                  {pdata.map((_, i) => <Cell key={i} fill={i ? "var(--accent)" : "var(--primary)"} />)}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mb-3 space-y-1 text-xs text-muted-foreground">
            {pdata.map((x) => <div key={x.g} className="flex justify-between"><span>{x.full} · n={x.n}, {x.fl} {T("flagged", "gemarkeerd")}</span><b className="text-foreground">{x.rate.toFixed(1)}%</b></div>)}
          </div>
          <div className={cn("rounded-lg p-2.5 text-sm font-semibold", p.ratio >= 0.8 ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive")}>
            {T("Flag-rate ratio", "Verhouding markeringspercentage")}: {p.ratio.toFixed(2)} {p.ratio >= 0.8 ? T("(passes 0.80 rule)", "(voldoet aan 0,80-regel)") : T("(below 0.80: audit required)", "(onder 0,80: audit nodig)")}
          </div>
        </Card>
        <Card>
          <CardTitle icon={ScrollText} right={<span className="flex items-center gap-1 text-xs font-semibold text-success"><span className="h-2 w-2 animate-pulse rounded-full bg-success" />{T("Live", "Actueel")}</span>}>{T("Live audit log", "Actueel auditlog")}</CardTitle>
          <ol className="relative space-y-3 border-l pl-4">
            {s.audit.slice(0, 8).map((a) => (
              <li key={a.h} className="animate-fade text-xs">
                <span className="absolute -left-[5px] mt-1 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
                <div><b>{a.d}</b> <span className="text-muted-foreground">{actorLabel(a.actor, lang)}</span></div>
                <div className="font-semibold text-primary">{a.action}</div>
                <div className="break-words text-foreground/80">{auditDetail(a, lang)}</div>
                <div className="font-mono text-muted-foreground">#{a.h}</div>
              </li>
            ))}
          </ol>
          {lang === "nl" && <p className="mt-2 text-xs text-muted-foreground">Logregels worden in het Engels vastgelegd, zodat de hashketen in beide talen gelijk blijft.</p>}
        </Card>
      </div>
      {d && <Beschikking open={letter} onOpenChange={setLetter} id={id} c={c} d={d} />}
      {legacy && <LegacyNotice open={notice} onOpenChange={setNotice} id={id} c={c} />}
    </div>
  );
}
