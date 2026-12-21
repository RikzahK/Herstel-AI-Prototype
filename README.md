# HERSTEL AI – Responsible AI Prototype (full upgrade)

**A Human-Centred AI Prototype for Transparent, Accountable and Fair Public Administration**

Academic prototype inspired by the Dutch childcare benefits scandal (Toeslagenaffaire). Three portals (Caseworker
Decision Console, Citizen Transparency Portal, DPO Auditor / Governance Lab), English and Dutch, a **2019 Legacy Black
Box** mode and a **2026 HCAI Safeguarded** mode with separate records. Humans keep final decision authority.

## What the upgrade adds
| Capability | Where |
|---|---|
| Trained scikit-learn models (2019 synthetic proxy-bias model, 2026 proxy-free model), exported to JSON, evaluated in TypeScript | `ml/`, `src/lib/ml/` |
| Exact SHAP feature contributions with a live consistency check (base + Σ contributions = model output) | Caseworker model card, Governance panel |
| Held-out fairness metrics (selection rate, TPR, FPR, calibration, four-fifths ratios), uncertainty intervals, abstention | Governance panel (computed from `evaluation.json`) |
| Google Gemini (server-side, direct API): document analysis, case summary/questions, plain-language citizen explanation, EN/NL | `src/server/gemini.server.ts`, `src/lib/gemini.functions.ts` |
| Clearly labelled deterministic fallback when no key is set | same |
| One trained model per mode drives every case score; no hand-set scoring | `src/lib/hcai.ts`, `src/lib/ml/` |

## Architecture
TanStack Start (React) app. Model inference runs in TypeScript from exported JSON; Python is only needed to retrain. AI assistant calls go through server functions. Records are kept in browser storage; there is no database. The training script and `evaluation.json` still contain the earlier rule baseline so reported results stay reproducible; the app does not use it.

## Quick start
Requirements: Node 20+ and [Bun](https://bun.sh) (the project lockfile is `bun.lock`; `npm install` hits an npm-arborist bug with the `overrides` block), Python 3.11+ only if you want to retrain.

```bash
bun install
bun run dev            # http://localhost:5173 – works without any key
bun run test           # TypeScript tests
bun run build
```

The app works fully **without** a Gemini key: only the Gemini assistants fall back to labelled templates.

## Gemini configuration (optional, server-side only)
```bash
cp .env.example .env   # git-ignored
# edit .env:  GEMINI_API_KEY=<your key from https://aistudio.google.com/apikey>
#             GEMINI_MODEL=gemini-3.5-flash-lite   (optional)
```
* The key is read from `process.env` on the server only (never `VITE_`-prefixed, never in the browser bundle). `vite.config.ts` loads `GEMINI_*` from `.env` for local development; on a host, set it as a secret/environment variable.
* Requests carry only case ID, factor flags and model figures: **no name, nationality, group or postcode**. Request schemas are strict and reject extra fields.
* Gemini output is validated (JSON schema), checked by a guard that discards decision-like wording, and shown as advisory text. It never changes a case record.
* Each use is written to the audit log (`AI_ASSIST`, `AI_DOC_ANALYSIS`, `AI_EXPLANATION`).
* **Live Gemini behaviour has not been verified in this delivery** (no key was available); only mocked-API tests were run.

## Retraining
```bash
python3 -m pip install -r ml/requirements.txt
bun run ml:train       # regenerates src/lib/ml/artifacts/* (deterministic: fixed seeds)
bun run ml:test        # 26 Python tests
bun run test           # includes Python↔TypeScript parity tests against the regenerated fixtures
```

## Verification
`bun run verify` runs type-check, TypeScript tests, Python tests, production build and the bundle secret scan
(`GEMINI_API_KEY=<sentinel> bun run build && bun run check:secrets` for the strongest check).

## Limitations (read these)
* All data is synthetic; training demonstrates methodology, **not real-world predictive validity**. The 2019 model is a synthetic illustration of proxy bias, **not** the actual Dutch government system.
* The 2026 model's labels stand in for independent review outcomes; real labels would be noisy and potentially biased.
* Fairness ratios are heuristics, not legal tests. No legal compliance, DPIA sign-off or production certification is claimed.
* Browser-local state and a simulated DigiD session; no real authentication or backend persistence.
* Abstention is mainly driven by incomplete evidence; model-uncertainty abstention is rare because bootstrap intervals are narrow (parameter uncertainty only).

HERSTEL AI is an academic demonstration prototype and not a production government decision-making system.
