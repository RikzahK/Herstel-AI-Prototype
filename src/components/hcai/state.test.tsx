import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHcai } from "./state";
import { letterAllowed, score, verifyAudit, type Choice } from "@/lib/hcai";

const REASON = "I reviewed the dossier myself and this outcome is proportionate to the facts.";
type H = { current: ReturnType<typeof useHcai> };
/** Fills the whole decision gate for the selected case and submits. */
function decide(result: H, choice: Choice, cat: "" | "clerical" = "") {
  act(() => { if (!result.current.prelim[result.current.cid]) result.current.setPrelim("info"); });
  act(() => { result.current.setChoice(choice); result.current.setReason(REASON); result.current.setAck(true); result.current.setAwb([true, true, true]); if (cat) result.current.setCat(cat); });
  act(() => result.current.submitDec());
}

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("abstained caseworker decisions", () => {
  it("records C-1044 without an override category and preserves no-score metadata after reload", () => {
    const { result, unmount } = renderHook(() => useHcai());
    act(() => result.current.setCid("C-1044"));
    act(() => {
      result.current.setPrelim("info");
      result.current.setChoice("info");
      result.current.setReason("I reviewed the incomplete dossier and documented a proportionate human decision.");
      result.current.setAck(true);
      result.current.setAwb([true, true, true]);
      result.current.setWi("doc", false);
    });
    act(() => result.current.submitDec());
    expect(result.current.dec["C-1044"]).toMatchObject({ choice: "info", ov: false, noScore: true, s: expect.closeTo(0.7193, 3) });
    expect(result.current.dec["C-1044"]?.cat).toBeUndefined();
    expect(result.current.audit[0]?.action).toBe("Human decision (no AI score)");
    expect(result.current.audit[0]?.detail).toContain("AI=none");
    unmount();
    const reloaded = renderHook(() => useHcai());
    expect(reloaded.result.current.dec["C-1044"]).toMatchObject({ ov: false, noScore: true });
  });
});

describe("citizen recourse mode guards", () => {
  it("bezwaar does nothing in 2019 and files an appeal in 2026", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setMode("2019"));
    const audit = result.current.audit;
    act(() => result.current.bezwaar());
    expect(result.current.appeal).toEqual({});
    expect(result.current.audit).toBe(audit);
    act(() => result.current.setMode("2026"));
    act(() => result.current.bezwaar());
    expect(result.current.appeal).toEqual({});
    act(() => result.current.bezwaar(["3:2"]));
    expect(result.current.appeal["C-1041"]).toBe(true);
    expect(result.current.audit[0]?.action).toBe("BEZWAAR_FILED");
  });

  it("requestCallback does nothing in 2019 and requests contact in 2026", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setMode("2019"));
    const audit = result.current.audit;
    act(() => result.current.requestCallback());
    expect(result.current.callback).toEqual({});
    expect(result.current.audit).toBe(audit);
    act(() => result.current.setMode("2026"));
    act(() => result.current.requestCallback());
    expect(result.current.callback["C-1041"]).toBe(true);
    expect(result.current.audit[0]?.action).toBe("CALLBACK_REQUESTED");
  });

  it("upload does nothing in 2019 and supplies the missing document in 2026", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setCid("C-1043"));
    expect(result.current.cases["C-1043"]?.f.doc).toBe(true);
    act(() => result.current.setMode("2019"));
    const { cases, wi, audit } = result.current;
    act(() => result.current.upload({ name: "payslip.pdf", size: 10, type: "application/pdf" }));
    expect(result.current.cases).toBe(cases);
    expect(result.current.wi).toBe(wi);
    expect(result.current.audit).toBe(audit);
    act(() => result.current.setMode("2026"));
    act(() => result.current.upload({ name: "payslip.pdf", size: 10, type: "application/pdf" }));
    expect(result.current.cases["C-1043"]?.f.doc).toBe(false);
    expect(result.current.wi["C-1043"]?.doc).toBe(false);
    expect(result.current.audit[0]?.action).toBe("DOC_UPLOAD");
  });
});
describe("separate 2019 and 2026 records", () => {
  it("keeps 2026 uploads, decisions and objections out of 2019 and survives a reload", () => {
    const { result, unmount } = renderHook(() => useHcai());
    act(() => result.current.setCid("C-1043"));
    act(() => result.current.upload({ name: "payslip.pdf", size: 10, type: "application/pdf" }));
    act(() => result.current.bezwaar(["3:4"]));
    act(() => result.current.setMode("2019"));
    expect(result.current.cases["C-1043"]?.f.doc).toBe(true);
    expect(result.current.appeal).toEqual({});
    expect(result.current.audit.some((a) => a.action === "DOC_UPLOAD")).toBe(false);
    unmount();
    const again = renderHook(() => useHcai());
    expect(again.result.current.mode).toBe("2019");
    act(() => again.result.current.setMode("2026"));
    expect(again.result.current.cases["C-1043"]?.f.doc).toBe(false);
    expect(again.result.current.appeal["C-1043"]).toBe(true);
  });
});

