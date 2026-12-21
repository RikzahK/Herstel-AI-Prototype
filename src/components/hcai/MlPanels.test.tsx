import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHcai } from "./state";
import { CaseworkerView } from "./CaseworkerView";
import { CitizenView } from "./CitizenView";
import { GovernanceView } from "./GovernanceView";
import { LangCtx } from "./shared";
import { EVALUATION } from "@/lib/ml";
import type { Lang } from "@/lib/hcai";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
const gem = vi.hoisted(() => ({
  status: vi.fn(),
  assist: vi.fn(),
  doc: vi.fn(),
  citizen: vi.fn(),
}));
vi.mock("@/lib/gemini.functions", () => ({
  getGeminiStatus: gem.status,
  runCaseworkerAssist: gem.assist,
  runDocumentAnalysis: gem.doc,
  runCitizenExplanation: gem.citizen,
}));

const assistFallback = {
  ok: true,
  task: "caseworker_assist",
  source: "fallback",
  fallbackReason: "no_api_key",
  data: {
    summary: "Template summary.",
    key_points: ["Point one"],
    questions_for_applicant: [],
    evidence_requests: ["Request payslip"],
    cautions: ["Advice only"],
  },
};
const assistLive = {
  ...assistFallback,
  source: "gemini",
  model: "gemini-2.5-flash",
  fallbackReason: undefined,
  data: { ...assistFallback.data, summary: "Live summary." },
};
beforeEach(() => {
  localStorage.clear();
  Object.values(gem).forEach((m) => m.mockReset());
  gem.status.mockResolvedValue({ configured: false, model: "gemini-2.5-flash" });
});
afterEach(cleanup);

/** Renders a portal with state prepared by `prep`; returns the live hook result. */
function setup(
  view: "A" | "B" | "D",
  lang: Lang,
  prep: (h: ReturnType<typeof useHcai>) => void = () => {},
  cid = "C-1041",
) {
  const hook = renderHook(() => useHcai());
  act(() => {
    hook.result.current.setCid(cid);
  });
  act(() => prep(hook.result.current));
  const Ui = () => {
    const s = hook.result.current;
    return (
      <LangCtx.Provider value={lang}>
        {view === "A" ? (
          <CaseworkerView s={s} />
        ) : view === "B" ? (
          <CitizenView s={s} />
        ) : (
          <GovernanceView s={s} />
        )}
      </LangCtx.Provider>
    );
  };
  const r = render(<Ui />);
  return { hook, r, rerender: () => r.rerender(<Ui />) };
}
const reveal = (h: ReturnType<typeof useHcai>) => h.setPrelim("info");

