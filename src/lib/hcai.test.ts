import { describe, it, expect } from "vitest";
import { score, band, rec, parity, INITIAL_CASES, INITIAL_G, reasonOk, decisionAllowed, auditDigest, abstains, uncertainty, overrideAlert, reviewAllowed, legacyDrivers, caseworkerScores, assessmentVisible, humanOverride } from "./hcai";
import { FAIRNESS, OVERSIGHT_CHECKS, SEALS } from "./hcai";
import type { Mode } from "./hcai";

describe("HCAI risk model", () => {
  it("scores the mock profiles with the trained 2026 model", () => {
    expect(score(INITIAL_CASES["C-1041"]!.f)).toBeCloseTo(0.0283, 3);
    expect(score(INITIAL_CASES["C-1042"]!.f)).toBeCloseTo(0.0365, 3);
    expect(score(INITIAL_CASES["C-1043"]!.f)).toBeCloseTo(0.0679, 3);
    expect(score(INITIAL_CASES["C-1044"]!.f)).toBeCloseTo(0.7193, 3);
  });
  it("bands at the trained review threshold 0.33", () => {
    expect(band(0.32)).toBe(0);
    expect(band(0.33)).toBe(2);
  });
  it("a larger income deviation raises the trained prediction", () => {
    const f = INITIAL_CASES["C-1041"]!.f;
    expect(score({ ...f, inc: 100 })).toBeGreaterThan(score({ ...f, inc: 50 }));
  });
  it("parity ratio passes the 0.80 rule for the seed groups", () => {
    expect(parity(INITIAL_G).ratio).toBeGreaterThanOrEqual(0.8);
  });
  it("decision gate needs a choice, 50+ char reason, and acknowledgement", () => {
    expect(reasonOk("approve", "x".repeat(49), true)).toBe(false);
    expect(reasonOk("approve", "x".repeat(50), false)).toBe(false);
    expect(reasonOk("approve", "x".repeat(50), true)).toBe(true);
  });
  it("2019 model is affected by the group proxy, 2026 model is not", () => {
    const f = INITIAL_CASES["C-1041"]!.f;
    expect(score(f, { mode: "2019", presumption: false, grp: "B" })).toBeCloseTo(0.1583, 3);
    expect(score(f, { mode: "2019", presumption: false, grp: "B" })).toBeGreaterThan(score(f, { mode: "2019", presumption: false, grp: "A" }));
    expect(score(f, { mode: "2026", presumption: false, grp: "B" })).toBe(score(f, { mode: "2026", presumption: false, grp: "A" }));
  });
  it("decisions need all three Awb checks and are locked in 2019 mode", () => {
    const r = "x".repeat(50);
    expect(decisionAllowed("approve", r, true, [true, true, false], "2026")).toBe(false);
    expect(decisionAllowed("approve", r, true, [true, true, true], "2026")).toBe(true);
    expect(decisionAllowed("approve", r, true, [true, true, true], "2019")).toBe(false);
  });
  it("audit log root changes when one entry is tampered", async () => {
    const a = await auditDigest(["a", "b", "c"]), b = await auditDigest(["a", "B", "c"]);
    expect(a.at(-1)![0]).not.toBe(b.at(-1)![0]);
    expect(a[0]![0]).toBe(b[0]![0]);
  });
});

import { STATUS as STATUS_MAP } from "./hcai";
describe("decision status badges", () => {
  it("hold shows ON HOLD / AWAITING EVIDENCE and reject shows REJECTED", () => {
    expect(STATUS_MAP.info[0]).toBe("ON HOLD / AWAITING EVIDENCE");
    expect(STATUS_MAP.reject[0]).toBe("REJECTED");
  });
});

