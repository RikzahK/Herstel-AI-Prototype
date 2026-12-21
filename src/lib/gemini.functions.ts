// Server functions: the only bridge between the browser and Gemini. The handlers import the server-only module
// dynamically, so the API key and the Gemini client never enter the browser bundle.
import { createServerFn } from "@tanstack/react-start";
import { CaseAssistReqSchema, CitizenExplainReqSchema, DocAnalysisReqSchema } from "./gemini/types";

export const getGeminiStatus = createServerFn({ method: "GET" }).handler(async () =>
  (await import("../server/gemini.server")).geminiStatus(),
);
export const runDocumentAnalysis = createServerFn({ method: "POST" })
  .validator(DocAnalysisReqSchema)
  .handler(async ({ data }) => (await import("../server/gemini.server")).analyseDocument(data));
export const runCaseworkerAssist = createServerFn({ method: "POST" })
  .validator(CaseAssistReqSchema)
  .handler(async ({ data }) => (await import("../server/gemini.server")).assistCaseworker(data));
export const runCitizenExplanation = createServerFn({ method: "POST" })
  .validator(CitizenExplainReqSchema)
  .handler(async ({ data }) => (await import("../server/gemini.server")).explainToCitizen(data));
