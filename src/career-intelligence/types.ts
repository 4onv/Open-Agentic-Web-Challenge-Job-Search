import { z } from "zod";

export const LIMITS = {
  facts: 40,
  factText: 500,
  question: 2000,
  clarification: 3000,
  followUp: 300,
  maxChars: 5000,
  proposals: 12,
} as const;

const id = z.string().min(1).max(100);

export const factSchema = z.object({
  id,
  /** One atomic statement, in the applicant's words. */
  text: z.string().trim().min(1).max(LIMITS.factText),
  /** Where it came from. Kept on the host; never sent to the model. */
  source: z.object({
    kind: z.enum(["user_clarification", "resume_selection", "manual", "answer_bank"]),
    label: z.string().max(200).optional(),
  }),
  project: z.string().trim().min(1).max(100).nullable(),
  contribution: z.enum(["personal", "team", "unknown"]),
  confirmation: z.enum(["confirmed", "proposed", "rejected"]),
  /** Optional structured value, so contradictions are caught without the model. */
  claim: z
    .object({ attribute: z.string().min(1).max(60), value: z.string().min(1).max(100) })
    .optional(),
});
export type Fact = z.infer<typeof factSchema>;

export type ModelRequest = { system: string; user: string };
/** The host owns the model, key, endpoint and transport. */
export type LlmAdapter = (
  request: ModelRequest,
  options: { signal: AbortSignal },
) => Promise<string>;

type Authorized = {
  /** Set only after the user agreed to send the listed data to their model provider. */
  authorized: boolean;
  /** The facts the user agreed to send. Every other fact stays on the host. */
  allowedFactIds: string[];
  facts: Fact[];
  signal?: AbortSignal;
  timeoutMs?: number;
};
export type PrepareInput = Authorized & {
  /** Employer text. Treated as untrusted data. */
  question: string;
  /** UTF-16 code units, the same count as an HTML maxlength. */
  maxChars: number;
};
export type ExtractInput = Authorized & {
  clarification: string;
  followUpQuestion?: string;
  /** Project the user was asked about, if the host knows it. */
  project?: string | null;
};

export type Failure = {
  status: "unavailable";
  reason:
    | "not_authorized"
    | "invalid_input"
    | "model_error"
    | "timeout"
    | "invalid_output"
    | "over_limit"
    | "ungrounded";
  detail: string;
};
export type AskReason = "no_relevant_fact" | "missing_contribution" | "conflict" | "uncertain";
export type PrepareResult =
  | {
      status: "draft";
      text: string;
      sentences: { text: string; factIds: string[] }[];
      supportingFactIds: string[];
      sentFactIds: string[];
      /** A draft is never approved or submitted by this module. */
      requiresReview: true;
    }
  | {
      status: "needs_input";
      reason: AskReason;
      followUp: string;
      relatedFactIds: string[];
      sentFactIds: string[];
    }
  | Failure;

export type Proposal = {
  fact: Fact & { confirmation: "proposed" };
  /** Verbatim words from the clarification (after contact redaction). */
  quote: string;
  relation: "new" | "duplicate" | "conflict" | "uncertain";
  relatedFactIds: string[];
};
export type ExtractResult =
  { status: "proposed"; proposals: Proposal[]; dropped: number; sentFactIds: string[] } | Failure;