describe("P0 oversight rules", () => {
  it("abstains when fewer than 3 of 4 evidence items are verified, in 2026 only", () => {
    const f = INITIAL_CASES["C-1044"]!.f;
    expect(abstains(f, "2026")).toBe(true);
    expect(abstains(f, "2019")).toBe(false);
    expect(abstains(INITIAL_CASES["C-1043"]!.f, "2026")).toBe(false);
  });
  it("uncertainty is the half-width of the model interval", () => {
    for (const c of Object.values(INITIAL_CASES)) expect(uncertainty(c.f)).toBeGreaterThan(0);
    expect(uncertainty(INITIAL_CASES["C-1041"]!.f)).toBeCloseTo(0.003, 3);
  });
  it("override alerts below 5% and above 40%", () => {
    expect(overrideAlert(0.04, 10)).toBe("low");
    expect(overrideAlert(0.41, 10)).toBe("high");
    expect(overrideAlert(0.2, 10)).toBe("ok");
  });
});

describe("workflow gates", () => {
  it("requires preliminary assessment before a 2026 decision", () => {
    expect(reviewAllowed("approve", "x".repeat(50), true, [true,true,true], "2026", "", false, "")).toBe(false);
    expect(reviewAllowed("approve", "x".repeat(50), true, [true,true,true], "2026", "approve", false, "")).toBe(true);
  });
});

describe("legacyDrivers (2019 citizen notice)", () => {
  it("C-1042 in 2019 mode (group A) has no nationality driver", () => {
    const d = legacyDrivers(INITIAL_CASES["C-1042"]!.f, "en", { mode: "2019", presumption: false, grp: "A" });
    expect(d.find((x) => x.key === "nat")).toBeUndefined();
    expect(d.find((x) => x.k === "Baseline")).toBeUndefined();
  });
  it("C-1041 in group B has positive nationality and postcode contributions in 2019", () => {
    const d = legacyDrivers(INITIAL_CASES["C-1041"]!.f, "en", { mode: "2019", presumption: false, grp: "B" });
    expect(d.some((x) => x.key === "nat" && x.v > 0)).toBe(true);
    expect(d.some((x) => x.key === "pc" && x.v > 0)).toBe(true);
  });
});

describe("caseworker score and assessment isolation", () => {
  it("keeps the saved case score when what-if income changes to 100%", () => {
    const c = INITIAL_CASES["C-1041"];
    if (!c) throw new Error("Missing C-1041 fixture");
    const scores = caseworkerScores(c.f, { ...c.f, inc: 100 }, { mode: "2026", presumption: false, grp: c.grp });
    expect(scores.saved).toBeCloseTo(0.0283, 3);
    expect(scores.whatIf).toBeGreaterThan(scores.saved);
  });
  it("does not classify any C-1044 human decision as an override when AI abstains", () => {
    const c = INITIAL_CASES["C-1044"];
    if (!c) throw new Error("Missing C-1044 fixture");
    for (const choice of ["approve", "info", "reject", "escalate"]) {
      expect(humanOverride(choice, c.f, { mode: "2026", presumption: false, grp: c.grp })).toBe(false);
    }
    expect(humanOverride("approve", { ...c.f, doc: false }, { mode: "2026", presumption: false, grp: c.grp })).toBe(true);
    expect(humanOverride("reject", { ...c.f, doc: false }, { mode: "2026", presumption: false, grp: c.grp })).toBe(false);
  });
  it("hides comparisons before independent assessment in 2026 but not Legacy", () => {
    expect(assessmentVisible("2026", "", false)).toBe(false);
    expect(assessmentVisible("2026", "approve", false)).toBe(true);
    expect(assessmentVisible("2026", "", true)).toBe(true);
    expect(assessmentVisible("2019", "", false)).toBe(true);
  });
});

