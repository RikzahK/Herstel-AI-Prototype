# HERSTEL AI – Python training pipeline

Training-time only. The deployed web app has **no Python dependency**: models are exported as JSON to
`src/lib/ml/artifacts/` and evaluated in TypeScript (`src/lib/ml/index.ts`).

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r ml/requirements.txt
cd ml && python -m herstel_ml.train        # regenerates data, models, evaluation, parity fixtures
python -m pytest -q                         # 26 Python tests
```

| Module | Purpose |
|---|---|
| `herstel_ml/synthetic.py` | Documented, seeded synthetic data generator (seed 20260101, n = 20 000) and 60/15/10/15 split |
| `herstel_ml/train.py` | Logistic regression (C chosen on validation), threshold (max F1 on validation), 200-model bootstrap ensemble, exact SHAP, evaluation, export |
| `herstel_ml/fairness.py` | Selection rate, TPR, FPR, PPV, calibration/ECE, four-fifths ratios, bootstrap CIs |

Models
* **2019 synthetic proxy model** – features: signature, clerical error, document, income deviation **+ nationality group + postcode zone**; trained on a *synthetic, deliberately biased* historical labelling process. Demonstrates how proxy bias is absorbed.
* **2026 model** – same four administrative features only; trained on synthetic "confirmed after independent review" labels. Protected attributes and proxies are excluded (asserted in tests).

Outputs: `model_2019.json`, `model_2026.json`, `evaluation.json`, `parity_fixtures.json`, `training_metadata.json`
(in `src/lib/ml/artifacts/`), `data/synthetic_dataset.csv`, and scikit-learn `.joblib` files in `ml/artifacts/`
(load only files you trust).

**Disclosure:** all data is synthetic. This demonstrates methodology, not real-world predictive validity, and is not a
reconstruction of the actual Dutch Tax Administration system. No legal compliance or certification is claimed.
