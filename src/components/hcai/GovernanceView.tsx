import { useEffect, useMemo, useState } from "react";
import { Activity, Database, Download, Hammer, Inbox, Link2, Map as MapIcon, Scale, ShieldCheck, ShieldX, SlidersHorizontal } from "lucide-react";
import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { contrib, shapText, FAIRNESS, OVERSIGHT_CHECKS, auditDigest, verifyAudit, fprParity, modeParity, overrideAlert, overrideStats } from "@/lib/hcai";
import { downloadSlide } from "@/lib/slides";
import { DpiaSummary } from "./Compliance";
import { cn } from "@/lib/utils";
import { Btn, Card, CardTitle, Gauge, Pill, Stamp, useT } from "./shared";
import type { Hcai } from "./state";
import { MlGovernancePanel } from "./MlPanels";
import regionalMap from "@/assets/netherlands_regional_map.png.asset.json";

// Stylised hex map: [code, city, col, row, legacy proxy risk 0..1]
const MUNI: [string, string, number, number, number][] = [
  ["9711", "Groningen", 6, 0, 0.35], ["8911", "Leeuwarden", 4, 0, 0.2], ["9401", "Assen", 6, 1, 0.15],
  ["1781", "Den Helder", 2, 1, 0.3], ["8011", "Zwolle", 5, 2, 0.2], ["1011", "Amsterdam", 3, 2, 0.75],
  ["1501", "Zaandam", 2, 2, 0.6], ["2011", "Haarlem", 2, 3, 0.4], ["3811", "Amersfoort", 4, 3, 0.25],
  ["7511", "Enschede", 6, 3, 0.45], ["2311", "Leiden", 2, 4, 0.3], ["3511", "Utrecht", 3, 4, 0.55],
  ["6811", "Arnhem", 5, 4, 0.4], ["2511", "Den Haag", 1, 5, 0.85], ["3011", "Rotterdam", 2, 5, 0.9],
  ["6511", "Nijmegen", 4, 5, 0.35], ["3311", "Dordrecht", 2, 6, 0.6], ["5211", "Den Bosch", 3, 6, 0.3],
  ["4331", "Middelburg", 0, 7, 0.2], ["4811", "Breda", 2, 7, 0.45], ["5611", "Eindhoven", 4, 7, 0.5],
  ["6211", "Maastricht", 4, 8, 0.4],
];

