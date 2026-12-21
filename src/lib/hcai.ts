// Pure HCAI prototype logic ported 1:1 from the original single-file prototype.
import { mlAdvisory, featureLabel, MODEL_2026, predictModel, mlInputFrom, EVALUATION } from "./ml";
export type Lang = "en" | "nl";
export type Factors = { sig: boolean; cle: boolean; doc: boolean; inc: number };
export type CaseRec = { name: string; nat: string; grp: "A" | "B"; amt: number; story: [string, string]; f: Factors; upload?: UploadedFile };
export type Choice = "approve" | "info" | "escalate" | "reject";
export type OverrideCat = "clerical" | "evidence" | "context" | "model";
export type Decision = { choice: Choice; reason: string; ov: boolean; s: number; noScore?: boolean; cat?: OverrideCat; prelim?: Choice; secs?: number };
export type AuditEntry = { d: string; actor: string; action: string; detail: string; h: string };

export const tr = (lang: Lang) => (e: string, n: string) => (lang === "nl" ? n : e);

export const INITIAL_CASES: Record<string, CaseRec> = {
  "C-1041": { name: "Applicant K.A.", nat: "NL + GH (dual)", grp: "B", amt: 412, story: ["Dual-nationality parent; no irregularities in file.", "Ouder met dubbele nationaliteit; geen onregelmatigheden in het dossier."], f: { sig: false, cle: false, doc: false, inc: 8 } },
  "C-1042": { name: "Applicant M.D.", nat: "NL", grp: "A", amt: 365, story: ["Annual form submitted without a signature.", "Jaarformulier zonder handtekening ingediend."], f: { sig: true, cle: false, doc: false, inc: 5 } },
  "C-1043": { name: "Applicant S.B.", nat: "NL + MA (dual)", grp: "B", amt: 298, story: ["Typo in bank account number; one payslip missing.", "Typfout in rekeningnummer; één loonstrook ontbreekt."], f: { sig: false, cle: true, doc: true, inc: 12 } },
  "C-1044": { name: "Applicant J.V.", nat: "NL", grp: "A", amt: 520, story: ["Reported income differs strongly from employer data.", "Opgegeven inkomen wijkt sterk af van gegevens werkgever."], f: { sig: true, cle: false, doc: true, inc: 70 } },
};
export const INITIAL_G = { A: { n: 480, f: 52 }, B: { n: 210, f: 24 } };

export type Contrib = { k: string; v: number; key?: keyof Factors | "nat" | "pc"; legacy?: boolean };
export type Mode = "2026" | "2019";
export type Ctx = { mode: Mode; presumption: boolean; grp: "A" | "B" };
export const DEFAULT_CTX: Ctx = { mode: "2026", presumption: false, grp: "A" };
const KEYS = { sig: "sig", cle: "cle", doc: "doc", inc100: "inc", nat_b: "nat", pc_risk: "pc" } as const;
/** Trained-model SHAP contributions (log-odds); the first row is the model base value. */
export function contrib(f: Factors, lang: Lang = "en", ctx: Ctx = DEFAULT_CTX): Contrib[] {
  const pred = mlAdvisory(f, ctx).prediction;
  return [
    { k: tr(lang)("Model base value", "Basiswaarde model"), v: pred.base },
    ...pred.contributions.map((c) => ({ k: featureLabel(c.feature, lang), v: c.shap, key: KEYS[c.feature as keyof typeof KEYS], legacy: c.feature === "nat_b" || c.feature === "pc_risk" })),
  ];
}
export const legacyDrivers = (f: Factors, lang: Lang = "en", ctx: Ctx = DEFAULT_CTX): Contrib[] =>
  contrib(f, lang, ctx).slice(1).filter((x) => x.v > 0);
