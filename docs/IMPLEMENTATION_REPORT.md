# HERSTEL AI – Implementation report

## 1. Architecture and files changed
Existing stack reused: TanStack Start + Vite + React + Tailwind, Vitest, bun lockfile. No new runtime services.

```
ml/                                   NEW  Python training pipeline (training-time only)
  herstel_ml/{synthetic,train,fairness}.py, tests/ (26 tests), data/synthetic_dataset.csv, artifacts/*.joblib
src/lib/ml/index.ts                   NEW  pure-TS inference: probability, bootstrap interval, exact SHAP, abstention, consistency check
src/lib/ml/artifacts/*.json           NEW  model_2019, model_2026, evaluation, parity_fixtures, training_metadata (generated)
src/lib/ml/ml.test.ts                 NEW  19 tests incl. Python↔TS parity
src/lib/gemini/types.ts               NEW  strict zod request/response contracts (client-safe)
src/server/gemini.server.ts           NEW  server-only Gemini client, guards, fallback (key read here only)
src/lib/gemini.functions.ts           NEW  TanStack server functions (dynamic import of the server module)
src/server/*.test.ts                  NEW  39 mocked-Gemini tests + 5 key-security tests
src/components/hcai/MlPanels.tsx      NEW  model card, AI assistant, citizen explanation, governance audit panel
src/components/hcai/MlPanels.test.tsx NEW  16 UI tests (3 portals, EN/NL, both modes)
src/components/hcai/{CaseworkerView,CitizenView,GovernanceView,shared}.tsx  EDITED (insert panels; relabel rule score as baseline; Card test-id)
src/test/setup.ts (ResizeObserver stub), vite.config.ts (server-side GEMINI_* env load), package.json (+@testing-library/dom, scripts)
.env.example, .gitignore, scripts/check-no-secrets-in-bundle.mjs, README.md, ml/README.md, AGENTS.md  NEW/UPDATED
```
Preserved: all three portals, EN/NL, 2019/2026 modes with separate records, decision/objection workflows, audit chain, persistence, existing synthetic cases, the rule-based score (src/lib/hcai.ts is unmodified). The Evaluation Sandbox was not reintroduced.

## 2. Features implemented
* **Trained models**: scikit-learn logistic regression ×2 (synthetic 2019 proxy-bias model; 2026 model with nationality/postcode excluded – asserted in tests), seeded synthetic data (seed 20260101, n=20000), 60/15/10/15 train/validation/calibration/held-out split, C and decision threshold chosen on validation only, test set untouched until evaluation. Retraining is byte-for-byte reproducible (verified).
* **Explainability**: exact interventional linear SHAP (`shap.LinearExplainer`, full-training background). Consistency verified: max |base+ΣSHAP−logit| = 1.3e-15 (2026), 1.3e-15 (2019); the UI re-checks it live for every displayed case.
* **Fairness / uncertainty**: all figures computed from held-out data (below). 90% bootstrap-ensemble intervals (200 models); abstention on incomplete evidence (existing rule) or when the interval straddles the review threshold.
* **Gemini** (direct API, server-side key): document analysis (text or image/PDF upload), caseworker summary/questions, plain-language citizen explanation, EN/NL; strict request schemas, JSON-schema response validation, decision-language guard, timeouts, one retry, per-process rate limit, labelled fallback without a key, audit entries. Gemini never decides or edits records.
* **Mode handling**: 2019 shows the model reconstruction with unmasked proxies (auditor view; no assistants, legacy citizen view unchanged); 2026 shows the safeguarded model, assistants and explanation.

## 3. Model performance and fairness (held-out synthetic test set, n=3000; from evaluation.json)
Group A = single nationality, group B = dual/other. Ground truth = synthetic "confirmed irregularity" (base rate 8.6%).

| Model | AUC (95% CI) | Precision / recall | ECE | Flag rate A / B | Flag-rate ratio | Favourable ratio | FPR A / B | FPR ratio B/A |
|---|---|---|---|---|---|---|---|---|
| 2019 synthetic proxy model | 0.796 (0.762–0.827) | 47.1% / 54.7% | 0.041 | 6.9% / 17.6% | 0.39 | 0.88 | 2.4% / 13.7% | 5.8 |
| 2026 model (no proxies) | 0.811 (0.779–0.845) | 57.8% / 53.2% | 0.008 | 8.0% / 8.5% | 0.94 | 0.99 | 3.3% / 4.7% | 1.4 |
| Rule baseline, 2019 weights | 0.688 | 13.5% / 75.5% | n/a | 26.2% / 100.0% | 0.26 | 0.00 | 22.2% / 100.0% | 4.5 |
| Rule baseline, 2026 weights | 0.792 | 28.1% / 60.8% | n/a | 18.6% / 20.1% | 0.93 | 0.98 | 14.3% / 16.6% | 1.2 |

Reading: the synthetic 2019 model flags group B at a much higher rate and wrongly flags innocent group-B applicants several times more often; it still passes the favourable-outcome four-fifths ratio because most people are not flagged, which is why several metrics are shown together. The 2026 model meets the 0.80 flag-rate heuristic on this test set with a small FPR gap. These are sample estimates (≈3000 test rows); a smaller 8 000-row run in the tests showed the 2026 flag-rate ratio can fall just under 0.80 from sampling noise alone.
Uncertainty/abstention: mean 90% interval width 1.4%; model-uncertainty abstention rate 0.7% (2026), 2.3% (2019 reconstruction; the legacy system itself never abstained). Accuracy when not abstaining 92.8% vs 92.4% overall.

## 4. Test and build results (actually executed in this environment)
| Check | Result |
|---|---|
| TypeScript tests (Vitest) | **138 passed / 138** (59 pre-existing regression tests + 79 new) |
| Python tests (pytest) | **26 passed / 26** |
| Type check (`tsc --noEmit`) | clean |
| Production build (`vite build`) | succeeded |
| API-key scan of build output (sentinel key set) | key absent from client and server output; no Gemini host/header/variable in browser assets |
| ESLint on new files | clean. Whole project: pre-existing 5 370 Prettier + 11 other findings in legacy files; my edits to those files add 5 Prettier findings (formatting only) |
| Retrain reproducibility | artifacts byte-identical on rerun |
| Dev server | `GET /` returned 200; client bundle contains only opaque RPC ids for server functions |

## 5. Gemini configuration
See README: copy `.env.example` → `.env`, set `GEMINI_API_KEY` (optional `GEMINI_MODEL`, default `gemini-2.5-flash`); on a host set it as a server secret.

## 6. Known limitations and unfinished items
* **Live Gemini was never called**: no API key and no outbound access in this environment. Request/response handling is covered only by mocked tests; model-name/endpoint behaviour against the real API is unverified. Please test with your key.
* **No real-browser end-to-end run** (no browser available here): UI behaviour was verified by jsdom component tests, not by clicking through the running app; the HTTP round trip of server functions was not exercised. Layout/visual appearance of the new panels was not inspected.
* Deployment target: the build uses the project's Cloudflare/nitro preset; reading `process.env.GEMINI_API_KEY` there was not tested on a real host.
* Synthetic data only; labels for the 2026 model are an assumption; no real-world validity, legal compliance or certification is claimed.
* Conformal prediction sets were tried and dropped (degenerate at an ~8% positive rate); abstention by interval is rare and reflects parameter uncertainty only.
* `AGENTS.md` (Lovable block) says to keep model calls on Lovable's gateway; this build follows your explicit instruction to use the direct Gemini API instead.
* `npm install` fails on this repo (npm arborist bug with `overrides`); use bun (documented).
* Existing Prettier non-conformance in legacy files was left untouched.