describe("C-1044 abstention protection", () => {
  it("refuses approve and reject in the decision handler, even with a complete form", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setCid("C-1044"));
    for (const choice of ["approve", "reject"] as const) {
      decide(result, choice);
      expect(result.current.dec["C-1044"]).toBeUndefined();
    }
    expect(result.current.audit.some((a) => /HUMAN_|Human decision/.test(a.action))).toBe(false);
  });
  it("is not unlocked by what-if settings, only by supplied evidence", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setCid("C-1044"));
    act(() => result.current.setWi("doc", false));
    act(() => result.current.setWi("sig", false));
    decide(result, "approve");
    expect(result.current.dec["C-1044"]).toBeUndefined();
  });
  it("allows a hold, then a final decision only after the evidence is supplied and the case is reopened", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setCid("C-1044"));
    decide(result, "info");
    expect(result.current.dec["C-1044"]).toMatchObject({ choice: "info", noScore: true });
    expect(letterAllowed(result.current.dec["C-1044"]!)).toBe(true);
    act(() => result.current.reopen());
    expect(result.current.dec["C-1044"]?.choice).toBe("info");
    act(() => result.current.upload({ name: "payslip.pdf", size: 10, type: "application/pdf" }));
    act(() => result.current.reopen());
    expect(result.current.dec["C-1044"]).toBeUndefined();
    decide(result, "reject", "clerical");
    expect(result.current.dec["C-1044"]).toMatchObject({ choice: "reject", noScore: false });
    expect(result.current.audit.map((a) => a.action)).toContain("DECISION_REOPENED");
    expect(verifyAudit(result.current.audit)).toBe(true);
  });
});

describe("validation, persistence and audit integrity", () => {
  it("refuses an override without a reason category and accepts it with one", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setCid("C-1042"));
    decide(result, "escalate");
    expect(result.current.dec["C-1042"]).toBeUndefined();
    decide(result, "escalate", "clerical");
    expect(result.current.dec["C-1042"]).toMatchObject({ choice: "escalate", ov: true, cat: "clerical" });
  });
  it("keeps C-1042 and C-1044 decisions after a refresh, with a valid audit chain", () => {
    const first = renderHook(() => useHcai());
    act(() => first.result.current.setCid("C-1042"));
    decide(first.result, "approve", "clerical");
    act(() => first.result.current.setCid("C-1044"));
    decide(first.result, "info");
    first.unmount();
    const { result } = renderHook(() => useHcai());
    expect(result.current.dec["C-1042"]?.choice).toBe("approve");
    expect(result.current.dec["C-1044"]?.choice).toBe("info");
    expect(verifyAudit(result.current.audit)).toBe(true);
    expect(result.current.audit.length).toBeGreaterThanOrEqual(5);
  });
  it("refuses an objection with an unknown ground", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.bezwaar(["9:99"]));
    expect(result.current.appeal).toEqual({});
  });
});

describe("historical 2019 comparison isolation", () => {
  it("keeps the C-1043 2019 prediction unchanged after a 2026 upload and decision", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setCid("C-1043"));
    act(() => result.current.upload({ name: "payslip.pdf", size: 10, type: "application/pdf" }));
    decide(result, "approve");
    expect(result.current.modeCases["2026"]["C-1043"]?.f.doc).toBe(false);
    const f19 = result.current.modeCases["2019"]["C-1043"]!.f;
    expect(f19.doc).toBe(true);
    expect(score(f19, { mode: "2019", presumption: false, grp: "B" })).toBeCloseTo(0.5076, 3);
    act(() => result.current.setMode("2019"));
    expect(score(result.current.cases["C-1043"]!.f, result.current.ctx("C-1043"))).toBeCloseTo(0.5076, 3);
    expect(result.current.dec).toEqual({});
    act(() => result.current.setMode("2026"));
    expect(result.current.dec["C-1043"]?.choice).toBe("approve");
    expect(result.current.cases["C-1043"]?.f.doc).toBe(false);
  });
  it("ignores 2019-mode attempts to decide, upload, object or recalibrate", () => {
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setMode("2019"));
    const before = JSON.stringify(result.current.modeCases);
    decide(result, "info");
    act(() => { result.current.upload({ name: "payslip.pdf", size: 10, type: "application/pdf" }); result.current.bezwaar(["3:2"]); });
    expect(result.current.dec).toEqual({});
    expect(JSON.stringify(result.current.modeCases)).toBe(before);
    act(() => result.current.setMode("2026"));
    expect(result.current.dec).toEqual({});
    expect(result.current.prelim).toEqual({});
  });
});

describe("browser-tab synchronisation", () => {
  it("adopts records saved by another tab", () => {
    const other = renderHook(() => useHcai());
    act(() => other.result.current.requestCallback());
    const saved = localStorage.getItem("toeslagen-hcai-v4")!;
    other.unmount();
    localStorage.clear();
    const { result } = renderHook(() => useHcai());
    expect(result.current.callback).toEqual({});
    act(() => { localStorage.setItem("toeslagen-hcai-v4", saved); window.dispatchEvent(new StorageEvent("storage", { key: "toeslagen-hcai-v4", newValue: saved })); });
    expect(result.current.callback["C-1041"]).toBe(true);
    expect(verifyAudit(result.current.audit)).toBe(true);
  });
  it("does not overwrite newer records from another tab with a stale save", () => {
    const other = renderHook(() => useHcai());
    act(() => other.result.current.requestCallback());
    const newer = localStorage.getItem("toeslagen-hcai-v4")!;
    other.unmount();
    localStorage.clear();
    const { result } = renderHook(() => useHcai());
    act(() => result.current.setWi("inc", 20));
    localStorage.setItem("toeslagen-hcai-v4", newer);
    act(() => result.current.setWi("inc", 30));
    expect(localStorage.getItem("toeslagen-hcai-v4")).toBe(newer);
    expect(result.current.callback["C-1041"]).toBe(true);
  });
});