/** Probability from the trained model of the selected mode. */
export const score = (f: Factors, ctx: Ctx = DEFAULT_CTX) => mlAdvisory(f, ctx).prediction.p;
/** 0 = below the trained model's review threshold, 2 = at or above it. */
export const band = (s: number): 0 | 1 | 2 => (s < MODEL_2026.threshold ? 0 : 2);
export const BN: [string, string][] = [["Below review threshold", "Onder de beoordelingsdrempel"], ["Near review threshold", "Rond de beoordelingsdrempel"], ["Above review threshold: human review", "Boven de beoordelingsdrempel: menselijke beoordeling"]];
export const REC: [Choice, string, string][] = [["approve", "Approve allowance", "Toeslag toekennen"], ["info", "Hold & request missing evidence", "Opschorten / aanvullend onderzoek"], ["escalate", "Escalate to senior reviewer", "Escalatie naar senior beoordelaar"], ["reject", "Reject application", "Aanvraag afwijzen"]];
export const rec = (s: number) => REC[band(s)];

/** djb2-style chained hash; returns [hex, nextState]. */
export function chainHash(s: string, H: number): [string, number] {
  for (let i = 0; i < s.length; i++) H = ((H << 5) + H + s.charCodeAt(i)) >>> 0;
  return [H.toString(16).padStart(8, "0"), H];
}
export function parity(G: typeof INITIAL_G) {
  const a = G.A.f / G.A.n, b = G.B.f / G.B.n;
  return { a, b, ratio: Math.min(a, b) / Math.max(a, b) };
}
/** Minimum written rationale length (automation-bias safeguard). */
export const MIN_REASON = 50;
export const reasonOk = (choice: string, reason: string, ack: boolean) => !!choice && reason.trim().length >= MIN_REASON && ack;
export function counterfactuals(f: Factors, ctx: Ctx = DEFAULT_CTX) {
  return (["sig", "cle", "doc"] as const).filter((k) => f[k]).map((k) => ({ key: k, s: score({ ...f, [k]: false }, ctx) }));
}

/** Awb (General Administrative Law Act) principles a caseworker must confirm before deciding. */
export const AWB: [string, string, string][] = [
  ["Art. 3:2 Awb", "Carefulness: I gathered the relevant facts and documents.", "Zorgvuldigheid: ik heb de relevante feiten en stukken verzameld."],
  ["Art. 3:4 Awb", "Proportionality: consequences are not disproportionate to the aim.", "Evenredigheid: de gevolgen zijn niet onevenredig aan het doel."],
  ["Art. 3:46 Awb", "Reasoning: the decision rests on a sound, stated motivation.", "Motivering: het besluit berust op een deugdelijke motivering."],
];
export const decisionAllowed = (choice: string, reason: string, ack: boolean, awb: boolean[], mode: Mode) =>
  mode === "2026" && reasonOk(choice, reason, ack) && awb.length === AWB.length && awb.every(Boolean);

export async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** SHA-256 chain over ordered audit entries; no tree or immutable storage is claimed. */
export async function auditDigest(entries: string[]) {
  const chain: string[] = []; let previous = "";
  for (const entry of entries) { previous = await sha256(previous + "|" + entry); chain.push(previous); }
  return [chain, [previous]];
}

/** Status badge for a recorded decision, identical across queue, decision panel, letter and log. */
export const STATUS: Record<Choice, [string, string, 0 | 1 | 2]> = {
  approve: ["APPROVED", "TOEGEKEND", 0],
  info: ["ON HOLD / AWAITING EVIDENCE", "OPGESCHORT / WACHT OP BEWIJS", 1],
  escalate: ["ESCALATED TO SENIOR REVIEW", "GEËSCALEERD", 1],
  reject: ["REJECTED", "AFGEWEZEN", 2],
};


