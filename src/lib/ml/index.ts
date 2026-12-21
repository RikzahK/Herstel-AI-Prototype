// Pure TypeScript inference for the trained HERSTEL AI models (exported from Python as plain JSON).
// No Python runtime is needed in the deployed application. All numbers shown in the UI come from the artifacts
// in ./artifacts (produced by ml/herstel_ml/train.py); nothing here hard-codes a model result.
import model2026Json from "./artifacts/model_2026.json";
import model2019Json from "./artifacts/model_2019.json";
import evaluationJson from "./artifacts/evaluation.json";
import metadataJson from "./artifacts/training_metadata.json";
import { completeness, type Ctx, type Factors, type Lang, type Mode } from "../hcai";

export type ModelArtifact = {
  name: string;
  target: string;
  features: string[];
  feature_info: Record<string, string>;
  coef: number[];
  intercept: number;
  C: number;
  threshold: number;
  shap_background_mean: number[];
  shap_base_value: number;
  interval: { percentiles: [number, number]; n_models: number; method: string; meaning: string };
  ensemble: { coef: number[][]; intercept: number[] };
  abstention: { rule: string };
  trained_on: string;
  role: string;
  train_counts: { n: number; positives: number };
};
export const MODEL_2026 = model2026Json as unknown as ModelArtifact;
export const MODEL_2019 = model2019Json as unknown as ModelArtifact;
export const EVALUATION = evaluationJson as unknown as Evaluation;
export const TRAINING_METADATA = metadataJson as unknown as {
  seed: number;
  n: number;
  dataset_sha256: string;
  software: Record<string, string>;
  disclosures: string[];
  split: Record<string, number>;
};

/** Raw model inputs. `nat_b` (nationality group) and `pc_risk` (postcode zone) exist only for the 2019 demonstration model. */
export type MlInput = {
  sig: number;
  cle: number;
  doc: number;
  inc: number;
  nat_b: number;
  pc_risk: number;
};
export type Contribution = { feature: string; value: number; shap: number };
export type MlPrediction = {
  p: number;
  lo: number;
  hi: number;
  logit: number;
  base: number;
  flagged: boolean;
  uncertain: boolean;
  contributions: Contribution[];
  threshold: number;
};

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
/** numpy.percentile with the default linear interpolation. */
export function percentile(values: number[], q: number) {
  const a = [...values].sort((x, y) => x - y),
    pos = ((a.length - 1) * q) / 100,
    i = Math.floor(pos),
    frac = pos - i;
  return i + 1 < a.length ? a[i]! + (a[i + 1]! - a[i]!) * frac : a[i]!;
}
const featureValue = (name: string, x: MlInput) =>
  name === "inc100" ? x.inc / 100 : (x as Record<string, number>)[name]!;
export const featureVector = (m: ModelArtifact, x: MlInput) =>
  m.features.map((n) => featureValue(n, x));

/** Probability, 90 % bootstrap interval, exact linear SHAP values (log-odds) and the model-uncertainty abstention flag. */
export function predictModel(m: ModelArtifact, x: MlInput): MlPrediction {
  const v = featureVector(m, x);
  const logit = m.intercept + v.reduce((a, xi, i) => a + xi * m.coef[i]!, 0),
    p = sigmoid(logit);
  const ens = m.ensemble.coef.map((c, k) =>
    sigmoid(m.ensemble.intercept[k]! + v.reduce((a, xi, i) => a + xi * c[i]!, 0)),
  );
  const lo = percentile(ens, m.interval.percentiles[0]),
    hi = percentile(ens, m.interval.percentiles[1]);
  // Interventional linear SHAP with the training-mean background: phi_i = coef_i * (x_i - mean_i).
  const contributions = m.features.map((feature, i) => ({
    feature,
    value: v[i]!,
    shap: m.coef[i]! * (v[i]! - m.shap_background_mean[i]!),
  }));
  return {
    p,
    lo,
    hi,
    logit,
    base: m.shap_base_value,
    flagged: p >= m.threshold,
    uncertain: lo <= m.threshold && hi >= m.threshold,
    contributions,
    threshold: m.threshold,
  };
}

/** Verifies that the explanation reproduces the prediction: base + sum(SHAP) = logit and sigmoid(logit) = p. */
export function explanationConsistency(pred: MlPrediction, tol = 1e-9) {
  const sum = pred.contributions.reduce((a, c) => a + c.shap, 0),
    err = Math.abs(pred.base + sum - pred.logit),
    perr = Math.abs(sigmoid(pred.base + sum) - pred.p);
  return { ok: err < tol && perr < tol, additivityError: err, probabilityError: perr };
}

/** Case-record factors to model input. The app ties the postcode zone to group B (same convention as the rule baseline). */
export const mlInputFrom = (f: Factors, grp: "A" | "B"): MlInput => ({
  sig: f.sig ? 1 : 0,
  cle: f.cle ? 1 : 0,
  doc: f.doc ? 1 : 0,
  inc: f.inc,
  nat_b: grp === "B" ? 1 : 0,
  pc_risk: grp === "B" ? 1 : 0,
});

