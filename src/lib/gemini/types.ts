// Client-safe request/response contracts for the Gemini-assisted features. No secrets and no server code live here.
import { z } from "zod";

export const LangSchema = z.enum(["en", "nl"]);
export const CaseIdSchema = z.string().regex(/^C-\d{4}$/);
const FeatureSchema = z.enum(["sig", "cle", "doc", "inc100"]);
/** Only the minimum the assistant needs. Names, nationality, group and postcode are never sent to Gemini. */
export const MlSummarySchema = z
  .object({
    available: z.boolean(),
    abstainReasons: z.array(z.enum(["incomplete_evidence", "model_uncertainty"])).max(2),
    threshold: z.number().min(0).max(1),
    p: z.number().min(0).max(1).optional(),
    lo: z.number().min(0).max(1).optional(),
    hi: z.number().min(0).max(1).optional(),
    contributions: z.array(z.object({ feature: FeatureSchema, shap: z.number().finite() })).max(4),
  })
  .strict();
export const FactorsSchema = z
  .object({ sig: z.boolean(), cle: z.boolean(), doc: z.boolean(), inc: z.number().min(0).max(100) })
  .strict();

const MAX_IMAGE_B64 = 4_000_000;
export const DocAnalysisReqSchema = z
  .object({
    lang: LangSchema,
    caseId: CaseIdSchema,
    docKind: z.enum(["payslip", "tax", "contract", "other"]),
    text: z.string().max(8000).optional(),
    image: z
      .object({
        mime: z.enum(["image/png", "image/jpeg", "image/webp", "application/pdf"]),
        data: z
          .string()
          .regex(/^[A-Za-z0-9+/=]+$/)
          .max(MAX_IMAGE_B64),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((r) => !!(r.text?.trim() || r.image), { message: "Provide document text or an image" });
export const CaseAssistReqSchema = z
  .object({
    lang: LangSchema,
    caseId: CaseIdSchema,
    factors: FactorsSchema,
    completeness: z.number().min(0).max(1),
    ml: MlSummarySchema,
  })
  .strict();
export const CitizenExplainReqSchema = z
  .object({
    lang: LangSchema,
    caseId: CaseIdSchema,
    factors: FactorsSchema,
    ml: MlSummarySchema,
    status: z.enum(["waiting", "decided"]),
  })
  .strict();

const Str = (n: number) => z.string().trim().min(1).max(n);
export const DocAnalysisResSchema = z
  .object({
    summary: Str(700),
    fields: z
      .array(
        z.object({
          field: Str(80),
          value: Str(160),
          quote: Str(240),
          confidence: z.enum(["high", "medium", "low"]),
        }),
      )
      .max(12),
    concerns: z.array(Str(300)).max(6),
    missing_items: z.array(Str(200)).max(6),
    needs_human_check: z.boolean(),
  })
  .strict();
export const CaseAssistResSchema = z
  .object({
    summary: Str(700),
    key_points: z.array(Str(300)).max(5),
    questions_for_applicant: z.array(Str(300)).max(5),
    evidence_requests: z.array(Str(300)).max(5),
    cautions: z.array(Str(300)).max(4),
  })
  .strict();
export const CitizenExplainResSchema = z
  .object({
    explanation: Str(1200),
    what_you_can_do: z.array(Str(300)).max(5),
    reminder: Str(400),
  })
  .strict();

export type DocAnalysisReq = z.infer<typeof DocAnalysisReqSchema>;
export type CaseAssistReq = z.infer<typeof CaseAssistReqSchema>;
export type CitizenExplainReq = z.infer<typeof CitizenExplainReqSchema>;
export type DocAnalysisRes = z.infer<typeof DocAnalysisResSchema>;
export type CaseAssistRes = z.infer<typeof CaseAssistResSchema>;
export type CitizenExplainRes = z.infer<typeof CitizenExplainResSchema>;
export type TaskName = "document_analysis" | "caseworker_assist" | "citizen_explanation";
export type FallbackReason =
  | "no_api_key"
  | "auth_error"
  | "rate_limited"
  | "upstream_error"
  | "timeout"
  | "blocked"
  | "invalid_response"
  | "decision_guard"
  | "local_rate_limit";
/** `source` tells the user exactly what produced the text: a live Gemini call or the deterministic template fallback. */
export type AssistEnvelope<T> = {
  ok: true;
  task: TaskName;
  source: "gemini" | "fallback";
  model?: string;
  fallbackReason?: FallbackReason;
  data: T;
};
export type AssistFailure = { ok: false; task: TaskName; error: "invalid_request" };
export type GeminiStatus = { configured: boolean; model: string };
