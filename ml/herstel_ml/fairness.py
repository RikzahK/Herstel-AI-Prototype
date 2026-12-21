"""Fairness, calibration and uncertainty metrics computed from held-out predictions (never hard-coded)."""
from __future__ import annotations

import numpy as np
from sklearn.metrics import roc_auc_score, brier_score_loss, log_loss


def _safe_div(a: float, b: float) -> float | None:
    return None if b == 0 else a / b


def confusion(y: np.ndarray, flag: np.ndarray) -> dict:
    tp = int(((y == 1) & (flag == 1)).sum()); fp = int(((y == 0) & (flag == 1)).sum())
    tn = int(((y == 0) & (flag == 0)).sum()); fn = int(((y == 1) & (flag == 0)).sum())
    return {"tp": tp, "fp": fp, "tn": tn, "fn": fn}


def calibration_bins(y: np.ndarray, p: np.ndarray, n_bins: int = 10) -> dict:
    """Equal-width reliability bins; ECE = sum_b (n_b / n) * |mean_pred_b - observed_b|."""
    edges = np.linspace(0, 1, n_bins + 1)
    idx = np.clip(np.digitize(p, edges[1:-1], right=False), 0, n_bins - 1)
    bins, ece = [], 0.0
    for b in range(n_bins):
        m = idx == b
        if m.sum() == 0:
            bins.append({"lo": float(edges[b]), "hi": float(edges[b + 1]), "n": 0, "mean_pred": None, "observed": None})
            continue
        mp, ob = float(p[m].mean()), float(y[m].mean())
        ece += (m.sum() / len(p)) * abs(mp - ob)
        bins.append({"lo": float(edges[b]), "hi": float(edges[b + 1]), "n": int(m.sum()), "mean_pred": mp, "observed": ob})
    return {"bins": bins, "ece": float(ece)}


def group_metrics(y: np.ndarray, p: np.ndarray, flag: np.ndarray) -> dict:
    cm = confusion(y, flag)
    n = len(y)
    out = {
        "n": int(n), "base_rate": float(y.mean()) if n else None,
        "selection_rate": float(flag.mean()) if n else None,
        "tpr": _safe_div(cm["tp"], cm["tp"] + cm["fn"]), "fpr": _safe_div(cm["fp"], cm["fp"] + cm["tn"]),
        "ppv": _safe_div(cm["tp"], cm["tp"] + cm["fp"]), **cm,
        "mean_predicted": float(p.mean()) if n else None,
        "brier": float(brier_score_loss(y, p)) if n else None,
    }
    out["ece"] = calibration_bins(y, p)["ece"] if n else None
    return out


def ratio_min_max(a: float | None, b: float | None) -> float | None:
    if a is None or b is None or max(a, b) == 0:
        return None
    return float(min(a, b) / max(a, b))


def fairness_report(y: np.ndarray, p: np.ndarray, flag: np.ndarray, group: np.ndarray, names: tuple[str, str] = ("A", "B")) -> dict:
    """Group metrics for group 0 (names[0]) vs group 1 (names[1]) plus parity ratios.

    * selection_rate_ratio: min/max of the FLAG rates (same convention as the prototype's parity monitor).
    * favourable_outcome_ratio: min/max of the NOT-flagged rates, the usual four-fifths (80 %) convention where
      the favourable outcome is the one the applicant wants. Both are reported; neither is a legal test.
    * equalised-odds gaps use the supplied label y (ground truth, unless stated otherwise by the caller).
    """
    g = {names[i]: group_metrics(y[group == i], p[group == i], flag[group == i]) for i in (0, 1)}
    a, b = g[names[0]], g[names[1]]
    fav = (None if a["selection_rate"] is None else 1 - a["selection_rate"], None if b["selection_rate"] is None else 1 - b["selection_rate"])
    return {
        "groups": g,
        "selection_rate_ratio": ratio_min_max(a["selection_rate"], b["selection_rate"]),
        "favourable_outcome_ratio": ratio_min_max(*fav),
        "four_fifths_pass_flag_rate": (lambda r: None if r is None else bool(r >= 0.8))(ratio_min_max(a["selection_rate"], b["selection_rate"])),
        "four_fifths_pass_favourable": (lambda r: None if r is None else bool(r >= 0.8))(ratio_min_max(*fav)),
        "tpr_gap": None if a["tpr"] is None or b["tpr"] is None else float(b["tpr"] - a["tpr"]),
        "fpr_gap": None if a["fpr"] is None or b["fpr"] is None else float(b["fpr"] - a["fpr"]),
        "fpr_ratio_b_over_a": _safe_div(b["fpr"], a["fpr"]) if a["fpr"] not in (None, 0) and b["fpr"] is not None else None,
        "ece_gap": None if a["ece"] is None or b["ece"] is None else float(b["ece"] - a["ece"]),
    }


def overall_metrics(y: np.ndarray, p: np.ndarray, flag: np.ndarray) -> dict:
    cm = confusion(y, flag)
    return {
        "n": int(len(y)), "base_rate": float(y.mean()), "selection_rate": float(flag.mean()),
        "auc": float(roc_auc_score(y, p)), "brier": float(brier_score_loss(y, p)),
        "log_loss": float(log_loss(y, np.clip(p, 1e-9, 1 - 1e-9))),
        "accuracy": float((flag == y).mean()),
        "precision": _safe_div(cm["tp"], cm["tp"] + cm["fp"]), "recall": _safe_div(cm["tp"], cm["tp"] + cm["fn"]),
        "fpr": _safe_div(cm["fp"], cm["fp"] + cm["tn"]), **cm, "calibration": calibration_bins(y, p),
    }


def bootstrap_ci(y: np.ndarray, p: np.ndarray, flag: np.ndarray, seed: int, n_boot: int = 1000) -> dict:
    """Percentile 95 % bootstrap confidence intervals over the held-out test set (resampling test rows)."""
    rng = np.random.default_rng(seed)
    n = len(y)
    auc, rec, prec = [], [], []
    for _ in range(n_boot):
        i = rng.integers(0, n, n)
        if y[i].min() == y[i].max():
            continue
        auc.append(roc_auc_score(y[i], p[i]))
        cm = confusion(y[i], flag[i])
        r = _safe_div(cm["tp"], cm["tp"] + cm["fn"]); q = _safe_div(cm["tp"], cm["tp"] + cm["fp"])
        if r is not None: rec.append(r)
        if q is not None: prec.append(q)
    ci = lambda v: [float(np.percentile(v, 2.5)), float(np.percentile(v, 97.5))]
    return {"n_boot": n_boot, "auc_95": ci(auc), "recall_95": ci(rec), "precision_95": ci(prec)}