// ---------- Uncertainty & abstention ----------
/** Required evidence items; the two always-verified documents count alongside the payslip and signature. */
export type EvidenceItem = { key: "tax" | "contract" | "payslip" | "sig"; en: string; nl: string; ok: boolean };
export const evidenceItems = (f: Factors): EvidenceItem[] => [
  { key: "tax", en: "income tax return", nl: "loonaangifte", ok: true },
  { key: "contract", en: "childcare contract", nl: "kinderopvangcontract", ok: true },
  { key: "payslip", en: "payslip", nl: "loonstrook", ok: !f.doc },
  { key: "sig", en: "signed annual form", nl: "ondertekend jaarformulier", ok: !f.sig },
];
/** Share of required evidence items verified (verified documents and signature / all required items). */
export const completeness = (f: Factors) => { const items = evidenceItems(f); return items.filter((x) => x.ok).length / items.length; };
/** AI abstains below 3 of 4 verified items, i.e. when both the payslip and the signature are missing (unchanged rule). */
export const ABSTAIN_BELOW = 0.75;
/** Plain-language calculation shown wherever evidence completeness appears. */
export function completenessText(f: Factors, lang: Lang = "en") {
  const T = tr(lang), items = evidenceItems(f), docs = items.filter((x) => x.key !== "sig"), ok = docs.filter((x) => x.ok).length;
  const list = items.map((x) => `${T(x.en, x.nl)} ${x.ok ? "✓" : "✗"}`).join(", ");
  return T(`${ok} of ${docs.length} documents received; signature checked separately (${list}). The AI issues no score when both the payslip and the signature are missing, or the estimate is uncertain.`,
    `${ok} van ${docs.length} documenten ontvangen; handtekening apart gecontroleerd (${list}). De AI geeft geen score als zowel de loonstrook als de handtekening ontbreekt, of bij een onzekere schatting.`);
}
/** Dossier summary that always names a missing signature or document still present in the factor list. */
export function caseSummary(c: CaseRec, lang: Lang = "en") {
  const nl = lang === "nl";
  let out = (nl ? c.story[1] : c.story[0]).replace(/\.\s*$/, "");
  if (c.f.sig && !/signature|handtekening/i.test(out)) out += nl ? "; handtekening ontbreekt op het jaarformulier" : "; signature missing on the annual form";
  if (c.f.doc && !/payslip|document|loonstrook/i.test(out)) out += nl ? "; één loonstrook ontbreekt" : "; one payslip missing";
  return out + ".";
}
/** Display name and nationality label of a synthetic applicant in the selected language. */
export const caseName = (c: CaseRec, lang: Lang = "en") => (lang === "nl" ? c.name.replace("Applicant", "Aanvrager") : c.name);
export const caseNat = (c: CaseRec, lang: Lang = "en") => (lang === "nl" ? c.nat.replace("(dual)", "(dubbel)") : c.nat);
/** Audit actors as shown in Dutch; the stored record keeps the original code. */
export const actorLabel = (a: string, lang: Lang = "en") => (lang === "nl" ? ({ SYSTEM: "SYSTEEM", CASEWORKER: "MEDEWERKER", CITIZEN: "BURGER", DPO: "FG", AUDITOR: "AUDITOR" } as Record<string, string>)[a] ?? a : a);
/** Single label for any Legacy 2019 result, used in every portal. */
export const legacyLabel = (s: number, lang: Lang = "en") => band(s) >= 1
  ? tr(lang)("Flagged: automatic freeze", "Gemarkeerd: automatische stop")
  : tr(lang)("Not flagged: automatic approval", "Niet gemarkeerd: automatische toekenning");
export const abstains = (f: Factors, mode: Mode) => mode === "2026" && (completeness(f) < ABSTAIN_BELOW || predictModel(MODEL_2026, mlInputFrom(f, "A")).uncertain);
/** Separate saved dossier scoring from browser-local what-if inputs. */
export const caseworkerScores = (saved: Factors, whatIf: Factors, ctx: Ctx) => ({ saved: score(saved, ctx), whatIf: score(whatIf, ctx) });
export const assessmentVisible = (mode: Mode, preliminary: string, decided: boolean) => mode === "2019" || !!preliminary || decided;
export const humanOverride = (choice: string, f: Factors, ctx: Ctx) => !abstains(f, ctx.mode) && (band(score(f, ctx)) === 0 ? choice === "escalate" || choice === "reject" : choice === "approve");
/** Half-width of the trained 2026 model's 90% bootstrap interval. */
export const uncertainty = (f: Factors) => { const p = mlAdvisory(f, DEFAULT_CTX).prediction; return (p.hi - p.lo) / 2; };