function hex(cx: number, cy: number, r: number) {
  return Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i + Math.PI / 6; return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`; }).join(" ");
}

export function GovernanceView({ s }: { s: Hcai }) {
  const T = useT();
  const legacy = s.mode === "2019";
  const [hover, setHover] = useState<(typeof MUNI)[number] | null>(MUNI[14]!);
  const p = modeParity(s.mode);
  const decided = Object.values(s.dec);
  const overrides = decided.filter((d) => d.ov).length;
  const overridePower = legacy ? 0 : 1;

  // Hash-chained audit log
  const leaves = useMemo(() => s.audit.slice().reverse().map((a) => `${a.d}|${a.actor}|${a.action}|${a.detail}|${a.h}`), [s.audit]);
  const [root, setRoot] = useState<string>("");
  const [tampered, setTamper] = useState<{ idx: number; root: string; mode: string } | null>(null);
  useEffect(() => { auditDigest(leaves).then((l) => setRoot(l.at(-1)![0]!)); }, [leaves]);
  const tamper = tampered?.mode === s.mode ? tampered : null;
  const runTamper = async () => {
    const idx = Math.min(1, leaves.length - 1);
    const forged = leaves.map((l, i) => (i === idx ? l.replace(/HUMAN_\w+|PROXY_PURGE|[A-Z_]{6,}/, "AUTO_APPROVE") + " [forged]" : l));
    const lv = await auditDigest(forged);
    setTamper({ mode: s.mode, idx, root: lv.at(-1)![0]! });
    s.log("AUDITOR", "TAMPER_TEST", `Entry #${idx + 1} altered in a sandbox copy; audit log root mismatch detected`);
  };

  const os = overrideStats(decided), rate = os.rate, series = os.series, alert = overrideAlert(rate, os.decisions);
  const catLabel: Record<string, [string, string]> = { clerical: ["Clerical error", "Administratieve fout"], evidence: ["New evidence", "Nieuw bewijs"], context: ["Circumstances", "Omstandigheden"], model: ["Model wrong", "Model onjuist"] };
  const cats = Object.entries(decided.filter((d) => d.ov).reduce<Record<string, number>>((a, d) => { const k = d.cat ?? "unspecified"; a[k] = (a[k] ?? 0) + 1; return a; }, {}));
  const queue = [
    ...Object.entries(s.dec).filter(([, d]) => d.ov).map(([k, d]) => ({ k, type: T("Caseworker override", "Overrule medewerker"), detail: d.reason, tone: 1 as const })),
    ...Object.keys(s.appeal).map((k) => ({ k, type: "Bezwaar", detail: T("Citizen objection: recovery paused", "Bezwaar burger: terugvordering gepauzeerd"), tone: 2 as const })),
    ...Object.keys(s.callback).map((k) => ({ k, type: T("Call-back request", "Terugbelverzoek"), detail: T("Citizen asked for human contact", "Burger vroeg om menselijk contact"), tone: 1 as const })),
  ];
  const chainOk = useMemo(() => verifyAudit(s.audit), [s.audit]);
  const fp = fprParity(s.mode);
  const [why, setWhy] = useState("");
  const st = [T("Pass", "Voldoet"), T("Monitor", "Monitoren"), T("Fail", "Voldoet niet")];

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <Card className="lg:col-span-7">
        <CardTitle icon={MapIcon} right={<Pill tone={legacy ? 2 : 0}>{legacy ? T("Proxy bias exposed", "Proxybias zichtbaar") : T("Design check (prototype, not a legal assessment)", "Ontwerpcontrole (prototype, geen juridische beoordeling)")}</Pill>}>
          {T("Postcode bias map: Netherlands", "Postcode-biaskaart: Nederland")} <span className="text-xs font-normal text-muted-foreground">· {T("Synthetic scenario data", "Synthetische scenariodata")}</span>
        </CardTitle>
        <div className="relative">
          <svg viewBox="0 0 420 480" className="mx-auto h-[480px] w-full max-w-lg">
            <image href={regionalMap.url} width="420" height="480" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none" />
            <rect width="420" height="480" className="fill-primary/5" />
            <text x="30" y="200" fontSize="10" className="fill-primary/40 italic">{T("North Sea", "Noordzee")}</text>
            {/* Illustrative silhouette: coastline, Zeeland delta, IJsselmeer, Wadden Islands */}
            <path d="M118 66 L150 40 L200 30 L262 28 L312 40 L338 70 L340 120 L322 150 L352 200 L360 250 L330 300 L300 330 L290 380 L272 440 L240 452 L236 410 L210 392 L160 400 L120 390 L80 400 L60 380 L74 360 L60 340 L86 322 L92 290 L110 250 L120 200 L112 140 Z" className="fill-card/10 stroke-primary/40" strokeWidth="1.5" />
            <path d="M180 96 L220 90 L236 130 L224 170 L196 174 L184 140 Z" className="fill-primary/10 stroke-primary/30" />
            <text x="190" y="138" fontSize="7" className="fill-primary/50 italic">IJsselmeer</text>
            {[[122, 22, 26], [160, 14, 22], [198, 10, 28], [240, 10, 24], [280, 14, 18]].map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height="6" rx="3" className="fill-card stroke-primary/40" />)}
            <path d="M60 340 L100 350 M66 372 L110 372" className="stroke-primary/30" strokeDasharray="3 3" />
            <path d="M120 200 L340 210 M110 290 L330 300" className="stroke-primary/15" strokeDasharray="2 4" />
            <g transform="translate(380 440)"><circle r="14" className="fill-card stroke-primary/40" /><path d="M0 -12 L4 0 L0 -3 L-4 0 Z" className="fill-primary" /><text y="-16" textAnchor="middle" fontSize="8" className="fill-primary font-bold">N</text></g>
            <g transform="translate(20 460)"><rect width="60" height="4" className="fill-primary/60" /><text y="-3" fontSize="7" className="fill-primary/70">0 — 50 km</text></g>
            <defs>
              <filter id="glow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            {MUNI.map((m) => {
              const [code, city, c, r, risk] = m;
              const cx = 72 + c * 42 + (r % 2 ? 21 : 0), cy = 62 + r * 44;
              const v = legacy ? risk : risk * 0.08;
              const fill = legacy ? `color-mix(in oklab, var(--destructive) ${Math.round(25 + v * 75)}%, var(--card))` : `color-mix(in oklab, var(--success) ${Math.round(30 + v * 200)}%, var(--card))`;
              return (
                <g key={code} onClick={() => setHover(m)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setHover(m); } }} aria-label={city} className="cursor-pointer">
                  <polygon points={hex(cx, cy, 24)} style={{ fill }} className={cn("stroke-card transition-all duration-700", hover?.[0] === code && "stroke-primary")} strokeWidth={hover?.[0] === code ? 3 : 2} filter={legacy && risk > 0.6 ? "url(#glow)" : undefined} />
                  <text x={cx} y={cy - 2} textAnchor="middle" fontSize="8" fontWeight="700" className="pointer-events-none fill-foreground font-mono">{code}</text>
                  <text x={cx} y={cy + 9} textAnchor="middle" fontSize="6" className="pointer-events-none fill-foreground">{city.slice(0, 10)}</text>
                </g>
              );
            })}
          </svg>
          {hover && (
            <div className="absolute left-3 top-3 rounded-lg border bg-popover p-3 text-xs shadow-lg">
              <div className="font-bold">{hover[1]} · {hover[0]}</div>
              <div className="mt-1 text-[11px] text-muted-foreground">{T("Synthetic scenario data", "Synthetische scenariodata")}</div>
            </div>
          )}
          {legacy && <Stamp tone="destructive" className="absolute bottom-6 right-4 text-xs">{T("Punitive fraud flag", "Punitieve fraudemarkering")}<br />{T("Instant benefit freeze", "Directe toeslagstop")}</Stamp>}
        </div>
        <p className="text-xs text-muted-foreground">{legacy
          ? T("2019: postcode acted as a hidden proxy for ethnicity, concentrating fraud flags in urban districts.", "2019: postcode werkte als verborgen proxy voor etniciteit en concentreerde fraudemarkeringen in stedelijke wijken.")
          : T("2026: postcode is not a model input. Residual proxy leakage has not been measured.", "2026: postcode is geen modelinvoer. Resterende proxylekkage is niet gemeten.")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{T("Map colours are an invented scenario showing how a postcode proxy can concentrate flags. They are not computed from data or from the models.", "De kaartkleuren zijn een verzonnen scenario dat laat zien hoe een postcodeproxy markeringen kan concentreren. Ze zijn niet berekend uit gegevens of uit de modellen.")}</p>
      </Card>

      <div className="space-y-5 lg:col-span-5">
        <Card>
          <CardTitle icon={Activity}>{T("Human oversight (EU AI Act Art. 14)", "Menselijk toezicht (EU AI-verordening art. 14)")}</CardTitle>
          <div className="grid sm:grid-cols-2 place-items-center gap-2">
            <Gauge value={overridePower} color={legacy ? "var(--destructive)" : "var(--success)"} label={T("Override power", "Overrulebevoegdheid")} display={legacy ? "0%" : "100%"} />
            <Gauge value={p.ratio} color={p.ratio >= 0.8 ? "var(--success)" : "var(--destructive)"} label={T("4/5 rule ratio", "4/5-regel ratio")} display={p.ratio.toFixed(2)} />
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[[T("Decisions", "Besluiten"), decided.length], [T("Overrides", "Overrules"), overrides], ["Bezwaar", Object.keys(s.appeal).length]].map(([k, v]) => (
              <div key={String(k)} className="rounded-lg bg-surface p-2"><dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{k}</dt><dd className="font-mono text-xl font-bold tabular-nums text-primary">{v}</dd></div>
            ))}
          </dl>
          <ul className="mt-3 space-y-1 text-xs">
            {OVERSIGHT_CHECKS[s.mode].map((c) => (
              <li key={c.en} className="flex items-center gap-2">{c.ok ? <ShieldCheck className="h-4 w-4 text-success" /> : <ShieldX className="h-4 w-4 text-destructive" />}{T(c.en, c.nl)}</li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardTitle icon={Link2} right={<Btn variant="outline" className="px-3 py-1.5" onClick={runTamper}><Hammer className="h-3.5 w-3.5" />{T("Corrupt simulated ledger (test)", "Gesimuleerd logboek corrumperen (test)")}</Btn>}>
            {T("Hash-chained audit log (SHA-256)", "Hashgeketend auditlogboek (SHA-256)")}
          </CardTitle>
          <div className="rounded-lg bg-primary p-3 font-mono text-[11px] text-primary-foreground">
            <div className="opacity-80">{T("Root hash", "Root-hash")} · {leaves.length} {T("entries", "regels")}</div>
            <div className="break-all">{root || "…"}</div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1 font-mono text-[11px]">
            {leaves.slice(0, 4).map((_, i) => (
              <span key={i} className="flex items-center gap-1">
                <span className={cn("rounded border px-2 py-1 font-bold", tamper?.idx === i ? "animate-pulse border-destructive bg-destructive-soft text-destructive line-through" : "border-success/40 bg-success-soft text-success")}>#{i + 1}</span>
                {i < Math.min(3, leaves.length - 1) && <span className={tamper && tamper.idx <= i ? "text-destructive" : "text-muted-foreground"}>→</span>}
              </span>
            ))}
            <Pill tone={tamper || !chainOk ? 2 : 0}>{tamper ? T("Broken", "Gebroken") : chainOk ? T(`Verified: ${s.audit.length} entries`, `Geverifieerd: ${s.audit.length} regels`) : T("Chain mismatch", "Keten klopt niet")}</Pill>
          </div>
          {tamper && (
            <div role="alert" className="mt-2 flex items-center justify-between gap-2 rounded-lg border-2 border-destructive bg-destructive-soft p-3 text-xs font-bold text-destructive">
              {T("Integrity breach (GDPR Art. 32): escalated to the DPO", "Integriteitsinbreuk (AVG art. 32): geëscaleerd naar de FG")}
              <Btn variant="outline" className="px-2 py-1 text-xs" onClick={() => setTamper(null)}>{T("Reset ledger", "Logboek herstellen")}</Btn>
            </div>
          )}
          {tamper && (
            <div className="mt-2 animate-fade rounded-lg border-2 border-destructive bg-destructive-soft p-3 font-mono text-[11px] text-destructive">
              <div className="font-sans text-xs font-bold">{T("Integrity violation detected", "Integriteitsschending gedetecteerd")} · {T("entry", "regel")} #{tamper.idx + 1}</div>
              <div className="break-all">{tamper.root}</div>
              <div className="mt-1 font-sans">{T("Forged root ≠ published root. The ledger is a demonstration only.", "Vervalste root ≠ gepubliceerde root. Het logboek is alleen een demonstratie.")}</div>
            </div>
          )}
          <ol className="mt-3 max-h-64 space-y-1 overflow-y-auto">
            {s.audit.slice().reverse().map((a, i) => (
              <li key={a.h + i} className={cn("flex items-center gap-2 rounded border px-2 py-1 text-xs", tamper?.idx === i ? "border-destructive bg-destructive-soft" : "bg-card")}>
                <span className="font-mono text-muted-foreground">#{i + 1}</span><span className="font-semibold text-primary">{a.action}</span><span className="ml-auto font-mono text-muted-foreground">{a.h}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">{T("Demo ledger stored in browser storage; tamper-evidence is simulated, not a production control.", "Demologboek opgeslagen in browseropslag; fraudebestendigheid is gesimuleerd, geen productiecontrole.")}</p>
        </Card>
      </div>

      {s.mode === "2019" && <Card className="lg:col-span-12">
        <CardTitle icon={Scale}>{T("Legacy 2019 technical reconstruction (SHAP, log-odds)", "Technische reconstructie 2019 (SHAP, log-odds)")}</CardTitle>
        <ul className="space-y-1 font-mono text-xs">{Object.entries(s.cases).map(([k, c]) => <li key={k}><b>{k}</b>: {contrib(c.f, s.lang, s.ctx(k)).map((x) => `${x.k} ${shapText(x.v)}`).join(", ")}</li>)}</ul>
      </Card>}

      <Card className="lg:col-span-7">
        <CardTitle icon={Inbox} right={<Pill tone="primary">{queue.length}</Pill>}>{T("Review queue (closed-loop feedback)", "Beoordelingswachtrij (gesloten feedbacklus)")}</CardTitle>
        {queue.length ? <ul className="max-h-60 space-y-1.5 overflow-y-auto text-sm">{queue.map((q, i) => <li key={i} className="flex flex-wrap items-center gap-2 rounded border p-2"><Pill tone={q.tone}>{q.type}</Pill><b className="font-mono text-xs">{q.k}</b><span className="line-clamp-1 min-w-0 flex-1 text-xs text-muted-foreground">{q.detail}</span></li>)}</ul>
          : <p className="text-sm text-muted-foreground">{T("No items yet. Overrides, objections and call-back requests appear here.", "Nog geen items. Overrules, bezwaren en terugbelverzoeken verschijnen hier.")}</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-sm font-semibold">{T("Override rate over time", "Overrulepercentage in de tijd")}: <span className="tabular-nums">{os.decisions ? `${(rate * 100).toFixed(0)}%` : "–"}</span></div>
            <p className="mb-1 text-xs text-muted-foreground">{T(`${os.overrides} overrides ÷ ${os.decisions} decisions with an AI score`, `${os.overrides} overrules ÷ ${os.decisions} besluiten met een AI-score`)}{os.excluded > 0 && T(` (${os.excluded} without an AI score not counted)`, ` (${os.excluded} zonder AI-score niet meegeteld)`)}. {T("The chart uses the same figures.", "De grafiek gebruikt dezelfde cijfers.")}</p>
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ left: -20, right: 8 }}>
                  <XAxis dataKey="i" fontSize={10} stroke="var(--muted-foreground)" />
                  <YAxis domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} fontSize={10} stroke="var(--muted-foreground)" />
                  <Tooltip formatter={(v: number, _n, item) => `${(v * 100).toFixed(0)}% (${item?.payload?.overrides}/${item?.payload?.decisions})`} />
                  <ReferenceLine y={0.05} stroke="var(--warning)" strokeDasharray="3 3" /><ReferenceLine y={0.4} stroke="var(--destructive)" strokeDasharray="3 3" />
                  <Line dataKey="rate" stroke="var(--primary)" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div role="status" className={cn("mt-1 rounded p-2 text-xs font-semibold", alert === "ok" ? "bg-success-soft text-success" : alert === "none" ? "bg-muted text-muted-foreground" : "bg-warning-soft text-foreground")}>
              {alert === "none" ? T("No decisions with an AI score yet.", "Nog geen besluiten met een AI-score.") : alert === "low" ? T("Below 5%: possible rubber-stamping. Check caseworkers review independently. A small sample (e.g. one decision) cannot establish a pattern.", "Onder 5%: mogelijk afstempelen. Controleer of medewerkers zelfstandig beoordelen. Een kleine steekproef (bijv. één besluit) toont geen patroon aan.") : alert === "high" ? T("Above 40%: possible model distrust or drift. Review the model.", "Boven 40%: mogelijk wantrouwen of drift. Beoordeel het model.") : T("Within the 5–40% range.", "Binnen de 5–40%-marge.")}
            </div>
          </div>
          <div>
            <div className="mb-1 text-sm font-semibold">{T("Override reasons", "Redenen overrule")}</div>
            {cats.length ? <ul className="space-y-1 text-xs">{cats.map(([k, n]) => <li key={k} className="flex justify-between rounded bg-surface px-2 py-1"><span>{catLabel[k] ? T(...catLabel[k]!) : T("Unspecified", "Niet opgegeven")}</span><b>{n}</b></li>)}</ul> : <p className="text-xs text-muted-foreground">–</p>}
          </div>
        </div>
      </Card>


      <Card className="lg:col-span-6">
        <CardTitle icon={Scale} right={<Btn variant="outline" className="px-3 py-1.5" onClick={() => downloadSlide("fairness-parity", T("Fairness and parity", "Eerlijkheid en pariteit"), [{ label: T("Four-fifths ratio", "Vier-vijfde-ratio"), value: p.ratio, max: 1, text: p.ratio.toFixed(2) }, { label: T("FPR ratio (Group B / Group A)", "FPR-ratio (Groep B / Groep A)"), value: fp.ratio, max: Math.max(1, fp.ratio), text: fp.ratio.toFixed(2) }, { label: "FPR A", value: fp.a, max: 0.5, text: (fp.a * 100).toFixed(1) + "%" }, { label: "FPR B", value: fp.b, max: 0.5, text: (fp.b * 100).toFixed(1) + "%", color: "destructive" }], s.mode + T(" mode · threshold 0.80 · Synthetic scenario data", " modus · grens 0,80 · Synthetische scenariodata"))}><Download className="h-3.5 w-3.5" />{T("Slide", "Dia")}</Btn>}>
          {T("Equalised odds: false-positive parity", "Equalised odds: pariteit fout-positieven")}
        </CardTitle>
        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded bg-surface p-2"><div className="text-xs text-muted-foreground">FPR {T("group A", "groep A")}</div><b className="tabular-nums">{(fp.a * 100).toFixed(1)}%</b></div>
          <div className="rounded bg-surface p-2"><div className="text-xs text-muted-foreground">FPR {T("group B", "groep B")}</div><b className="tabular-nums">{(fp.b * 100).toFixed(1)}%</b></div>
          <div className={cn("rounded p-2", fp.ratio >= 0.8 && fp.ratio <= 1.25 ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive")}><div className="text-xs">{T("FPR ratio (Group B / Group A)", "FPR-ratio (Groep B / Groep A)")}</div><b className="tabular-nums">{fp.ratio.toFixed(2)}</b></div>
        </div>
        <p className="mt-2 text-xs">{T("Four-fifths flag-rate ratio (lower ÷ higher)", "Vier-vijfde markeringsratio (laagste ÷ hoogste)")}: <b className="tabular-nums">{p.ratio.toFixed(2)}</b></p>
        <p className="mt-2 text-sm text-muted-foreground">{T("Why false positives matter: the 2019 harm centred on false accusations: innocent parents flagged as fraudsters. Equal flag rates alone can hide unequal false accusations.", "Waarom fout-positieven tellen: de schade in 2019 draaide om valse beschuldigingen: onschuldige ouders als fraudeur gemarkeerd. Gelijke markeringspercentages alleen kunnen ongelijke valse beschuldigingen verbergen.")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{T("Synthetic scenario data", "Synthetische scenariodata")}</p>
      </Card>

      <Card className="lg:col-span-6">
        <CardTitle icon={Database}>{T("Data fairness check", "Controle data-eerlijkheid")}</CardTitle>
        <ul className="space-y-2 text-sm">{FAIRNESS[s.mode].map((x) => <li key={x.en} className="rounded border p-2"><div className="flex items-center justify-between gap-2"><b>{T(x.en, x.nl)}</b><Pill tone={x.tone}>{st[x.tone]}</Pill></div><div className="text-xs text-muted-foreground">{T(x.noteEn, x.noteNl)}</div></li>)}</ul>
      </Card>

      <MlGovernancePanel mode={s.mode} />

      <Card className="lg:col-span-12"><DpiaSummary /></Card>
    </div>
  );
}
