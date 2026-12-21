import json
import numpy as np
from herstel_ml.train import abstain_mask, predict_ens, sigmoid


def test_shap_is_additive_and_matches_model_predictions(built):
    r, _ = built
    c = r["evaluation"]["explanation_consistency"]
    for k in ("legacy_2019_model", "hcai_2026_model"):
        assert c[k]["max_abs_additivity_error"] < 1e-9
        assert c[k]["max_abs_prob_error"] < 1e-9
        assert c[k]["max_abs_diff_vs_manual_linear_shap"] < 1e-9


def test_fixture_shap_sums_to_logit_and_probability(built):
    r, _ = built
    for case in r["fixtures"]["cases"]:
        for k in ("legacy_2019_model", "hcai_2026_model"):
            o = case[k]
            assert abs(o["base"] + sum(o["shap"].values()) - o["logit"]) < 1e-9
            assert abs(sigmoid(o["logit"]) - o["p"]) < 1e-9


def test_2026_explanations_never_attribute_to_protected_features(built):
    r, _ = built
    for case in r["fixtures"]["cases"]:
        assert set(case["hcai_2026_model"]["shap"]) == {"sig", "cle", "doc", "inc100"}


def test_2019_shap_exposes_proxy_reliance(built):
    r, _ = built
    mean = r["evaluation"]["explanation_consistency"]["legacy_2019_model"]["mean_shap_by_group"]
    assert mean["nat_b"]["B"] > mean["nat_b"]["A"] + 0.3


def test_interval_is_ordered_and_brackets_most_point_predictions(built):
    r, _ = built
    cs = r["fixtures"]["cases"]
    for c in cs:
        for k in ("legacy_2019_model", "hcai_2026_model"):
            assert c[k]["lo"] <= c[k]["hi"]
    inside = np.mean([c["hcai_2026_model"]["lo"] <= c["hcai_2026_model"]["p"] <= c["hcai_2026_model"]["hi"] for c in cs])
    assert inside > 0.9


def test_abstention_rule_semantics():
    lo, hi = np.array([0.2, 0.30, 0.40]), np.array([0.3, 0.36, 0.5])
    assert abstain_mask(lo, hi, 0.33).tolist() == [False, True, False]


def test_abstention_flag_in_fixtures_matches_rule(built):
    r, _ = built
    for c in r["fixtures"]["cases"]:
        o = c["hcai_2026_model"]
        assert o["model_abstains"] == (o["lo"] <= r["model_2026"]["threshold"] <= o["hi"])


def test_ensemble_reproduces_fixture_interval(built):
    r, _ = built
    m = r["model_2026"]; c = r["fixtures"]["cases"][3]
    x = np.array([[c["input"]["sig"], c["input"]["cle"], c["input"]["doc"], c["input"]["inc"] / 100]])
    lo, hi = predict_ens(np.array(m["ensemble"]["coef"]), np.array(m["ensemble"]["intercept"]), x)
    assert abs(lo[0] - c["hcai_2026_model"]["lo"]) < 1e-12 and abs(hi[0] - c["hcai_2026_model"]["hi"]) < 1e-12


def test_uncertainty_report_is_computed_not_constant(built):
    r, _ = built
    u = r["evaluation"]["hcai_2026_model"]["uncertainty"]
    assert 0 <= u["abstention_rate"] <= 1 and u["interval_mean_width"] > 0