// ---------- Oversight ----------
export const overrideRate = (ds: Decision[]) => (ds.length ? ds.filter((d) => d.ov).length / ds.length : 0);
/** Override rate, counts and chart series from one source: saved decisions where the AI issued a score. */
export function overrideStats(ds: Decision[]) {
  const scored = ds.filter((d) => !d.noScore);
  let n = 0;
  const series = scored.map((d, i) => { if (d.ov) n++; return { i: i + 1, overrides: n, decisions: i + 1, rate: n / (i + 1) }; });
  return { overrides: n, decisions: scored.length, excluded: ds.length - scored.length, rate: scored.length ? n / scored.length : 0, series };
}
const groups = (mode: Mode) => (mode === "2019" ? EVALUATION.legacy_2019_model : EVALUATION.hcai_2026_model).vs_ground_truth.fairness_by_nationality_group.groups;
/** Flag rate per nationality group on the held-out test set (evaluation.json). */
export function modeParity(mode: Mode) {
  const g = groups(mode), A = g["A"]!, B = g["B"]!, a = A.selection_rate, b = B.selection_rate;
  return { a, b, ratio: Math.min(a, b) / Math.max(a, b), g: { A: { n: A.n, f: A.tp + A.fp }, B: { n: B.n, f: B.tp + B.fp } } };
}
export const overrideAlert = (rate: number, n: number): "none" | "low" | "high" | "ok" => (n === 0 ? "none" : rate < 0.05 ? "low" : rate > 0.4 ? "high" : "ok");

/** False-positive rate per nationality group on the held-out test set (evaluation.json). */
export function fprParity(mode: Mode) {
  const g = groups(mode), A = g["A"]!, B = g["B"]!, a = A.fpr!, b = B.fpr!;
  return { a, b, ratio: b / a, g: { A: { fp: A.fp, neg: A.fp + A.tn }, B: { fp: B.fp, neg: B.fp + B.tn } } };
}

/** Workflow gate also validates independent assessment and override classification. */
export function reviewAllowed(choice: string, reason: string, ack: boolean, awb: boolean[], mode: Mode, preliminary: string, override: boolean, category: string) {
  return decisionAllowed(choice, reason, ack, awb, mode) && !!preliminary && (!override || !!category);
}

// ---------- Mode-labelled assurance claims ----------
/** Page-title assurance seals: each mode states only what the demonstration actually shows. */
export type Seal = { key: "oversight" | "blind" | "digid"; en: string; nl: string; danger: boolean };
export const SEALS: Record<Mode, Seal[]> = {
  "2026": [
    { key: "oversight", en: "Human oversight design: EU AI Act Art. 14", nl: "Ontwerp menselijk toezicht: EU AI-verordening art. 14", danger: false },
    { key: "blind", en: "Blind processing: nationality excluded from scoring", nl: "Blinde verwerking: nationaliteit uitgesloten van scoring", danger: false },
    { key: "digid", en: "DigiD session: simulated, no credentials", nl: "DigiD-sessie: gesimuleerd, geen inloggegevens", danger: false },
  ],
  "2019": [
    { key: "oversight", en: "Human oversight: absent", nl: "Menselijk toezicht: afwezig", danger: true },
    { key: "blind", en: "Blind processing: OFF – nationality and postcode used", nl: "Blinde verwerking: UIT – nationaliteit en postcode gebruikt", danger: true },
    { key: "digid", en: "DigiD session: simulated", nl: "DigiD-sessie: gesimuleerd", danger: false },
  ],
};

