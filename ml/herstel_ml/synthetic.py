"""Reproducible synthetic data generator for the HERSTEL AI prototype.

IMPORTANT DISCLOSURE
--------------------
Everything produced here is SYNTHETIC. The generating process below is an assumption made by the
prototype authors to demonstrate (a) how a model trained on a biased historical labelling process learns
proxy variables and (b) how excluding protected attributes / proxies changes behaviour. It is NOT a
reconstruction of the actual Dutch Tax Administration (Belastingdienst) 2013-2019 risk model, whose
internals and data are not reproduced here. Results do not establish real-world predictive validity.

Generating process (all randomness from numpy.random.default_rng(seed))
-----------------------------------------------------------------------
Per applicant:
  nat_b       ~ Bernoulli(0.30)       dual / non-NL nationality group ("B"); 0.30 mirrors the 210/690 split of
                                      the prototype's governance counters.
  pc_risk     ~ Bernoulli(0.55) if nat_b else Bernoulli(0.12)   "postcode risk zone": a proxy correlated with nat_b.
  sig         ~ Bernoulli(0.10)       missing signature       } administrative factors, SAME distribution in
  cle         ~ Bernoulli(0.12)       clerical error          } both groups: any group disparity in outcomes
  doc         ~ Bernoulli(0.15)       missing document        } therefore comes from the labelling process.
  inc         : 85% round(|N(6, 5)|) clipped to [0, 30]; 15% uniform integers in [20, 100]   (income deviation, %)

Ground truth ("confirmed irregularity after independent review"), independent of nat_b and pc_risk:
  y_true ~ Bernoulli(sigmoid(-4.0 + 0.055*inc + 0.6*doc + 0.3*sig + 0.1*cle))
  Clerical errors and missing signatures are only weakly related to real irregularity (design assumption).

Historical 2019-style label ("flagged as suspected fraud by the biased historical process"):
  y_hist ~ Bernoulli(sigmoid(-4.2 + 0.04*inc + 0.9*sig + 0.9*cle + 0.5*doc + 1.5*nat_b + 0.8*pc_risk + 1.5*y_true))
  The nat_b and pc_risk terms encode the synthetic historical bias being demonstrated.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

DEFAULT_SEED = 20260101
DEFAULT_N = 20000
FEATURES_2026 = ["sig", "cle", "doc", "inc100"]
FEATURES_2019 = ["sig", "cle", "doc", "inc100", "nat_b", "pc_risk"]
PROTECTED_AND_PROXY = ["nat_b", "pc_risk"]


def _sigmoid(z: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-z))


def generate_dataset(n: int = DEFAULT_N, seed: int = DEFAULT_SEED) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    nat_b = (rng.random(n) < 0.30).astype(int)
    pc_risk = (rng.random(n) < np.where(nat_b == 1, 0.55, 0.12)).astype(int)
    sig = (rng.random(n) < 0.10).astype(int)
    cle = (rng.random(n) < 0.12).astype(int)
    doc = (rng.random(n) < 0.15).astype(int)
    big = rng.random(n) < 0.15
    small_inc = np.clip(np.round(np.abs(rng.normal(6, 5, n))), 0, 30)
    big_inc = rng.integers(20, 101, n)
    inc = np.where(big, big_inc, small_inc).astype(int)

    p_true = _sigmoid(-4.0 + 0.055 * inc + 0.6 * doc + 0.3 * sig + 0.1 * cle)
    y_true = (rng.random(n) < p_true).astype(int)
    p_hist = _sigmoid(-4.2 + 0.04 * inc + 0.9 * sig + 0.9 * cle + 0.5 * doc + 1.5 * nat_b + 0.8 * pc_risk + 1.5 * y_true)
    y_hist = (rng.random(n) < p_hist).astype(int)

    df = pd.DataFrame({"sig": sig, "cle": cle, "doc": doc, "inc": inc, "inc100": inc / 100.0,
                       "nat_b": nat_b, "pc_risk": pc_risk, "y_true": y_true, "y_hist": y_hist})
    df.insert(0, "id", np.arange(n))
    return df


def split_indices(n: int, seed: int = DEFAULT_SEED) -> dict[str, np.ndarray]:
    """Disjoint random split: train 60 %, validation 15 %, calibration 10 %, held-out test 15 %."""
    rng = np.random.default_rng(seed + 1)
    perm = rng.permutation(n)
    a, b, c = int(0.60 * n), int(0.75 * n), int(0.85 * n)
    return {"train": perm[:a], "val": perm[a:b], "cal": perm[b:c], "test": perm[c:]}
