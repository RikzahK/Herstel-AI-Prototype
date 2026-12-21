"""Train, validate, test, explain and export the HERSTEL AI models.

Usage:  python -m herstel_ml.train [--out DIR] [--seed N] [--n N]

Outputs (JSON, consumed by the TypeScript app; no Python at runtime):
  model_2019.json / model_2026.json   coefficients, bootstrap ensemble, threshold, abstention rule, SHAP background
  evaluation.json                     held-out test metrics, fairness, calibration, abstention (all computed here)
  parity_fixtures.json                Python reference predictions/SHAP used by the TypeScript parity tests
  training_metadata.json              seeds, splits, hashes, library versions, disclosures
and, next to the CSV, the fitted scikit-learn objects (.joblib) for reproducibility / inspection.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import platform
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import shap
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import log_loss

from .fairness import bootstrap_ci, fairness_report, overall_metrics
from .synthetic import (DEFAULT_N, DEFAULT_SEED, FEATURES_2019, FEATURES_2026, generate_dataset, split_indices)

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT = ROOT / "src" / "lib" / "ml" / "artifacts"
N_BOOT_MODELS = 200
INTERVAL = (5.0, 95.0)  # bootstrap percentile interval (90 %)
C_GRID = [0.1, 1.0, 10.0, 100.0]

FEATURE_INFO = {
    "sig": "Missing signature on the annual form (0/1)", "cle": "Clerical error, e.g. typo (0/1)",
    "doc": "Missing document, e.g. payslip (0/1)", "inc100": "Income deviation as a fraction (0 to 1) = percent / 100",
    "nat_b": "Dual / non-NL nationality group (0/1) PROTECTED ATTRIBUTE, 2019 demonstration only",
    "pc_risk": "Postcode risk zone (0/1) PROXY VARIABLE, 2019 demonstration only",
}

# ---- rule-based baseline: exact port of src/lib/hcai.ts contrib()/score() (default weights, no presumption) ----
def rule_score(df: pd.DataFrame, legacy: bool) -> np.ndarray:
    s = 0.05 + (0.3 * df["sig"]) + (0.3 * df["cle"] if legacy else 0.15 * df["cle"]) + 0.2 * df["doc"] + np.minimum(0.5, df["inc"] / 100 * 0.5)
    if legacy:
        s = s + 0.35 * df["nat_b"] + 0.1 * df["nat_b"]   # the app ties the postcode term to group B as well
    return np.clip(s.to_numpy(dtype=float), 0, 1)


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-z))


def fit_lr(X, y, C):
    m = LogisticRegression(C=C, solver="lbfgs", max_iter=2000)
    m.fit(X, y)
    return m


def best_threshold(y, p):
    best_t, best_f = 0.5, -1.0
    for t in np.round(np.arange(0.02, 0.90, 0.01), 2):
        flag = p >= t
        tp = ((y == 1) & flag).sum(); fp = ((y == 0) & flag).sum(); fn = ((y == 1) & ~flag).sum()
        f1 = 0.0 if tp == 0 else 2 * tp / (2 * tp + fp + fn)
        if f1 > best_f + 1e-12:
            best_t, best_f = float(t), float(f1)
    return best_t, best_f


def predict_ens(coefs, intercepts, X):
    z = X @ coefs.T + intercepts
    pe = sigmoid(z)
    return np.percentile(pe, INTERVAL[0], axis=1), np.percentile(pe, INTERVAL[1], axis=1)


def abstain_mask(lo, hi, thr):
    """Model-uncertainty abstention: the 90 % bootstrap interval contains the review threshold, so the model cannot
    reliably tell which side of the threshold this case falls on. (Class-conditional conformal sets were tried and
    dropped: with an ~8 % positive rate they degenerate and would label p = 0.08 as a 'confident' positive.)"""
    return (lo <= thr) & (hi >= thr)


def train_one(name, df, idx, feats, target, rng_seed, background):
    Xtr, ytr = df.loc[idx["train"], feats].to_numpy(float), df.loc[idx["train"], target].to_numpy()
    Xva, yva = df.loc[idx["val"], feats].to_numpy(float), df.loc[idx["val"], target].to_numpy()
    scores = {C: log_loss(yva, fit_lr(Xtr, ytr, C).predict_proba(Xva)[:, 1]) for C in C_GRID}
    C = min(scores, key=lambda k: (scores[k], k))
    model = fit_lr(Xtr, ytr, C)
    pva = model.predict_proba(Xva)[:, 1]
    thr, f1_val = best_threshold(yva, pva)
    rng = np.random.default_rng(rng_seed)
    coefs, ints = [], []
    for _ in range(N_BOOT_MODELS):
        i = rng.integers(0, len(Xtr), len(Xtr))
        while ytr[i].min() == ytr[i].max():
            i = rng.integers(0, len(Xtr), len(Xtr))
        m = fit_lr(Xtr[i], ytr[i], C)
        coefs.append(m.coef_[0]); ints.append(m.intercept_[0])
    mean = Xtr.mean(axis=0)
    art = {
        "name": name, "target": target, "features": feats, "feature_info": {f: FEATURE_INFO[f] for f in feats},
        "coef": model.coef_[0].tolist(), "intercept": float(model.intercept_[0]), "C": C,
        "val_logloss_by_C": {str(k): float(v) for k, v in scores.items()},
        "threshold": thr, "threshold_selection": "maximises F1 on the validation split",
        "val_f1_at_threshold": f1_val, "shap_background_mean": mean.tolist(),
        "abstention": {"rule": "abstain when the bootstrap interval contains the decision threshold", "uses": "interval"},
        "interval": {"method": "percentile of bootstrap-ensemble predictions", "percentiles": list(INTERVAL), "n_models": N_BOOT_MODELS,
                     "meaning": "Model-parameter uncertainty only (resampling the training data); it is not a guarantee about any real applicant."},
        "ensemble": {"coef": [c.tolist() for c in coefs], "intercept": [float(i) for i in ints]},
        "train_counts": {"n": int(len(ytr)), "positives": int(ytr.sum())},
    }
    return model, art


def explain(model, art, X, X_background):
    """Exact SHAP values in log-odds space via shap.LinearExplainer (interventional, training-mean background)."""
    masker = shap.maskers.Independent(X_background, max_samples=len(X_background))  # full training set, no subsampling
    ex = shap.LinearExplainer(model, masker)
    return np.asarray(ex.shap_values(X)), float(np.ravel(ex.expected_value)[0])


def evaluate(name, art, model, df, idx, feats, target_label, rule_flag_fn):
    te = df.loc[idx["test"]]
    X = te[feats].to_numpy(float)
    p = model.predict_proba(X)[:, 1]
    flag = (p >= art["threshold"]).astype(int)
    grp = te["nat_b"].to_numpy(); pc = te["pc_risk"].to_numpy()
    lo, hi = predict_ens(np.array(art["ensemble"]["coef"]), np.array(art["ensemble"]["intercept"]), X)
    ab = abstain_mask(lo, hi, art["threshold"])
    res = {"decision_threshold": art["threshold"], "n_test": int(len(te))}
    for lab, col in (("vs_ground_truth", "y_true"), ("vs_historical_labels", "y_hist")):
        y = te[col].to_numpy()
        res[lab] = {"overall": overall_metrics(y, p, flag), "ci": bootstrap_ci(y, p, flag, seed=7),
                    "fairness_by_nationality_group": fairness_report(y, p, flag, grp),
                    "fairness_by_postcode_zone": fairness_report(y, p, flag, pc, names=("low_risk_zone", "high_risk_zone"))}
    # uncertainty & abstention (target of this model)
    y = te[target_label].to_numpy()
    keep = ~ab
    res["uncertainty"] = {
        "interval_mean_width": float((hi - lo).mean()), "interval_median_width": float(np.median(hi - lo)),
        "interval_max_width": float((hi - lo).max()),
        "abstention_rule": art["abstention"]["rule"],
        "abstention_rate": float(ab.mean()),
        "abstention_rate_by_group": {"A": float(ab[grp == 0].mean()), "B": float(ab[grp == 1].mean())},
        "accuracy_all": float((flag == y).mean()), "accuracy_when_not_abstaining": float((flag[keep] == y[keep]).mean()) if keep.any() else None,
        "recall_all": float(((flag == 1) & (y == 1)).sum() / max(1, (y == 1).sum())),
        "recall_when_not_abstaining": float(((flag[keep] == 1) & (y[keep] == 1)).sum() / max(1, (y[keep] == 1).sum())) if keep.any() else None,
        "abstained_positive_share": float(ab[y == 1].mean()) if (y == 1).any() else None,
    }
    return res


def build(out: Path, seed: int = DEFAULT_SEED, n: int = DEFAULT_N, data_dir: Path | None = None, sklearn_dir: Path | None = None) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    data_dir = data_dir or ROOT / "ml" / "data"; data_dir.mkdir(parents=True, exist_ok=True)
    df = generate_dataset(n, seed)
    csv = data_dir / "synthetic_dataset.csv"
    df.to_csv(csv, index=False, float_format="%.2f")
    csv_sha = hashlib.sha256(csv.read_bytes()).hexdigest()
    idx = split_indices(len(df), seed)
    Xtr_2019 = df.loc[idx["train"], FEATURES_2019].to_numpy(float); Xtr_2026 = df.loc[idx["train"], FEATURES_2026].to_numpy(float)

    m19, a19 = train_one("legacy_2019_synthetic_proxy_model", df, idx, FEATURES_2019, "y_hist", seed + 11, Xtr_2019)
    m26, a26 = train_one("hcai_2026_proxy_free_model", df, idx, FEATURES_2026, "y_true", seed + 12, Xtr_2026)
    for a in (a19, a26):
        a["trained_on"] = "synthetic data only; demonstrates methodology, NOT real-world predictive validity"
    a19["role"] = ("Synthetic reproduction of how a model trained on a biased historical labelling process absorbs nationality and "
                   "postcode. It is NOT the actual Dutch Tax Administration system.")
    a26["role"] = "Advisory 2026 model. Protected attributes and proxy variables (nat_b, pc_risk) are excluded from its prediction features."
    assert not set(a26["features"]) & {"nat_b", "pc_risk"}

    ev = {"disclaimer": "All figures are computed from held-out synthetic test data. They demonstrate methodology; they are not evidence of real-world validity, legal compliance or production readiness.",
          "dataset": {"n": int(len(df)), "seed": seed, "split": {k: int(len(v)) for k, v in idx.items()}, "sha256": csv_sha,
                      "ground_truth_base_rate": float(df["y_true"].mean()), "historical_flag_base_rate": float(df["y_hist"].mean()),
                      "group_B_share": float(df["nat_b"].mean())}}
    ev["legacy_2019_model"] = evaluate("legacy", a19, m19, df, idx, FEATURES_2019, "y_hist", None)
    ev["hcai_2026_model"] = evaluate("hcai", a26, m26, df, idx, FEATURES_2026, "y_true", None)
    # rule-based baselines (the prototype's original scores), same test rows, same decision rule (band >= 1, i.e. score >= 0.35)
    te = df.loc[idx["test"]]; grp = te["nat_b"].to_numpy(); base = {}
    for lab, legacy in (("legacy_2019_rule", True), ("hcai_2026_rule", False)):
        sc = rule_score(te, legacy); fl = (sc >= 0.35).astype(int)
        y = te["y_true"].to_numpy()
        base[lab] = {"threshold": 0.35, "overall": overall_metrics(y, sc, fl), "fairness_by_nationality_group": fairness_report(y, sc, fl, grp),
                     "note": "Original hand-set rule score (not trained); 'probability' fields are the 0-1 rule score, so calibration is not meaningful."}
    ev["rule_based_baseline"] = base
    # explanation consistency (SHAP additivity + equality with manual linear contributions), on the whole test split
    consistency = {}
    for key, m, a, feats in (("legacy_2019_model", m19, a19, FEATURES_2019), ("hcai_2026_model", m26, a26, FEATURES_2026)):
        X = te[feats].to_numpy(float); bg = df.loc[idx["train"], feats].to_numpy(float)
        sv, base_v = explain(m, a, X, bg)
        logit = m.decision_function(X)
        manual = np.array(a["coef"]) * (X - np.array(a["shap_background_mean"]))
        consistency[key] = {
            "max_abs_additivity_error": float(np.abs(base_v + sv.sum(axis=1) - logit).max()),
            "max_abs_diff_vs_manual_linear_shap": float(np.abs(sv - manual).max()),
            "max_abs_prob_error": float(np.abs(sigmoid(base_v + sv.sum(axis=1)) - m.predict_proba(X)[:, 1]).max()),
            "mean_abs_shap_per_feature": {f: float(np.abs(sv[:, i]).mean()) for i, f in enumerate(feats)},
            "mean_shap_by_group": {f: {"A": float(sv[grp == 0, i].mean()), "B": float(sv[grp == 1, i].mean())} for i, f in enumerate(feats)},
            "base_value_logit": base_v, "explainer": "shap.LinearExplainer (interventional); exact for linear models",
        }
        a["shap_base_value"] = base_v
    ev["explanation_consistency"] = consistency

    # parity fixtures
    rng = np.random.default_rng(seed + 99)
    app_cases = [(0, 0, 0, 8, 1), (1, 0, 0, 5, 0), (0, 1, 1, 12, 1), (1, 0, 1, 70, 0)]  # sig, cle, doc, inc, nat_b  (C-1041..C-1044 mapped as in the app)
    # note: C-1041: sig F cle F doc F inc 8 B ; C-1042: sig T cle F doc F inc 5 A ; C-1043: sig F cle T doc T inc 12 B ; C-1044: sig T cle F doc T inc 70 A
    rows = [dict(sig=s, cle=c, doc=d, inc=i, nat_b=g, pc_risk=g) for s, c, d, i, g in app_cases]
    for _ in range(96):
        rows.append(dict(sig=int(rng.integers(0, 2)), cle=int(rng.integers(0, 2)), doc=int(rng.integers(0, 2)), inc=int(rng.integers(0, 101)),
                         nat_b=int(rng.integers(0, 2)), pc_risk=int(rng.integers(0, 2))))
    fx = pd.DataFrame(rows); fx["inc100"] = fx["inc"] / 100.0
    fixtures = {"description": "Python reference outputs (scikit-learn + shap + numpy) for TypeScript parity tests.", "cases": []}
    outs = {}
    for key, m, a, feats in (("legacy_2019_model", m19, a19, FEATURES_2019), ("hcai_2026_model", m26, a26, FEATURES_2026)):
        X = fx[feats].to_numpy(float); bg = df.loc[idx["train"], feats].to_numpy(float)
        sv, base_v = explain(m, a, X, bg)
        p = m.predict_proba(X)[:, 1]
        lo, hi = predict_ens(np.array(a["ensemble"]["coef"]), np.array(a["ensemble"]["intercept"]), X)
        ab = abstain_mask(lo, hi, a["threshold"])
        outs[key] = dict(p=p, lo=lo, hi=hi, sv=sv, base=base_v, ab=ab, logit=m.decision_function(X))
    for i, r in fx.iterrows():
        e = {"input": {k: float(r[k]) for k in ("sig", "cle", "doc", "inc", "nat_b", "pc_risk")}, "rule_2019": float(rule_score(fx.iloc[[i]], True)[0]), "rule_2026": float(rule_score(fx.iloc[[i]], False)[0])}
        for key, feats in (("legacy_2019_model", FEATURES_2019), ("hcai_2026_model", FEATURES_2026)):
            o = outs[key]
            e[key] = {"p": float(o["p"][i]), "lo": float(o["lo"][i]), "hi": float(o["hi"][i]), "logit": float(o["logit"][i]), "base": o["base"],
                      "shap": {f: float(o["sv"][i, j]) for j, f in enumerate(feats)}, "model_abstains": bool(o["ab"][i]),
                      "flagged": bool(o["p"][i] >= (a19 if key.startswith("legacy") else a26)["threshold"])}
        fixtures["cases"].append(e)

    meta = {"seed": seed, "n": n, "split": {k: int(len(v)) for k, v in idx.items()}, "dataset_sha256": csv_sha,
            "software": {"python": platform.python_version(), "numpy": np.__version__, "pandas": pd.__version__, "scikit-learn": sklearn.__version__, "shap": shap.__version__},
            "models": {"legacy_2019": {"features": FEATURES_2019, "C": a19["C"], "threshold": a19["threshold"]}, "hcai_2026": {"features": FEATURES_2026, "C": a26["C"], "threshold": a26["threshold"]}},
            "excluded_from_2026_features": ["nat_b", "pc_risk"],
            "group_labels_use": "nat_b is retained in the dataset ONLY to compute group fairness metrics on held-out data.",
            "disclosures": [
                "Synthetic data and synthetic historical bias: not the actual Dutch government system or its data.",
                "Training on synthetic data demonstrates methodology, not real-world predictive validity.",
                "2026 labels (y_true) stand in for outcomes of independent human review; real labels would be noisy and biased too.",
                "No legal compliance, certification or production readiness is claimed."]}
    dump = lambda obj, name: (out / name).write_text(json.dumps(obj, indent=2, sort_keys=True) + "\n")
    dump(a19, "model_2019.json"); dump(a26, "model_2026.json"); dump(ev, "evaluation.json"); dump(fixtures, "parity_fixtures.json"); dump(meta, "training_metadata.json")
    sk = sklearn_dir or ROOT / "ml" / "artifacts"; sk.mkdir(parents=True, exist_ok=True)
    joblib.dump(m19, sk / "sklearn_model_2019.joblib"); joblib.dump(m26, sk / "sklearn_model_2026.joblib")
    return {"model_2019": a19, "model_2026": a26, "evaluation": ev, "fixtures": fixtures, "meta": meta}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT); ap.add_argument("--seed", type=int, default=DEFAULT_SEED); ap.add_argument("--n", type=int, default=DEFAULT_N)
    ns = ap.parse_args()
    r = build(ns.out, ns.seed, ns.n)
    e = r["evaluation"]
    print("wrote", ns.out)
    for k in ("legacy_2019_model", "hcai_2026_model"):
        o = e[k]["vs_ground_truth"]["overall"]; f = e[k]["vs_ground_truth"]["fairness_by_nationality_group"]
        print(k, "AUC(truth)=%.3f" % o["auc"], "flag-rate ratio=%s" % f["selection_rate_ratio"], "FPR gap=%s" % f["fpr_gap"])