/** Art. 14 oversight checklist rows; ok = false renders the red cross. */
export type Check = { en: string; nl: string; ok: boolean };
export const OVERSIGHT_CHECKS: Record<Mode, Check[]> = {
  "2026": [
    { en: "Human can override any output", nl: "Mens kan elke uitkomst overrulen", ok: true },
    { en: "Automation-bias warning shown", nl: "Waarschuwing automatiseringsbias getoond", ok: true },
    { en: "Stop / disregard control available", nl: "Stop/negeer-knop beschikbaar", ok: true },
    { en: "Decisions logged tamper-evident", nl: "Besluiten fraudebestendig gelogd", ok: true },
  ],
  "2019": [
    { en: "Human can override any output", nl: "Mens kan elke uitkomst overrulen", ok: false },
    { en: "Automation-bias warning shown", nl: "Waarschuwing automatiseringsbias getoond", ok: false },
    { en: "Stop / disregard control available", nl: "Stop/negeer-knop beschikbaar", ok: false },
    { en: "Decisions logged tamper-evident", nl: "Besluiten fraudebestendig gelogd", ok: false },
  ],
};

/** Data fairness check rows per mode; tone 0 = pass, 1 = monitor, 2 = fail. */
export type FairnessRow = { en: string; nl: string; tone: 0 | 1 | 2; noteEn: string; noteNl: string };
const FR_REP: FairnessRow = { en: "Representativeness", nl: "Representativiteit", tone: 1, noteEn: "Synthetic cohort mirrors group sizes; small urban sample.", noteNl: "Synthetisch cohort volgt groepsgroottes; kleine stedelijke steekproef." };
const FR_TIM: FairnessRow = { en: "Timeliness and recency", nl: "Actualiteit", tone: 1, noteEn: "Not assessed: synthetic data has no refresh cycle.", noteNl: "Niet beoordeeld: synthetische gegevens kennen geen verversingscyclus." };
export const FAIRNESS: Record<Mode, FairnessRow[]> = {
  "2026": [
    FR_REP,
    { en: "Fit-for-purpose and sufficiency", nl: "Geschiktheid en toereikendheid", tone: 0, noteEn: "Only eligibility evidence is used; no origin data.", noteNl: "Alleen bewijs voor recht wordt gebruikt; geen herkomstgegevens." },
    { en: "Source integrity and measurement accuracy", nl: "Bronintegriteit en meetnauwkeurigheid", tone: 1, noteEn: "Employer income feeds can lag; OCR confidence logged.", noteNl: "Inkomensgegevens van werkgevers lopen soms achter; OCR-betrouwbaarheid gelogd." },
    FR_TIM,
    { en: "Relevance, appropriateness and domain knowledge", nl: "Relevantie, passendheid en domeinkennis", tone: 1, noteEn: "Synthetic training labels; the review by caseworkers and legal staff foreseen in the design has not been carried out.", noteNl: "Synthetische trainingslabels; de in het ontwerp voorziene beoordeling door medewerkers en juristen is niet uitgevoerd." },
  ],
  "2019": [
    FR_REP,
    { en: "Fit-for-purpose and sufficiency", nl: "Geschiktheid en toereikendheid", tone: 2, noteEn: "Fail: nationality and postcode used as inputs", noteNl: "Voldoet niet: nationaliteit en postcode gebruikt als invoer" },
    { en: "Source integrity and measurement accuracy", nl: "Bronintegriteit en meetnauwkeurigheid", tone: 2, noteEn: "Fail: administrative errors treated as fraud indicators", noteNl: "Voldoet niet: administratieve fouten behandeld als fraudesignaal" },
    FR_TIM,
    { en: "Relevance, appropriateness and domain knowledge", nl: "Relevantie, passendheid en domeinkennis", tone: 2, noteEn: "Fail: no caseworker or legal review of the model", noteNl: "Voldoet niet: geen beoordeling van het model door medewerkers of juristen" },
  ],
};