export type AbstainReason = "incomplete_evidence" | "model_uncertainty";
export type MlAdvisory = {
  mode: Mode;
  modelName: string;
  abstain: AbstainReason[];
  available: boolean;
  prediction: MlPrediction;
  threshold: number;
  /** Features actually used for prediction (2026: no protected attribute or proxy). */
  features: string[];
  consistent: boolean;
};
/**
 * Advisory output for one case in the selected mode. 2026 abstains when the evidence is incomplete  or when the bootstrap interval straddles the review threshold. The legacy 2019 reconstruction
 * never abstained. The result is advice only: it never changes a record or decides a case.
 */
export function mlAdvisory(f: Factors, ctx: Pick<Ctx, "mode" | "grp">): MlAdvisory {
  const legacy = ctx.mode === "2019",
    model = legacy ? MODEL_2019 : MODEL_2026,
    prediction = predictModel(model, mlInputFrom(f, ctx.grp));
  const abstain: AbstainReason[] = [];
  if (!legacy && completeness(f) < 0.75) abstain.push("incomplete_evidence");
  if (!legacy && prediction.uncertain) abstain.push("model_uncertainty");
  return {
    mode: ctx.mode,
    modelName: model.name,
    abstain,
    available: abstain.length === 0,
    prediction,
    threshold: model.threshold,
    features: model.features,
    consistent: explanationConsistency(prediction).ok,
  };
}
export const mlEvidenceCompleteness = completeness;

// ---------- Labels ----------
const LABELS: Record<string, [string, string]> = {
  sig: ["Missing signature", "Ontbrekende handtekening"],
  cle: ["Clerical error", "Administratieve fout"],
  doc: ["Missing document", "Ontbrekend document"],
  inc100: ["Income deviation", "Inkomensafwijking"],
  nat_b: ["Nationality group (protected attribute)", "Nationaliteitsgroep (beschermd kenmerk)"],
  pc_risk: ["Postcode risk zone (proxy)", "Postcode-risicogebied (proxy)"],
};
export const featureLabel = (feature: string, lang: Lang = "en") =>
  LABELS[feature]?.[lang === "nl" ? 1 : 0] ?? feature;
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
export const abstainText = (r: AbstainReason, lang: Lang = "en") =>
  r === "incomplete_evidence"
    ? lang === "nl"
      ? "Bewijs onvolledig: de AI geeft geen score"
      : "Evidence incomplete: the model issues no score"
    : lang === "nl"
      ? "Onzeker: het interval ligt over de beoordelingsdrempel"
      : "Uncertain: the interval straddles the review threshold";

// ---------- Evaluation artifact types (computed by the Python pipeline) ----------
export type GroupMetrics = {
  n: number;
  base_rate: number;
  selection_rate: number;
  tpr: number | null;
  fpr: number | null;
  ppv: number | null;
  mean_predicted: number;
  brier: number;
  ece: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
};
export type FairnessReport = {
  groups: Record<string, GroupMetrics>;
  selection_rate_ratio: number | null;
  favourable_outcome_ratio: number | null;
  four_fifths_pass_flag_rate: boolean | null;
  four_fifths_pass_favourable: boolean | null;
  tpr_gap: number | null;
  fpr_gap: number | null;
  fpr_ratio_b_over_a: number | null;
  ece_gap: number | null;
};
export type CalBin = {
  lo: number;
  hi: number;
  n: number;
  mean_pred: number | null;
  observed: number | null;
};
export type Overall = {
  n: number;
  base_rate: number;
  selection_rate: number;
  auc: number;
  brier: number;
  log_loss: number;
  accuracy: number;
  precision: number | null;
  recall: number | null;
  fpr: number | null;
  calibration: { bins: CalBin[]; ece: number };
};
export type TargetEval = {
  overall: Overall;
  ci: {
    n_boot: number;
    auc_95: [number, number];
    recall_95: [number, number];
    precision_95: [number, number];
  };
  fairness_by_nationality_group: FairnessReport;
  fairness_by_postcode_zone: FairnessReport;
};
export type ModelEval = {
  decision_threshold: number;
  n_test: number;
  vs_ground_truth: TargetEval;
  vs_historical_labels: TargetEval;
  uncertainty: {
    interval_mean_width: number;
    interval_median_width: number;
    interval_max_width: number;
    abstention_rule: string;
    abstention_rate: number;
    abstention_rate_by_group: { A: number; B: number };
    accuracy_all: number;
    accuracy_when_not_abstaining: number | null;
    recall_all: number;
    recall_when_not_abstaining: number | null;
  };
};
export type Evaluation = {
  disclaimer: string;
  dataset: {
    n: number;
    seed: number;
    split: Record<string, number>;
    sha256: string;
    ground_truth_base_rate: number;
    historical_flag_base_rate: number;
    group_B_share: number;
  };
  legacy_2019_model: ModelEval;
  hcai_2026_model: ModelEval;
  explanation_consistency: Record<
    "legacy_2019_model" | "hcai_2026_model",
    {
      max_abs_additivity_error: number;
      max_abs_prob_error: number;
      max_abs_diff_vs_manual_linear_shap: number;
      mean_abs_shap_per_feature: Record<string, number>;
      mean_shap_by_group: Record<string, { A: number; B: number }>;
      base_value_logit: number;
      explainer: string;
    }
  >;
};
export const evalForMode = (mode: Mode): ModelEval =>
  mode === "2019" ? EVALUATION.legacy_2019_model : EVALUATION.hcai_2026_model;
