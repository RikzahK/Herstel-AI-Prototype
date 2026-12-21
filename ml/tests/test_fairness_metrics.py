import numpy as np
from herstel_ml.fairness import calibration_bins, confusion, fairness_report, group_metrics, ratio_min_max


def test_confusion_and_group_rates_known_values():
    y = np.array([1, 1, 0, 0, 0, 0, 1, 0]); flag = np.array([1, 0, 1, 0, 0, 0, 1, 0])
    assert confusion(y, flag) == {"tp": 2, "fp": 1, "tn": 4, "fn": 1}
    m = group_metrics(y, np.where(flag == 1, 0.8, 0.1), flag)
    assert m["selection_rate"] == 3 / 8 and m["tpr"] == 2 / 3 and m["fpr"] == 1 / 5 and m["ppv"] == 2 / 3


def test_four_fifths_and_gaps_known_values():
    # group 0: 10 people, 2 flagged (20 %); group 1: 10 people, 5 flagged (50 %)
    y = np.array([1, 1, 0, 0, 0, 0, 0, 0, 0, 0] * 2)
    g = np.array([0] * 10 + [1] * 10)
    flag = np.array([1, 0, 1, 0, 0, 0, 0, 0, 0, 0] + [1, 1, 1, 1, 1, 0, 0, 0, 0, 0])
    p = flag * 0.7 + 0.1
    r = fairness_report(y, p, flag, g)
    assert abs(r["selection_rate_ratio"] - 0.4) < 1e-12 and r["four_fifths_pass_flag_rate"] is False
    assert abs(r["favourable_outcome_ratio"] - 0.5 / 0.8) < 1e-12 and r["four_fifths_pass_favourable"] is False
    assert abs(r["groups"]["A"]["fpr"] - 1 / 8) < 1e-12 and abs(r["groups"]["B"]["fpr"] - 3 / 8) < 1e-12
    assert abs(r["fpr_gap"] - 0.25) < 1e-12 and abs(r["fpr_ratio_b_over_a"] - 3.0) < 1e-12
    assert abs(r["tpr_gap"] - 0.5) < 1e-12


def test_ratio_handles_zero_and_none():
    assert ratio_min_max(0.0, 0.0) is None and ratio_min_max(None, 0.3) is None and ratio_min_max(0.2, 0.4) == 0.5


def test_calibration_perfect_and_miscalibrated():
    p = np.array([0.1] * 10 + [0.9] * 10); y = np.array([1] + [0] * 9 + [1] * 9 + [0])
    assert calibration_bins(y, p)["ece"] < 1e-12
    y_bad = np.array([1] * 10 + [0] * 10)   # every bin is wrong by 0.9
    assert abs(calibration_bins(y_bad, p)["ece"] - 0.9) < 1e-12


def test_reported_group_metrics_consistent_with_overall(built):
    r, _ = built
    f = r["evaluation"]["hcai_2026_model"]["vs_ground_truth"]
    n = sum(f["fairness_by_nationality_group"]["groups"][g]["n"] for g in "AB")
    assert n == f["overall"]["n"]
    sel = sum(f["fairness_by_nationality_group"]["groups"][g]["selection_rate"] * f["fairness_by_nationality_group"]["groups"][g]["n"] for g in "AB") / n
    assert abs(sel - f["overall"]["selection_rate"]) < 1e-12
