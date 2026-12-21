import { describe, expect, it } from "vitest";
import fixtures from "./artifacts/parity_fixtures.json";
import {
  EVALUATION,
  MODEL_2019,
  MODEL_2026,
  abstainText,
  evalForMode,
  explanationConsistency,
  featureLabel,
  mlAdvisory,
  mlInputFrom,
  percentile,
  predictModel,
  type MlInput,
} from "./index";
import { INITIAL_CASES, score, type Factors } from "../hcai";

type Case = {
  input: MlInput;
  rule_2019: number;
  rule_2026: number;
  legacy_2019_model: Ref;
  hcai_2026_model: Ref;
};
type Ref = {
  p: number;
  lo: number;
  hi: number;
  logit: number;
  base: number;
  shap: Record<string, number>;
  model_abstains: boolean;
  flagged: boolean;
};
const cases = fixtures.cases as unknown as Case[];
const TOL = 1e-9;

describe("Python/TypeScript prediction parity", () => {
  it("has fixtures", () => expect(cases.length).toBeGreaterThanOrEqual(100));
  for (const [key, model] of [
    ["legacy_2019_model", MODEL_2019],
    ["hcai_2026_model", MODEL_2026],
  ] as const) {
    it(`${key}: probability, interval, logit, SHAP, flag and abstention match scikit-learn/shap/numpy`, () => {
      for (const c of cases) {
        const ref = c[key],
          got = predictModel(model, c.input);
        expect(Math.abs(got.p - ref.p)).toBeLessThan(TOL);
        expect(Math.abs(got.lo - ref.lo)).toBeLessThan(TOL);
        expect(Math.abs(got.hi - ref.hi)).toBeLessThan(TOL);
        expect(Math.abs(got.logit - ref.logit)).toBeLessThan(TOL);
        expect(Math.abs(got.base - ref.base)).toBeLessThan(TOL);
        for (const k of got.contributions)
          expect(Math.abs(k.shap - ref.shap[k.feature]!)).toBeLessThan(TOL);
        expect(got.flagged).toBe(ref.flagged);
        expect(got.uncertain).toBe(ref.model_abstains);
      }
    });
  }
  it("the app's displayed score is the trained model's probability", () => {
    for (const c of cases) {
      const f: Factors = { sig: !!c.input.sig, cle: !!c.input.cle, doc: !!c.input.doc, inc: c.input.inc },
        grp = c.input.nat_b ? "B" : "A";
      for (const mode of ["2019", "2026"] as const)
        expect(score(f, { mode, presumption: false, grp })).toBe(mlAdvisory(f, { mode, grp }).prediction.p);
    }
  });
});

describe("explainability", () => {
  it("SHAP contributions plus base value reproduce the logit and probability for every fixture and model", () => {
    for (const c of cases)
      for (const m of [MODEL_2019, MODEL_2026])
        expect(explanationConsistency(predictModel(m, c.input)).ok).toBe(true);
  });
  it("detects an inconsistent explanation", () => {
    const pred = predictModel(MODEL_2026, cases[3]!.input);
    expect(
      explanationConsistency({
        ...pred,
        contributions: pred.contributions.map((c, i) =>
          i === 0 ? { ...c, shap: c.shap + 0.1 } : c,
        ),
      }).ok,
    ).toBe(false);
  });
  it("2026 model neither uses nor explains protected attributes or proxies; prediction ignores group", () => {
    expect(MODEL_2026.features).toEqual(["sig", "cle", "doc", "inc100"]);
    for (const c of cases) {
      const a = predictModel(MODEL_2026, { ...c.input, nat_b: 0, pc_risk: 0 }),
        b = predictModel(MODEL_2026, { ...c.input, nat_b: 1, pc_risk: 1 });
      expect(a.p).toBe(b.p);
      expect(a.contributions.map((x) => x.feature)).not.toContain("nat_b");
    }
  });
  it("2019 reconstruction uses the proxies, and its SHAP exposes them", () => {
    const base: MlInput = { sig: 0, cle: 0, doc: 0, inc: 8, nat_b: 0, pc_risk: 0 };
    const a = predictModel(MODEL_2019, base),
      b = predictModel(MODEL_2019, { ...base, nat_b: 1, pc_risk: 1 });
    expect(b.p).toBeGreaterThan(a.p * 1.5);
    expect(b.contributions.find((c) => c.feature === "nat_b")!.shap).toBeGreaterThan(0.3);
  });
  it("explanation consistency recorded by the Python run is within numerical precision", () => {
    for (const k of ["legacy_2019_model", "hcai_2026_model"] as const) {
      expect(EVALUATION.explanation_consistency[k].max_abs_additivity_error).toBeLessThan(1e-9);
      expect(EVALUATION.explanation_consistency[k].max_abs_diff_vs_manual_linear_shap).toBeLessThan(
        1e-9,
      );
    }
  });
  it("labels exist in both languages", () => {
    for (const f of [...MODEL_2019.features]) {
      expect(featureLabel(f, "en")).not.toBe(f);
      expect(featureLabel(f, "nl")).not.toBe(featureLabel(f, "en"));
    }
  });
});

