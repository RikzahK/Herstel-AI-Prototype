import { uploadError, type UploadedFile } from "@/lib/hcai";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AWB, rec, score, tr, type Ctx, type Mode,
  type Choice, type Factors, type Lang, type OverrideCat, type ModeData, type Store,
  STATUS, abstains, REC, humanOverride, reviewAllowed,
  appendAudit, bezwaarAllowed, canReopen, choiceBlocked, initialStore, isStore, migrateStore } from "@/lib/hcai";

export type View = "A" | "B" | "D";
/** Shared records (synchronised between tabs). */
const KEY = "toeslagen-hcai-v4";
/** Per-tab preferences: language, selected mode, tour. Never synchronised, so tabs cannot fight over them. */
const PREFS = "toeslagen-hcai-prefs";
const OLD_KEYS = ["toeslagen-hcai-v3", "toeslagen-hcai-v2"];
const now = () => new Date().toLocaleTimeString();
type Log = [actor: string, action: string, detail: string];

export function useHcai() {
  const [view, setView] = useState<View>("A");
  const [lang, setLang] = useState<Lang>("en");
  const [cid, setCidRaw] = useState("C-1041");
  const [store, setStore] = useState<Store>(() => initialStore(now()));
  const [cat, setCat] = useState<OverrideCat | "">("");
  const openedAt = useRef<Record<string, number>>({});
  const [choice, setChoice] = useState<Choice | "">("");
  const [reason, setReason] = useState("");
  const [ack, setAck] = useState(false);
  const [awb, setAwb] = useState<boolean[]>(() => AWB.map(() => false));
  const [mode, setModeRaw] = useState<Mode>("2026");
  const [entered, setEntered] = useState(false);
  const [tour, setTour] = useState<number | null>(0);
  const T = tr(lang);
  const lastMode = useRef(mode);
  lastMode.current = mode;
  const langRef = useRef(lang);
  langRef.current = lang;

  // Each mode owns its records; views only ever see the selected mode's.
  const { cases, wi, dec, appeal, prelim, callback, audit } = store.modes[mode];
  const { G } = store;
  /** Read-only dossier factors of each system, for the labelled 2019 vs. 2026 comparison only. */
  const modeCases = { "2019": store.modes["2019"].cases, "2026": store.modes["2026"].cases };

  /** Single write path: patches one mode's records, appends its audit entries, optionally patches 2026-only settings. */
  const change = (m: Mode, patch: (md: ModeData) => Partial<ModeData>, logs: Log[] = [], top?: (st: Store) => Partial<Store>) => {
    const d = now();
    setStore((st) => {
      let next: ModeData = { ...st.modes[m], ...patch(st.modes[m]) };
      for (const l of logs) next = appendAudit(next, d, ...l);
      return { ...st, ...(top ? top(st) : {}), modes: { ...st.modes, [m]: next } };
    });
  };
  const log = (a: string, b: string, c: string) => change(mode, () => ({}), [[a, b, c]]);

  const resetGate = () => { setChoice(""); setReason(""); setAck(false); setCat(""); setAwb(AWB.map(() => false)); };
  const setCid = useCallback((k: string) => { setCidRaw(k); resetGate(); openedAt.current[k] ??= Date.now(); }, []);
  if (openedAt.current[cid] === undefined) openedAt.current[cid] = Date.now();
  const secsOnCase = (k: string) => Math.round((Date.now() - (openedAt.current[k] ?? Date.now())) / 1000);
  const ctx = (k: string): Ctx => ({ mode, presumption: false, grp: cases[k]?.grp ?? "A" });
  const setMode = (m: Mode) => {
    if (m === mode || lastMode.current === m) return;
    lastMode.current = m;
    setModeRaw(m);
    resetGate();
    change(m, () => ({}), [["SYSTEM", m === "2019" ? "LEGACY_MODE_ON" : "HCAI_MODE_ON", m === "2019" ? "Legacy 2019 black-box model opened for comparison: proxies unmasked, overrides locked; 2026 records are not shown or changed" : "2026 HCAI safeguards opened; Legacy 2019 records are not shown or changed"]]);
    if (m === "2019") toast.error(T("Legacy 2019 Black Box", "Oud systeem 2019 (zwarte doos)"), { description: T("Human overrides locked. 2019 keeps its own separate records.", "Menselijke overrules geblokkeerd. 2019 heeft eigen, gescheiden gegevens.") });
    else toast.success(T("2026 HCAI safeguards active", "2026 HCAI-waarborgen actief"));
  };
  const setWi = (k: keyof Factors, v: boolean | number) => change(mode, (md) => ({ wi: { ...md.wi, [cid]: { ...md.wi[cid]!, [k]: v } } }));
  const resetWi = () => change(mode, (md) => ({ wi: { ...md.wi, [cid]: { ...md.cases[cid]!.f } } }));

  const submitDec = () => {
    const c = cases[cid];
    if (!c || mode !== "2026") return;
    const s = score(c.f, ctx(cid)), r = rec(s)?.[0], noScore = abstains(c.f, mode), ov = humanOverride(choice, c.f, ctx(cid));
    if (!choice || dec[cid] || choiceBlocked(choice, c.f, mode) || !reviewAllowed(choice, reason, ack, awb, mode, prelim[cid] ?? "", ov, cat)) return;
    const secs = secsOnCase(cid), pre = prelim[cid];
    change("2026",
      (md) => ({ dec: { ...md.dec, [cid]: { choice, reason: reason.trim(), ov, s, noScore, secs, ...(pre ? { prelim: pre } : {}), ...(ov && cat ? { cat } : {}) } } }),
      [["CASEWORKER", noScore ? T("Human decision (no AI score)", "Menselijk besluit (geen AI-score)") : ov ? "HUMAN_OVERRIDE" : "HUMAN_CONFIRM", `${cid} ${noScore ? "AI=none " : ""}human=${choice} score=${noScore ? "abstained" : `${(s * 100).toFixed(1)}%`} status=${STATUS[choice][0]} time=${secs}s${ov && cat ? " cat=" + cat : ""} reason="${reason.trim().slice(0, 60)}"`]],
      (st) => ({ G: { ...st.G, [c.grp]: { n: st.G[c.grp].n + 1, f: st.G[c.grp].f + (choice === "escalate" ? 1 : 0) } } }));
    toast.success(T("Review recorded", "Beoordeling vastgelegd"), { description: `${cid} · ${noScore ? T("Human decision (no AI score)", "Menselijk besluit (geen AI-score)") : ov ? T("Human override logged", "Menselijke overrule gelogd") : T("Human decision confirmed", "AI-suggestie bevestigd")}` });
    resetGate();
  };
  /** Reopens an interim decision taken while the AI abstained, once the missing evidence is in; the first decision stays in the audit log. */
  const reopen = () => {
    const c = cases[cid], d = dec[cid];
    if (!c || !d || !canReopen(d, c.f, mode)) return;
    change("2026", (md) => { const rest = { ...md.dec }; delete rest[cid]; return { dec: rest }; },
      [["CASEWORKER", "DECISION_REOPENED", `${cid} interim decision "${d.choice}" reopened for a final decision: missing evidence supplied, AI score now issued`]],
      (st) => ({ G: { ...st.G, [c.grp]: { n: st.G[c.grp].n - 1, f: st.G[c.grp].f - (d.choice === "escalate" ? 1 : 0) } } }));
    resetGate();
  };
  const upload = (file: UploadedFile) => {
    if (mode === "2019" || !cases[cid]?.f.doc || uploadError(file)) return;
    const meta = { name: file.name, size: file.size, type: file.type };
    change("2026", (md) => ({ cases: { ...md.cases, [cid]: { ...md.cases[cid]!, upload: meta, f: { ...md.cases[cid]!.f, doc: false } } }, wi: { ...md.wi, [cid]: { ...md.wi[cid]!, doc: false } } }),
      [["CITIZEN", "DOC_UPLOAD", `${cid} missing document \"${file.name}\" supplied via DigiD; 2026 score recomputed`]]);
    toast.success(T("Document uploaded", "Document geüpload"), { description: T(`${file.name} received · score recomputed`, `${file.name} ontvangen · score herberekend`) });
  };
  /** An objection needs at least one ground; empty submissions are refused here as well as in the form. */
  const bezwaar = (grounds: string[] = [], note = "") => {
    if (!bezwaarAllowed(grounds, mode) || appeal[cid]) return;
    change("2026", (md) => ({ appeal: { ...md.appeal, [cid]: true } }),
      [["CITIZEN", "BEZWAAR_FILED", `${cid} appeal filed on grounds Art. ${grounds.join(", ")}${note.trim() ? "; explanation supplied" : ""}; payment reduction and recovery frozen pending independent review`]]);
    toast.warning(T("Bezwaar filed", "Bezwaar ingediend"), { description: T("Payment reduction frozen pending independent review", "Korting bevroren tot onafhankelijke beoordeling") });
  };
  const setPrelim = (c: Choice) => {
    if (mode === "2019") return;
    change("2026", (md) => ({ prelim: { ...md.prelim, [cid]: c } }), [["CASEWORKER", "PRELIM_ASSESSMENT", `${cid} independent assessment "${REC.find((x) => x[0] === c)![1]}" recorded before AI score was revealed`]]);
  };
  const requestCallback = () => {
    if (mode === "2019") return;
    change("2026", (md) => ({ callback: { ...md.callback, [cid]: true } }), [["CITIZEN", "CALLBACK_REQUESTED", `${cid} asked for human contact / call-back`]]);
    toast.success(T("Call-back requested", "Terugbelverzoek ontvangen"), { description: T("A caseworker will contact you.", "Een medewerker neemt contact met u op.") });
  };
  // Persist to localStorage (read after mount to avoid hydration mismatch).
  const [loaded, setLoaded] = useState(false);
  /** The saved text this tab last read or wrote; anything else in storage came from another tab. */
  const lastRaw = useRef<string | null>(null);
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS) ?? "null") as { lang?: Lang; mode?: Mode; tourDone?: boolean } | null;
      const raw = localStorage.getItem(KEY), parsed: unknown = raw ? JSON.parse(raw) : null;
      let prefs = p;
      if (isStore(parsed)) { setStore(parsed); lastRaw.current = JSON.stringify(parsed); }
      else {
        const old = OLD_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
        if (old) { const o = JSON.parse(old) as { lang?: Lang; mode?: Mode; tourDone?: boolean }; setStore(migrateStore(o, now())); prefs ??= o; }
      }
      if (prefs?.lang === "en" || prefs?.lang === "nl") setLang(prefs.lang);
      if (prefs?.mode === "2019" || prefs?.mode === "2026") setModeRaw(prefs.mode);
      if (prefs?.tourDone) setTour(null);
    } catch { /* ignore corrupt storage */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const raw = JSON.stringify(store);
    if (raw === lastRaw.current) return;
    try {
      const stored = localStorage.getItem(KEY);
      if (stored !== null && lastRaw.current !== null && stored !== lastRaw.current) {
        // Another tab saved first: take its records instead of overwriting them, and say so.
        const other: unknown = JSON.parse(stored);
        if (isStore(other)) {
          lastRaw.current = JSON.stringify(other);
          setStore(other);
          toast.warning(tr(langRef.current)("Another tab changed the records first", "Een ander tabblad wijzigde de gegevens eerder"), { description: tr(langRef.current)("Your last action here was not saved. This tab now shows the latest records; please repeat the action.", "Uw laatste actie hier is niet opgeslagen. Dit tabblad toont nu de nieuwste gegevens; herhaal de actie.") });
          return;
        }
      }
      localStorage.setItem(KEY, raw);
      lastRaw.current = raw;
      OLD_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch { toast.error(tr(langRef.current)("Browser storage unavailable: changes will not survive reload.", "Browseropslag niet beschikbaar: wijzigingen verdwijnen na herladen.")); }
  }, [loaded, store]);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(PREFS, JSON.stringify({ lang, mode, tourDone: tour === null })); } catch { /* reported by the records save */ }
  }, [loaded, lang, mode, tour]);
  // Keep open tabs in step: adopt records saved by another tab as soon as they arrive.
  useEffect(() => {
    if (!loaded) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== KEY) return;
      const L = tr(langRef.current);
      if (e.key === null || e.newValue === null) {
        lastRaw.current = null; setStore(initialStore(now())); resetGate();
        toast.warning(L("Demo data was reset in another tab", "Demogegevens zijn in een ander tabblad gewist"));
        return;
      }
      if (e.newValue === lastRaw.current) return;
      try {
        const other: unknown = JSON.parse(e.newValue);
        if (!isStore(other)) return;
        lastRaw.current = JSON.stringify(other);
        setStore(other);
        toast.info(L("Updated with changes from another tab", "Bijgewerkt met wijzigingen uit een ander tabblad"));
      } catch { /* ignore unreadable data from another tab */ }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [loaded]);
  const resetAll = () => { [KEY, PREFS, ...OLD_KEYS].forEach((k) => localStorage.removeItem(k)); window.location.reload(); };

  return { modeCases, awb, setAwb, mode, setMode, ctx, entered, setEntered, tour, setTour, resetAll, log, view, setView, lang, setLang, cid, setCid, cases, wi, setWi, resetWi, dec, appeal, prelim, setPrelim, callback, requestCallback, cat, setCat, secsOnCase, G, audit,
    choice, setChoice, reason, setReason, ack, setAck, submitDec, reopen, upload, bezwaar };
}
export type Hcai = ReturnType<typeof useHcai>;
