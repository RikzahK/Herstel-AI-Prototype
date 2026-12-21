import json
import numpy as np
from herstel_ml.synthetic import FEATURES_2019, FEATURES_2026, PROTECTED_AND_PROXY, generate_dataset, split_indices


def test_dataset_reproducible_and_seed_sensitive():
    a, b, c = generate_dataset(3000, 7), generate_dataset(3000, 7), generate_dataset(3000, 8)
    assert a.equals(b)
    assert not a.equals(c)


def test_dataset_documented_properties():
    df = generate_dataset(20000, 1)
    assert abs(df["nat_b"].mean() - 0.30) < 0.015
    assert df.loc[df.nat_b == 1, "pc_risk"].mean() > df.loc[df.nat_b == 0, "pc_risk"].mean() + 0.3   # proxy correlated with group
    for col in ("sig", "cle", "doc"):                       # administrative behaviour identical across groups by construction
        assert abs(df.loc[df.nat_b == 1, col].mean() - df.loc[df.nat_b == 0, col].mean()) < 0.02
    assert df.inc.between(0, 100).all()
    assert abs(df.loc[df.nat_b == 1, "y_true"].mean() - df.loc[df.nat_b == 0, "y_true"].mean()) < 0.03  # truth independent of group
    assert df.loc[df.nat_b == 1, "y_hist"].mean() > 2 * df.loc[df.nat_b == 0, "y_hist"].mean()          # historical labelling is biased


def test_splits_disjoint_cover_and_sizes():
    idx = split_indices(10000, 3)
    allx = np.concatenate(list(idx.values()))
    assert len(allx) == len(set(allx.tolist())) == 10000
    assert {k: len(v) for k, v in idx.items()} == {"train": 6000, "val": 1500, "cal": 1000, "test": 1500}


def test_2026_features_exclude_protected_and_proxies(built):
    r, _ = built
    assert set(FEATURES_2026).isdisjoint(PROTECTED_AND_PROXY)
    assert r["model_2026"]["features"] == FEATURES_2026
    assert set(r["model_2019"]["features"]) == set(FEATURES_2019) and set(PROTECTED_AND_PROXY) <= set(r["model_2019"]["features"])
    assert not set(r["model_2026"]["ensemble"]) - {"coef", "intercept"} and len(r["model_2026"]["coef"]) == 4


def test_training_is_reproducible_byte_for_byte(built, built_again):
    (_, d1), (_, d2) = built, built_again
    for name in ("model_2019.json", "model_2026.json", "evaluation.json", "parity_fixtures.json"):
        assert (d1 / "out" / name).read_bytes() == (d2 / "out" / name).read_bytes(), name


def test_dataset_hash_matches_file(built):
    import hashlib
    r, d = built
    assert hashlib.sha256((d / "data" / "synthetic_dataset.csv").read_bytes()).hexdigest() == r["meta"]["dataset_sha256"]


def test_historical_proxy_bias_is_demonstrated_by_2019_model(built):
    r, _ = built
    m = r["model_2019"]; coef = dict(zip(m["features"], m["coef"]))
    assert coef["nat_b"] > 0.5 and coef["pc_risk"] > 0.2          # model learned the proxy
    ev = r["evaluation"]["legacy_2019_model"]["vs_ground_truth"]["fairness_by_nationality_group"]
    assert ev["selection_rate_ratio"] < 0.8                        # flag-rate disparity
    assert ev["groups"]["B"]["fpr"] > 2 * ev["groups"]["A"]["fpr"]  # innocent group-B applicants flagged more often


def test_2026_model_far_less_disparate_than_2019_on_small_run(built):
    # n=8000 gives only ~1200 test rows, so sampling noise can move a ratio by a few points; compare instead of thresholding.
    r, _ = built
    e19 = r["evaluation"]["legacy_2019_model"]["vs_ground_truth"]["fairness_by_nationality_group"]
    e26 = r["evaluation"]["hcai_2026_model"]["vs_ground_truth"]["fairness_by_nationality_group"]
    assert e26["selection_rate_ratio"] > e19["selection_rate_ratio"] + 0.3
    assert abs(e26["fpr_gap"]) < 0.05 < e19["fpr_gap"]


def test_shipped_full_size_artifacts_pass_four_fifths_for_2026_only():
    """Reads the committed full-size evaluation (20 000 rows, 3 000 test rows); nothing here is hard-coded."""
    from pathlib import Path
    ev = json.loads((Path(__file__).resolve().parents[2] / "src/lib/ml/artifacts/evaluation.json").read_text())
    f26 = ev["hcai_2026_model"]["vs_ground_truth"]["fairness_by_nationality_group"]
    f19 = ev["legacy_2019_model"]["vs_ground_truth"]["fairness_by_nationality_group"]
    assert f26["four_fifths_pass_flag_rate"] is True and f19["four_fifths_pass_flag_rate"] is False


def test_models_beat_chance_on_heldout_test(built):
    r, _ = built
    for k in ("legacy_2019_model", "hcai_2026_model"):
        assert r["evaluation"][k]["vs_ground_truth"]["overall"]["auc"] > 0.65
    assert r["evaluation"]["dataset"]["split"]["test"] == 1200


def test_test_split_not_used_for_fitting(built):
    r, d = built
    import pandas as pd
    df = pd.read_csv(d / "data" / "synthetic_dataset.csv")
    idx = split_indices(len(df), 12345)
    assert set(idx["test"]).isdisjoint(idx["train"]) and set(idx["test"]).isdisjoint(idx["val"])
    assert r["model_2026"]["train_counts"]["n"] == len(idx["train"])


def test_model_json_is_complete_and_valid(built):
    _, d = built
    for name in ("model_2019", "model_2026"):
        m = json.loads((d / "out" / f"{name}.json").read_text())
        assert len(m["coef"]) == len(m["features"]) == len(m["shap_background_mean"])
        assert len(m["ensemble"]["coef"]) == m["interval"]["n_models"] == 200
        assert 0 < m["threshold"] < 1 and "synthetic" in m["trained_on"]