describe("uncertainty and abstention", () => {
  it("percentile matches numpy linear interpolation", () => {
    expect(percentile([1, 2, 3, 4], 50)).toBe(2.5);
    expect(percentile([10, 20, 30, 40, 50], 5)).toBeCloseTo(12, 12);
    expect(percentile([5], 95)).toBe(5);
  });
  it("interval is ordered and contains the point estimate in nearly all fixtures", () => {
    let inside = 0;
    for (const c of cases) {
      const p = predictModel(MODEL_2026, c.input);
      expect(p.lo).toBeLessThanOrEqual(p.hi);
      if (p.lo <= p.p && p.p <= p.hi) inside++;
    }
    expect(inside / cases.length).toBeGreaterThan(0.95);
  });
  it("abstains for incomplete evidence in 2026 (signature and payslip both missing, e.g. C-1044) with a reason", () => {
    const f = INITIAL_CASES["C-1044"]!.f,
      a = mlAdvisory(f, { mode: "2026", grp: "A" });
    expect(a.available).toBe(false);
    expect(a.abstain).toContain("incomplete_evidence");
    expect(abstainText("incomplete_evidence", "nl")).toMatch(/onvolledig/);
  });
  it("abstains on model uncertainty when the interval straddles the review threshold", () => {
    let found: Factors | null = null;
    for (let inc = 0; inc <= 100 && !found; inc++) {
      const f: Factors = { sig: false, cle: false, doc: false, inc };
      if (predictModel(MODEL_2026, mlInputFrom(f, "A")).uncertain) found = f;
    }
    expect(found).not.toBeNull();
    const a = mlAdvisory(found!, { mode: "2026", grp: "A" });
    expect(a.abstain).toEqual(["model_uncertainty"]);
    expect(a.available).toBe(false);
  });
  it("issues a score for complete, certain cases and never abstains in the 2019 reconstruction", () => {
    const a = mlAdvisory(INITIAL_CASES["C-1041"]!.f, { mode: "2026", grp: "B" });
    expect(a.available).toBe(true);
    expect(a.consistent).toBe(true);
    expect(mlAdvisory(INITIAL_CASES["C-1044"]!.f, { mode: "2019", grp: "A" }).abstain).toEqual([]);
  });
});

describe("fairness artifact integrity (computed, not hard-coded)", () => {
  for (const [name, m] of [
    ["2019", EVALUATION.legacy_2019_model],
    ["2026", EVALUATION.hcai_2026_model],
  ] as const) {
    it(`${name}: group counts, rates and ratios are mutually consistent`, () => {
      for (const t of [m.vs_ground_truth, m.vs_historical_labels]) {
        const g = t.fairness_by_nationality_group,
          A = g.groups["A"]!,
          B = g.groups["B"]!;
        expect(A.n + B.n).toBe(t.overall.n);
        expect(A.n + B.n).toBe(m.n_test);
        for (const x of [A, B]) {
          expect(x.tp + x.fp + x.tn + x.fn).toBe(x.n);
          expect((x.tp + x.fp) / x.n).toBeCloseTo(x.selection_rate, 12);
          expect(x.tp / (x.tp + x.fn)).toBeCloseTo(x.tpr!, 12);
          expect(x.fp / (x.fp + x.tn)).toBeCloseTo(x.fpr!, 12);
        }
        expect(g.selection_rate_ratio).toBeCloseTo(
          Math.min(A.selection_rate, B.selection_rate) /
            Math.max(A.selection_rate, B.selection_rate),
          12,
        );
        expect(g.favourable_outcome_ratio).toBeCloseTo(
          Math.min(1 - A.selection_rate, 1 - B.selection_rate) /
            Math.max(1 - A.selection_rate, 1 - B.selection_rate),
          12,
        );
        expect(g.four_fifths_pass_flag_rate).toBe(g.selection_rate_ratio! >= 0.8);
        expect(t.ci.auc_95[0]).toBeLessThanOrEqual(t.overall.auc);
        expect(t.ci.auc_95[1]).toBeGreaterThanOrEqual(t.overall.auc);
        expect(t.overall.calibration.bins.reduce((a, b) => a + b.n, 0)).toBe(t.overall.n);
      }
    });
  }
  it("demonstrates the synthetic 2019 proxy bias and its absence in 2026 from the held-out data", () => {
    const f19 = EVALUATION.legacy_2019_model.vs_ground_truth.fairness_by_nationality_group,
      f26 = EVALUATION.hcai_2026_model.vs_ground_truth.fairness_by_nationality_group;
    expect(f19.selection_rate_ratio!).toBeLessThan(0.8);
    expect(f19.fpr_ratio_b_over_a!).toBeGreaterThan(2);
    expect(f26.selection_rate_ratio!).toBeGreaterThanOrEqual(0.8);
  });
  it("evalForMode selects the matching model and the dataset is documented as synthetic", () => {
    expect(evalForMode("2019")).toBe(EVALUATION.legacy_2019_model);
    expect(evalForMode("2026")).toBe(EVALUATION.hcai_2026_model);
    expect(EVALUATION.disclaimer).toMatch(/synthetic/i);
    expect(EVALUATION.dataset.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});
