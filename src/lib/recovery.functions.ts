import { createServerFn } from "@tanstack/react-start";
import { generateResponse, GatewayError } from "@lovable.dev/ai-gateway";
import type {} from "@/ai-gateway.types";

export type AccountDiagnosis = {
  likely_issue: string;
  confidence: "high" | "medium" | "low";
  explanation: string;
  steps: string[];
  if_unresolved: string;
};

export type DiagnoseResult =
  | { ok: true; diagnosis: AccountDiagnosis }
  | { ok: false; message: string };

const MIN_CHARS = 15;
const MAX_CHARS = 2000;

const INSTRUCTIONS = [
  "You are the account-access assistant for Engageflow, an SMM (social media marketing) reseller panel.",
  "Customers describe a problem they have accessing their account. Identify the single most likely cause and give recovery steps.",
  "Known facts about Engageflow you may rely on:",
  "- Sign-in uses an email address and password. Google sign-in is also available.",
  "- New sign-ups must verify their email with a six-digit code sent by email before they can enter the app.",
  "- Password recovery sends a reset link to the account's email address.",
  "- Passwords must be at least 8 characters.",
  "- Accounts can be suspended or banned by the team; suspended users cannot sign in.",
  "- Wallet funding happens through Paystack; that is separate from sign-in.",
  "- Support tickets are opened from inside the app at the Tickets page; the support team replies there.",
  "Rules:",
  "- Never ask the customer to share their password, one-time code, or full card details.",
  "- Never claim you have performed any action on the account or that you can see their data.",
  "- Give practical, specific steps the customer can try themselves, ordered from most to least likely to help.",
  "- Keep language simple and friendly; no technical jargon.",
  "- If the description is too vague to diagnose, pick the most likely cause anyway and say what extra detail would help.",
  'Respond with strict JSON only, no markdown fences, matching exactly: {"likely_issue": string, "confidence": "high" | "medium" | "low", "explanation": string, "steps": string[], "if_unresolved": string}',
  "- likely_issue: one short sentence naming the most probable cause. explanation: 1-3 sentences on why this is likely and what is happening. steps: 3 to 6 short actionable steps. if_unresolved: what to do next, including opening a support ticket.",
].join("\n");

type GatewayOutputItem = {
  type?: string;
  content?: Array<{ type?: string; text?: string }>;
};

function extractOutputText(response: { output?: GatewayOutputItem[] }): string {
  return (response.output ?? [])
    .flatMap((item) =>
      item.type === "message"
        ? (item.content ?? []).filter((part) => part.type === "output_text").map((part) => part.text ?? "")
        : [],
    )
    .join("")
    .trim();
}

function parseJsonBlock(raw: string): unknown {
  const withoutFences = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = withoutFences.indexOf("{");
  const end = withoutFences.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  try {
    return JSON.parse(withoutFences.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

function toDiagnosis(parsed: unknown): AccountDiagnosis | null {
  if (typeof parsed !== "object" || parsed === null) return null;
  const value = parsed as Record<string, unknown>;
  const likely_issue = typeof value["likely_issue"] === "string" ? value["likely_issue"].trim() : "";
  const explanation = typeof value["explanation"] === "string" ? value["explanation"].trim() : "";
  const steps = Array.isArray(value["steps"])
    ? value["steps"].filter((step): step is string => typeof step === "string" && step.trim().length > 0).map((step) => step.trim()).slice(0, 6)
    : [];
  const if_unresolved = typeof value["if_unresolved"] === "string" ? value["if_unresolved"].trim() : "";
  const confidence = value["confidence"] === "high" || value["confidence"] === "medium" || value["confidence"] === "low"
    ? value["confidence"]
    : "medium";
  if (!likely_issue || !explanation || steps.length === 0) return null;
  return {
    likely_issue: likely_issue.slice(0, 300),
    confidence,
    explanation: explanation.slice(0, 900),
    steps,
    if_unresolved: (if_unresolved || "Open a support ticket from your account and include what you have already tried.").slice(0, 500),
  };
}

export const diagnoseAccountIssue = createServerFn({ method: "POST" })
  .inputValidator((input: { problem?: unknown }) => {
    if (typeof input !== "object" || input === null || typeof (input as { problem?: unknown }).problem !== "string") {
      throw new Error("Describe the problem you are having.");
    }
    return { problem: (input as { problem: string }).problem };
  })
  .handler(async ({ data }): Promise<DiagnoseResult> => {
    const problem = data.problem.trim();
    if (problem.length < MIN_CHARS) {
      return { ok: false, message: "Describe the problem in a little more detail so it can be diagnosed." };
    }
    if (problem.length > MAX_CHARS) {
      return { ok: false, message: "Please keep the description under 2,000 characters." };
    }

    try {
      const response = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: INSTRUCTIONS,
        input: `Customer's description of their account access problem:\n"""${problem}"""`,
        max_output_tokens: 1600,
      });
      const diagnosis = toDiagnosis(parseJsonBlock(extractOutputText(response)));
      if (!diagnosis) {
        return { ok: false, message: "The assistant could not format its answer. Please try again." };
      }
      return { ok: true, diagnosis };
    } catch (error) {
      // Gateway calls are not automatically replayed after SDK retries stop; surface a safe message.
      if (error instanceof GatewayError) {
        console.error("[access-doctor] gateway error", { code: error.code, httpStatus: error.httpStatus });
      } else {
        console.error("[access-doctor] unexpected error", error);
      }
      return {
        ok: false,
        message: "The assistant is unavailable right now. Please try again in a moment, or open a support ticket.",
      };
    }
  });