describe("Caseworker portal", () => {
  it("hides the model estimate until the independent assessment is recorded (automation-bias safeguard)", () => {
    setup("A", "en");
    expect(screen.queryByTestId("ml-advisory")).toBeNull();
  });
  it("shows estimate, interval, SHAP bars, verified explanation and a separate baseline label (2026, EN)", () => {
    setup("A", "en", reveal);
    const card = screen.getByTestId("ml-advisory");
    expect(within(card).getByLabelText("Model estimate")).toHaveTextContent(/%$/);
    expect(within(card).getByLabelText("90% interval")).toBeInTheDocument();
    expect(card).toHaveTextContent(/Explanation verified/);
    expect(card).toHaveTextContent(/Nationality, postcode and migration status are not inputs/);
    expect(card).not.toHaveTextContent(/Nationality group \(protected attribute\)/);
    expect(screen.getByText(/AI model: factor contributions/)).toBeInTheDocument();
    expect(screen.getByTestId("ai-assistant")).toHaveTextContent(/never decides/);
  });
  it("renders in Dutch", () => {
    setup("A", "nl", reveal);
    expect(screen.getByTestId("ml-advisory")).toHaveTextContent(
      /Geschatte kans op onregelmatigheid/,
    );
    expect(screen.getByTestId("ai-assistant")).toHaveTextContent(/De AI-assistent leest en legt uit/);
  });
  it("abstains for incomplete evidence (C-1044) and shows the reason instead of a number", () => {
    setup("A", "en", reveal, "C-1044");
    const card = screen.getByTestId("ml-advisory");
    expect(card).toHaveTextContent(/The model abstains/);
    expect(card).toHaveTextContent(/Evidence incomplete/);
    expect(within(card).queryByLabelText("Model estimate")).toBeNull();
  });
  it("2019 mode: shows the reconstruction with unmasked proxies and no AI assistant", () => {
    setup("A", "en", (h) => {
      h.setMode("2019");
    });
    const card = screen.getByTestId("ml-advisory");
    expect(card).toHaveTextContent(/2019 reconstruction/);
    expect(card).toHaveTextContent(/Nationality group \(protected attribute\)/);
    expect(card).toHaveTextContent(/never available to 2019 caseworkers/);
    expect(screen.queryByTestId("ai-assistant")).toBeNull();
  });
  it("assistant without a key shows the clearly labelled fallback, logs to the audit trail and changes no case record", async () => {
    gem.assist.mockResolvedValue(assistFallback);
    const { hook } = setup("A", "en", reveal);
    const before = JSON.stringify(hook.result.current.cases),
      n = hook.result.current.audit.length;
    expect(await screen.findByText(/No API key: fallback templates/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Summarise case/ }));
    expect(await screen.findByText(/Fallback template: no AI model was used/)).toBeInTheDocument();
    expect(screen.getByText("Template summary.")).toBeInTheDocument();
    const sent = gem.assist.mock.calls[0]![0].data;
    expect(Object.keys(sent).sort()).toEqual([
      "caseId",
      "completeness",
      "factors",
      "lang",
      "ml",
    ]);
    await waitFor(() => expect(hook.result.current.audit.length).toBe(n + 1));
    expect(hook.result.current.audit[0]).toMatchObject({
      actor: "CASEWORKER",
      action: "AI_ASSIST",
    });
    expect(hook.result.current.audit[0]!.detail).toMatch(/source=fallback.*no record changed/);
    expect(JSON.stringify(hook.result.current.cases)).toBe(before);
    expect(hook.result.current.dec).toEqual({});
  });
  it("labels a live Gemini answer as such", async () => {
    gem.assist.mockResolvedValue(assistLive);
    gem.status.mockResolvedValue({ configured: true, model: "gemini-2.5-flash" });
    setup("A", "en", reveal);
    fireEvent.click(screen.getByRole("button", { name: /Summarise case/ }));
    expect(await screen.findByText(/Generated by the AI assistant · gemini-2.5-flash/)).toBeInTheDocument();
    expect(screen.getByText("Live summary.")).toBeInTheDocument();
  });
  it("shows an error and changes nothing when the server call throws", async () => {
    gem.assist.mockRejectedValue(new Error("boom"));
    const { hook } = setup("A", "en", reveal);
    const n = hook.result.current.audit.length;
    fireEvent.click(screen.getByRole("button", { name: /Summarise case/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Nothing was changed/);
    expect(hook.result.current.audit.length).toBe(n);
  });
  it("document analysis sends pasted text, needs human verification and is not written to the record", async () => {
    gem.doc.mockResolvedValue({
      ok: true,
      task: "document_analysis",
      source: "gemini",
      model: "m",
      data: {
        summary: "Payslip read.",
        fields: [
          { field: "Gross salary", value: "2640", quote: "Gross salary: 2640", confidence: "high" },
        ],
        concerns: [],
        missing_items: [],
        needs_human_check: true,
      },
    });
    const { hook } = setup("A", "en", reveal);
    const before = JSON.stringify(hook.result.current.cases);
    const btn = screen.getByRole("button", { name: "Analyse document" });
    expect(btn).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Insert synthetic sample payslip/ }));
    expect(btn).toBeEnabled();
    fireEvent.click(btn);
    expect(await screen.findByText("Payslip read.")).toBeInTheDocument();
    expect(screen.getByText(/must verify this extraction/)).toBeInTheDocument();
    expect(gem.doc.mock.calls[0]![0].data).toMatchObject({ caseId: "C-1041", docKind: "payslip" });
    expect(JSON.stringify(hook.result.current.cases)).toBe(before);
  });
});