// ---------- Score reconciliation ----------
export const rawScore = (f: Factors, ctx: Ctx = DEFAULT_CTX) => score(f, ctx);
export function scoreSumText(f: Factors, lang: Lang = "en", ctx: Ctx = DEFAULT_CTX) {
  return tr(lang)(`Trained AI model prediction: ${ctx.mode === "2019" ? score(f, ctx).toFixed(2) : `${(score(f, ctx) * 100).toFixed(1)}%`} (factors are SHAP values in log-odds)`, `Voorspelling van het getrainde AI-model: ${ctx.mode === "2019" ? score(f, ctx).toFixed(2) : `${(score(f, ctx) * 100).toFixed(1)}%`} (factoren zijn SHAP-waarden in log-odds)`);
}

// ---------- Validation gates ----------
/** Final outcomes; holding and escalating are interim steps. */
export const isFinal = (choice: string) => choice === "approve" || choice === "reject";
/** No final decision (approve or reject) is available while the AI abstains: the evidence is insufficient to support one. */
export const choiceBlocked = (choice: string, f: Factors, mode: Mode) => isFinal(choice) && abstains(f, mode);
/** A final decision recorded without an AI score is unsupported, so no approval or rejection letter may be generated for it. */
export const letterAllowed = (d: Decision) => !(d.noScore && isFinal(d.choice));
/** An interim decision taken during abstention can be reopened once the missing evidence has been supplied. */
export const canReopen = (d: Decision | undefined, f: Factors, mode: Mode) => !!d && mode === "2026" && !!d.noScore && !isFinal(d.choice) && !abstains(f, mode);
/** Grounds a citizen can select for an objection; at least one is required. */
export const BEZWAAR_GROUNDS: [string, string, string][] = [
  ["3:2", "The facts were not carefully investigated.", "De feiten zijn niet zorgvuldig onderzocht."],
  ["3:4", "The consequences are disproportionate (full repayment for a small error).", "De gevolgen zijn onevenredig (volledige terugvordering voor een kleine fout)."],
  ["3:46", "The decision lacks an understandable motivation.", "Het besluit mist een begrijpelijke motivering."],
  ["1:1 Gw", "I suspect unequal treatment based on origin or postcode.", "Ik vermoed ongelijke behandeling op basis van afkomst of postcode."],
];
export const bezwaarAllowed = (grounds: string[], mode: Mode) => mode === "2026" && grounds.length > 0 && grounds.every((g) => BEZWAAR_GROUNDS.some((x) => x[0] === g));
/** Recalibration needs a written reason and an explicit confirmation, in 2026 mode only. */
export const MIN_RECAL_REASON = 20;
export const recalAllowed = (reason: string, confirmed: boolean, mode: Mode) => mode === "2026" && confirmed && reason.trim().length >= MIN_RECAL_REASON;

// ---------- Mode-separated records ----------
/** Everything a system mode records. Legacy 2019 and 2026 HCAI each own one; nothing is shared between them. */
export type ModeData = {
  cases: Record<string, CaseRec>; wi: Record<string, Factors>; dec: Record<string, Decision>; appeal: Record<string, boolean>;
  prelim: Record<string, Choice>; callback: Record<string, boolean>; audit: AuditEntry[]; H: number;
};
/** Saved state: per-mode records plus 2026 live flag counts. */
export type Store = { v: 4; modes: Record<Mode, ModeData>; G: typeof INITIAL_G };
export const AUDIT_SEED = 5381;
/** Adds one entry to a mode's hash chain (newest first). */
export function appendAudit(md: ModeData, d: string, actor: string, action: string, detail: string): ModeData {
  const [h, H] = chainHash(d + actor + action + detail + md.H, md.H);
  return { ...md, H, audit: [{ d, actor, action, detail, h }, ...md.audit] };
}
/** True when every entry's hash follows from the entry before it, back to the seed. */
export function verifyAudit(audit: AuditEntry[]) {
  let H = AUDIT_SEED;
  for (const e of audit.slice().reverse()) {
    const [h, next] = chainHash(e.d + e.actor + e.action + e.detail + H, H);
    if (h !== e.h) return false;
    H = next;
  }
  return true;
}
const PROXY_PURGE_TEXT: [string, string] = [
  "Nationality and postcode proxy variables excluded from the 2026 model prediction features; retained only where required for separate fairness evaluation.",
  "Proxyvariabelen nationaliteit en postcode uitgesloten van de voorspellingskenmerken van het model van 2026; alleen bewaard waar nodig voor een aparte eerlijkheidsevaluatie.",
];
/** Display text of an audit entry; the stored record and its hash are never rewritten. */
export const auditDetail = (a: { action: string; detail: string }, lang: Lang = "en") =>
  a.action === "PROXY_PURGE" ? PROXY_PURGE_TEXT[lang === "nl" ? 1 : 0] : a.detail;