describe("mode-labelled assurance seals", () => {
  it("states the design claims in 2026", () => {
    expect(SEALS["2026"].map((x) => x.en)).toEqual([
      "Human oversight design: EU AI Act Art. 14",
      "Blind processing: nationality excluded from scoring",
      "DigiD session: simulated, no credentials",
    ]);
    expect(SEALS["2026"].every((x) => !x.danger)).toBe(true);
  });
  it("states absent oversight and unblind processing in 2019, the latter in red", () => {
    expect(SEALS["2019"].map((x) => x.en)).toEqual([
      "Human oversight: absent",
      "Blind processing: OFF – nationality and postcode used",
      "DigiD session: simulated",
    ]);
    expect(SEALS["2019"].map((x) => x.danger)).toEqual([true, true, false]);
  });
  it("never claims AES-256 or eIDAS encryption", () => {
    const all = [...SEALS["2026"], ...SEALS["2019"]].map((x) => `${x.en} ${x.nl}`).join(" ");
    expect(all).not.toMatch(/AES-256|eIDAS/i);
  });
  it("gives every seal both languages", () => {
    for (const m of ["2026", "2019"] as const) {
      expect(SEALS[m].every((x) => x.en.length > 0 && x.nl.length > 0)).toBe(true);
    }
  });
});

describe("governance oversight checklist and data fairness check", () => {
  it("shows tamper-evident logging as present only in 2026", () => {
    const row = (m: Mode) => OVERSIGHT_CHECKS[m].find((x) => x.en === "Decisions logged tamper-evident");
    expect(row("2026")?.ok).toBe(true);
    expect(row("2019")?.ok).toBe(false);
    expect(OVERSIGHT_CHECKS["2019"].every((x) => !x.ok)).toBe(true);
  });
  it("fails the three 2019 fairness checks the legacy model violated", () => {
    const notes = (m: Mode) => Object.fromEntries(FAIRNESS[m].map((x) => [x.en, `${x.tone}|${x.noteEn}`]));
    expect(notes("2019")["Fit-for-purpose and sufficiency"]).toBe("2|Fail: nationality and postcode used as inputs");
    expect(notes("2019")["Source integrity and measurement accuracy"]).toBe("2|Fail: administrative errors treated as fraud indicators");
    expect(notes("2019")["Relevance, appropriateness and domain knowledge"]).toBe("2|Fail: no caseworker or legal review of the model");
  });
  it("keeps the 2026 fairness wording with no failing row", () => {
    expect(FAIRNESS["2026"].find((x) => x.en === "Fit-for-purpose and sufficiency")).toMatchObject({ tone: 0, noteEn: "Only eligibility evidence is used; no origin data." });
    expect(FAIRNESS["2026"].find((x) => x.en === "Source integrity and measurement accuracy")).toMatchObject({ tone: 1, noteEn: "Employer income feeds can lag; OCR confidence logged." });
    expect(FAIRNESS["2026"].find((x) => x.en === "Relevance, appropriateness and domain knowledge")).toMatchObject({ tone: 1 });
    expect(JSON.stringify(FAIRNESS)).not.toMatch(/reviewed with caseworkers|refreshed each benefit year|Gewichten beoordeeld met|elk toeslagjaar ververst/);
    expect(FAIRNESS["2026"].some((x) => x.tone === 2)).toBe(false);
  });
});

import { caseSummary, completeness, completenessText, legacyLabel, modeParity, overrideStats, type Decision } from "./hcai";

