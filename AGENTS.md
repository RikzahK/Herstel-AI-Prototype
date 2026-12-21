<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->


## Prototype architecture
- The Evaluation feature (page, sessions, questionnaires, exports) is removed; the view type has only Citizen, Caseworker and Auditor, and stored evaluation data is dropped on the next save.
- Keep mode-specific assurance seals, oversight statuses and fairness rows in the shared pure library; every portal must describe the same simulated controls for the selected mode.
- Persist whether AI abstained with each decision and derive override classification from saved evidence, never what-if inputs; this preserves decision meaning across reloads and evidence changes.
- Keep footer information dialogs browser-local and separate from simulation state; policy links must open readable content without submitting data or fabricating a reporting service.
- Preserve the imported client-only simulation and browser-local state; no real authentication or service is required for this academic prototype.
- Keep scoring and audit calculations in the imported pure-function library so all portals use the same rules.
- Keep the existing index route client-rendered to preserve browser-local state and audit timing behavior.
- Guard citizen recourse at the state-action boundary as well as the view, so Legacy mode cannot mutate recourse or upload state through hidden controls.
- Decorative document and handshake images use an isolated background layer and never intercept clicks or change measured layout.
- Scope emblem opacity with its own modifier and size the compliance backdrop explicitly beyond dialog padding, overriding image max-width; this keeps decorations independent and full-bleed without changing content geometry.
- Portal page backgrounds are decorative absolute layers in the existing shared page shell, selected by the current portal; this keeps all portal layouts and state unchanged.
- The auditor regional-map asset renders as the first SVG layer beneath translucent geography and existing interactive markers; this preserves map dimensions and marker behavior.
- Evidence completeness (item list and its explanation), the single Legacy result label, mode-specific flag parity, override statistics and dossier summaries come from the shared pure library; views never recompute them, so every portal shows the same figure and wording.
- Override rate, its numerator/denominator and its chart derive from one function over saved decisions where AI issued a score; never from the audit log.
- A score is displayed only when the factors it is computed from do not trigger abstention; abstained totals are hidden in every panel, comparison, heatmap, export and letter reference.
- Trained models are exported by `ml/herstel_ml/train.py` as JSON to `src/lib/ml/artifacts/` and evaluated in pure TypeScript (`src/lib/ml`); no Python runs in the deployed app. Never hard-code a model or fairness result; the UI reads `evaluation.json`. The rule-based score in `hcai.ts` stays a separately labelled baseline.
- Gemini is called only from `src/server/gemini.server.ts` through server functions in `src/lib/gemini.functions.ts`; the key is server-side only, requests are minimal and strict, output is schema-validated and decision-guarded, and results are advisory (never written to case records). Note: the user explicitly requested a direct Google Gemini integration, which deliberately departs from the "keep model calls on Lovable's gateway" rule in the Lovable block above.
