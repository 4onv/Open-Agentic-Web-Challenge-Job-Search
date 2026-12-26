// Pure helpers for the host. Nothing here stores, sends or submits.
import { normalize } from "./guards";
import type { Fact, LlmAdapter, Proposal } from "./types";

type ChatPacket = { model: string; messages: { role: "system" | "user"; content: string }[] };

/** Wraps any chat-completions transport, such as the Otari call in src/runtime.ts. */
export function chatAdapter(
  model: string,
  send: (packet: ChatPacket, signal: AbortSignal) => Promise<unknown>,
): LlmAdapter {
  return async ({ system, user }, { signal }) => {
    const response = (await send(
      {
        model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      },
      signal,
    )) as { choices?: { message?: { content?: unknown } }[] };
    const content = response?.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw Error("No text reply.");
    return content;
  };
}

/**
 * Call only from an explicit user approval. The host persists the result.
 * A conflicting or uncertain proposal also needs `userResolved`, set after the user
 * has seen the disagreement or doubt. The host then retires any replaced facts.
 */
export function approve(proposal: Proposal, options: { userResolved?: boolean } = {}): Fact {
  const open = proposal.relation === "conflict" || proposal.relation === "uncertain";
  if (open && options.userResolved !== true)
    throw Error("The user must resolve this conflict or doubt first.");
  return { ...proposal.fact, confirmation: "confirmed" };
}

/** An existing answer-bank entry is unverified until the user reviews it. */
export function fromBankAnswer(answer: { id: string; question: string; text: string }): Fact {
  return {
    id: "bank-" + answer.id,
    text: answer.text.trim().slice(0, 500),
    source: { kind: "answer_bank", label: answer.question.slice(0, 200) },
    project: null,
    contribution: "unknown",
    confirmation: "proposed",
  };
}

/** Comparison baseline: reuse only when the question text matches. */
export function exactMatch(bank: { question: string; text: string }[], question: string) {
  return bank.find((a) => normalize(a.question) === normalize(question))?.text ?? null;
}