const FIRST_ENTRY: Record<Mode, [string, string, string]> = {
  "2026": ["SYSTEM", "PROXY_PURGE", PROXY_PURGE_TEXT[0]],
  "2019": ["SYSTEM", "LEGACY_MODEL_LOADED", "Illustrative reconstruction of the 2019 model: nationality and postcode active as inputs; no human review step"],
};
export function freshMode(mode: Mode, d: string): ModeData {
  const cases = structuredClone(INITIAL_CASES);
  const wi = Object.fromEntries(Object.entries(cases).map(([k, c]) => [k, { ...c.f }]));
  return appendAudit({ cases, wi, dec: {}, appeal: {}, prelim: {}, callback: {}, audit: [], H: AUDIT_SEED }, d, ...FIRST_ENTRY[mode]);
}
export const initialStore = (d: string): Store => ({ v: 4, modes: { "2019": freshMode("2019", d), "2026": freshMode("2026", d) }, G: structuredClone(INITIAL_G) });
const isModeData = (x: unknown): x is ModeData => {
  const m = x as Partial<ModeData> | null;
  return !!m && typeof m === "object" && !!m.cases && !!m.wi && !!m.dec && !!m.appeal && !!m.prelim && !!m.callback && Array.isArray(m.audit) && typeof m.H === "number"
    && Object.keys(INITIAL_CASES).every((k) => !!m.cases?.[k] && !!m.wi?.[k]);
};
export const isStore = (x: unknown): x is Store => {
  const s = x as Partial<Store> | null;
  return !!s && typeof s === "object" && s.v === 4 && !!s.modes && isModeData(s.modes["2019"]) && isModeData(s.modes["2026"]) && !!s.G;
};
/** Moves a pre-separation save into the 2026 records (decisions were only possible there); 2019 starts clean. */
export function migrateStore(old: unknown, d: string): Store {
  const st = initialStore(d), o = (old ?? {}) as Partial<ModeData> & { G?: typeof INITIAL_G };
  let m = st.modes["2026"];
  const keep = <K extends "cases" | "wi">(k: K) => (o[k] && Object.keys(INITIAL_CASES).every((c) => !!o[k]?.[c]) ? o[k]! : m[k]);
  m = { ...m, cases: keep("cases"), wi: keep("wi"), dec: o.dec ?? {}, appeal: o.appeal ?? {}, prelim: o.prelim ?? {}, callback: o.callback ?? {} };
  if (Array.isArray(o.audit) && o.audit.length) {
    m = { ...m, audit: [], H: AUDIT_SEED };
    for (const e of o.audit.slice().reverse()) m = appendAudit(m, e.d, e.actor, e.action, e.detail);
  }
  return { ...st, modes: { ...st.modes, "2026": m }, G: o.G ?? st.G };
}

export type UploadedFile = { name: string; size: number; type: string };
export const UPLOAD_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
export const UPLOAD_MAX_BYTES = 2_800_000;
export const uploadError = (f: UploadedFile): "type" | "size" | null =>
  !UPLOAD_TYPES.includes(f.type) ? "type" : f.size <= 0 || f.size > UPLOAD_MAX_BYTES ? "size" : null;

/** One SHAP number format for every view. */
export const shapText = (v: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(2)}`;