describe("review fixes", () => {
  const f44 = INITIAL_CASES["C-1044"]!.f;
  it("counts verified documents in evidence completeness and keeps the abstention rule", () => {
    expect(completeness(f44)).toBe(0.5);
    expect(completeness(INITIAL_CASES["C-1043"]!.f)).toBe(0.75);
    expect(completeness(INITIAL_CASES["C-1041"]!.f)).toBe(1);
    expect(completenessText(f44)).toContain("2 of 3 documents received");
    expect(completenessText(f44, "nl")).toContain("2 van 3 documenten ontvangen");
    expect(abstains(f44, "2026")).toBe(true);
    expect(abstains({ ...f44, doc: false }, "2026")).toBe(false);
    expect(abstains({ ...f44, sig: false }, "2026")).toBe(false);
  });
  it("names the missing signature in the C-1044 summary while the factor is present", () => {
    const c = INITIAL_CASES["C-1044"]!;
    expect(caseSummary(c)).toMatch(/signature missing/);
    expect(caseSummary(c, "nl")).toMatch(/handtekening ontbreekt/);
    expect(caseSummary({ ...c, f: { ...c.f, sig: false } })).not.toMatch(/signature/);
    expect(caseSummary(INITIAL_CASES["C-1042"]!).match(/signature/g)?.length).toBe(1);
  });
  it("uses one label for a flagged Legacy result", () => {
    const s = score(INITIAL_CASES["C-1043"]!.f, { mode: "2019", presumption: false, grp: "B" });
    expect(s.toFixed(2)).toBe("0.51");
    expect(legacyLabel(s)).toBe("Flagged: automatic freeze");
    expect(legacyLabel(s, "nl")).toBe("Gemarkeerd: automatische stop");
    expect(legacyLabel(0.16)).toBe("Not flagged: automatic approval");
  });
  it("gives the caseworker monitor and Governance Lab the same ratio per mode", () => {
    expect(modeParity("2019").ratio.toFixed(2)).toBe("0.39");
    expect(modeParity("2026").ratio.toFixed(2)).toBe("0.94");
  });
  it("derives override rate and chart from the same scored decisions", () => {
    const d = (ov: boolean, noScore = false): Decision => ({ choice: "approve", reason: "", ov, s: 0.1, noScore });
    const st = overrideStats([d(true), d(false), d(false, true), d(false)]);
    expect(st).toMatchObject({ overrides: 1, decisions: 3, excluded: 1 });
    expect(st.rate).toBeCloseTo(1 / 3);
    expect(st.series.at(-1)).toMatchObject({ overrides: 1, decisions: 3, rate: st.rate });
    expect(overrideStats([]).rate).toBe(0);
  });
});

import { AUDIT_SEED, BEZWAAR_GROUNDS, actorLabel, appendAudit, bezwaarAllowed, canReopen, caseName, choiceBlocked, contrib, freshMode, initialStore, isStore, letterAllowed, migrateStore, rawScore, recalAllowed, scoreSumText, verifyAudit } from "./hcai";

