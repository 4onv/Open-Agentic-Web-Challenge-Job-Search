// Synthetic people and projects only. The scripted model is a test double, not intelligence.
import type { Fact, LlmAdapter, ModelRequest } from "../index";

export const fact = (id: string, text: string, extra: Partial<Fact> = {}): Fact => ({
  id,
  text,
  source: { kind: "manual", label: "Maya_private_resume.pdf" },
  project: "Campus Paths",
  contribution: "personal",
  confirmation: "confirmed",
  ...extra,
});

/** Replies in order and records every request, so tests can inspect what was disclosed. */
export function scripted(...replies: unknown[]) {
  const seen: ModelRequest[] = [];
  const llm: LlmAdapter = async (request) => {
    seen.push(request);
    if (!replies.length) throw Error("Unexpected model call.");
    const next = replies.shift();
    return typeof next === "string" ? next : JSON.stringify(next);
  };
  return { llm, seen };
}

export const draft = (sentences: [string, string[]][], own = false) => ({
  decision: "draft",
  asksPersonalContribution: own,
  sentences: sentences.map(([text, factIds]) => ({ text, factIds })),
});
export const supported = (n = 1) => ({
  results: Array.from({ length: n }, (_, index) => ({ index, supported: true })),
});

export const team = fact("team", "Our team built a map of accessible routes around campus.", {
  contribution: "team",
});
export const clarification = "I built the accessible entrance filter and tested it on mobile.";
