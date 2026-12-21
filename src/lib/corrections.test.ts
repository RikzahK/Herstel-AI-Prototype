import { describe, expect, it } from "vitest";
import { fprParity, uploadError } from "./hcai";
describe("submission corrections", () => {
  it("reports FPR ratio as Group B / Group A", () => {
    expect(fprParity("2026").ratio).toBeCloseTo(1.42, 1);
    expect(fprParity("2019").ratio).toBeCloseTo(5.82, 1);
  });
});

describe("evidence upload validation", () => {
  it("accepts PDF and images up to 2.8 MB only", () => {
    const f = (type: string, size: number) => uploadError({ name: "x", type, size });
    expect(f("application/pdf", 2_800_000)).toBeNull();
    expect(f("image/png", 10)).toBeNull();
    expect(f("image/png", 2_800_001)).toBe("size");
    expect(f("text/plain", 10)).toBe("type");
  });
});