describe("audit corrections", () => {
  const c43 = INITIAL_CASES["C-1043"]!, c44 = INITIAL_CASES["C-1044"]!;
  const legacy43 = { mode: "2019" as const, presumption: false, grp: c43.grp };
  it("scores C-1043 in 2019 with the trained model and says so", () => {
    expect(score(c43.f, legacy43)).toBeCloseTo(0.5076, 3);
    expect(scoreSumText(c43.f, "en", legacy43)).toContain("0.51");
    expect(scoreSumText(c43.f, "nl", legacy43)).toContain("getrainde AI-model");
  });
  it("base value and SHAP contributions reproduce the displayed score", () => {
    for (const c of Object.values(INITIAL_CASES)) {
      const ctx = { mode: "2026" as const, presumption: false, grp: c.grp };
      const logit = contrib(c.f, "en", ctx).reduce((a, x) => a + x.v, 0);
      expect(1 / (1 + Math.exp(-logit))).toBeCloseTo(score(c.f, ctx), 9);
    }
  });
  it("blocks both final decisions while the AI abstains, in 2026 only, and not the interim ones", () => {
    expect(choiceBlocked("approve", c44.f, "2026")).toBe(true);
    expect(choiceBlocked("reject", c44.f, "2026")).toBe(true);
    expect(choiceBlocked("info", c44.f, "2026")).toBe(false);
    expect(choiceBlocked("escalate", c44.f, "2026")).toBe(false);
    expect(choiceBlocked("approve", { ...c44.f, doc: false }, "2026")).toBe(false);
    expect(choiceBlocked("reject", c43.f, "2026")).toBe(false);
  });
  it("allows no approval or rejection letter for a decision recorded without an AI score", () => {
    const d = (choice: Decision["choice"], noScore: boolean): Decision => ({ choice, reason: "", ov: false, s: 0.9, noScore });
    expect(letterAllowed(d("approve", true))).toBe(false);
    expect(letterAllowed(d("reject", true))).toBe(false);
    expect(letterAllowed(d("info", true))).toBe(true);
    expect(letterAllowed(d("approve", false))).toBe(true);
    expect(canReopen(d("info", true), c44.f, "2026")).toBe(false);
    expect(canReopen(d("info", true), { ...c44.f, doc: false }, "2026")).toBe(true);
    expect(canReopen(d("approve", false), { ...c44.f, doc: false }, "2026")).toBe(false);
  });
  it("requires a known ground for an objection, in 2026 only", () => {
    expect(bezwaarAllowed([], "2026")).toBe(false);
    expect(bezwaarAllowed(["nonsense"], "2026")).toBe(false);
    expect(bezwaarAllowed([BEZWAAR_GROUNDS[0]![0]], "2026")).toBe(true);
    expect(bezwaarAllowed([BEZWAAR_GROUNDS[0]![0]], "2019")).toBe(false);
  });
  it("requires a 20-character reason and a confirmation to recalibrate", () => {
    expect(recalAllowed("too short", true, "2026")).toBe(false);
    expect(recalAllowed("x".repeat(20), false, "2026")).toBe(false);
    expect(recalAllowed("x".repeat(20), true, "2026")).toBe(true);
    expect(recalAllowed("x".repeat(20), true, "2019")).toBe(false);
  });
  it("requires an override category", () => {
    const ok = (cat: string) => reviewAllowed("approve", "x".repeat(50), true, [true, true, true], "2026", "info", true, cat);
    expect(ok("")).toBe(false);
    expect(ok("clerical")).toBe(true);
  });
  it("detects any altered, removed or reordered audit entry", () => {
    let m = freshMode("2026", "t0");
    m = appendAudit(m, "t1", "CASEWORKER", "HUMAN_CONFIRM", "C-1041");
    m = appendAudit(m, "t2", "CITIZEN", "BEZWAAR_FILED", "C-1041");
    expect(verifyAudit(m.audit)).toBe(true);
    expect(verifyAudit(m.audit.map((e, i) => (i === 1 ? { ...e, detail: "C-1042" } : e)))).toBe(false);
    expect(verifyAudit(m.audit.filter((_, i) => i !== 1))).toBe(false);
    expect(verifyAudit([m.audit[1]!, m.audit[0]!, m.audit[2]!])).toBe(false);
    expect(freshMode("2019", "t0").H).not.toBe(AUDIT_SEED);
  });
  it("gives each mode its own records and migrates an old save into 2026 only", () => {
    const st = initialStore("t0");
    expect(isStore(st)).toBe(true);
    expect(st.modes["2019"].cases).not.toBe(st.modes["2026"].cases);
    expect(isStore({ ...st, modes: { "2026": st.modes["2026"] } })).toBe(false);
    const old = { dec: { "C-1042": { choice: "approve", reason: "r", ov: true, s: 0.38 } }, appeal: { "C-1041": true }, audit: [{ d: "t", actor: "CASEWORKER", action: "HUMAN_OVERRIDE", detail: "C-1042", h: "stale" }] };
    const mig = migrateStore(old, "t0");
    expect(mig.modes["2026"].dec["C-1042"]?.choice).toBe("approve");
    expect(mig.modes["2019"].dec).toEqual({});
    expect(mig.modes["2019"].appeal).toEqual({});
    expect(verifyAudit(mig.modes["2026"].audit)).toBe(true);
  });
  it("translates applicant and audit-role labels without changing stored values", () => {
    expect(caseName(c43, "nl")).toBe("Aanvrager S.B.");
    expect(caseName(c43, "en")).toBe("Applicant S.B.");
    expect(actorLabel("CASEWORKER", "nl")).toBe("MEDEWERKER");
    expect(actorLabel("CASEWORKER", "en")).toBe("CASEWORKER");
    for (const g of BEZWAAR_GROUNDS) expect(g[1].length > 0 && g[2].length > 0 && g[1] !== g[2]).toBe(true);
  });
});