describe("Citizen portal", () => {
  it("shows the plain-language model view without protected attributes, in EN and NL", () => {
    setup("B", "en");
    expect(screen.getByTestId("citizen-ml")).toHaveTextContent(
      /Not used: nationality, second nationality, origin, postcode/,
    );
    cleanup();
    setup("B", "nl");
    expect(screen.getByTestId("citizen-ml")).toHaveTextContent(/Niet gebruikt: nationaliteit/);
  });
  it("explains abstention for an incomplete file", () => {
    setup("B", "en", () => {}, "C-1044");
    expect(screen.getByTestId("citizen-ml")).toHaveTextContent(/The model gave no estimate/);
  });
  it("Gemini explanation is labelled, keeps the objection route in view and is logged", async () => {
    gem.citizen.mockResolvedValue({
      ok: true,
      task: "citizen_explanation",
      source: "fallback",
      fallbackReason: "no_api_key",
      data: {
        explanation: "Uitleg.",
        what_you_can_do: ["Stuur loonstrook"],
        reminder: "U kunt bezwaar maken.",
      },
    });
    const { hook } = setup("B", "nl");
    const n = hook.result.current.audit.length;
    fireEvent.click(screen.getByRole("button", { name: /Leg uit in gewone taal/ }));
    expect(await screen.findByText(/Sjabloon-terugval/)).toBeInTheDocument();
    expect(screen.getByText("U kunt bezwaar maken.")).toBeInTheDocument();
    expect(gem.citizen.mock.calls[0]![0].data.lang).toBe("nl");
    await waitFor(() => expect(hook.result.current.audit.length).toBe(n + 1));
    expect(screen.getByText(/Het het oneens\?|Het oneens\?/)).toBeInTheDocument();
  });
  it("2019 mode keeps the legacy citizen view free of the new explanation", () => {
    setup("B", "en", (h) => h.setMode("2019"));
    expect(screen.queryByTestId("citizen-ml")).toBeNull();
  });
});

describe("Governance (DPO auditor) portal", () => {
  const ratio = (m: "legacy_2019_model" | "hcai_2026_model") =>
    EVALUATION[m].vs_ground_truth.fairness_by_nationality_group.selection_rate_ratio!.toFixed(2);
  it("2026: shows computed fairness figures, disclaimers and the labelled 2019 comparison", () => {
    setup("D", "en");
    const p = screen.getByTestId("ml-governance");
    expect(p).toHaveTextContent(new RegExp(ratio("hcai_2026_model").replace(".", "\\.")));
    expect(p).toHaveTextContent(/Labelled comparison: synthetic 2019 proxy-bias demonstration/);
    expect(p).toHaveTextContent(/not real-world predictive validity/);
    expect(p).toHaveTextContent(/No legal compliance or production certification is claimed/);
    expect(p).toHaveTextContent(EVALUATION.dataset.sha256.slice(0, 10));
  });
  it("2019: shows the proxy-bias demonstration with the 2019 figures and proxy rows", () => {
    setup("D", "en", (h) => h.setMode("2019"));
    const p = screen.getByTestId("ml-governance");
    expect(p).toHaveTextContent(/Synthetic 2019 proxy bias demonstrated/);
    expect(p).toHaveTextContent(new RegExp(ratio("legacy_2019_model").replace(".", "\\.")));
    expect(p).toHaveTextContent(/Nationality group \(protected attribute\)/);
    expect(p).not.toHaveTextContent(/Labelled comparison/);
  });
  it("renders in Dutch", () => {
    setup("D", "nl");
    expect(screen.getByTestId("ml-governance")).toHaveTextContent(/Audit van het getrainde model/);
  });
});
