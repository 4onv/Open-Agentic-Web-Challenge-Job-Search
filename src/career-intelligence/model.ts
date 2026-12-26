// One guarded model call: authorization, timeout, size cap and schema validation.
import type { z } from "zod";
import { fail, redact } from "./guards";
import { factSchema, LIMITS, type Fact, type Failure, type LlmAdapter } from "./types";

export function chosenFacts(input: {
  authorized: boolean;
  allowedFactIds: string[];
  facts: Fact[];
}): { facts: Fact[] } | Failure {
  if (input.authorized !== true)
    return fail("not_authorized", "The user has not authorized a model call.");
  if (!Array.isArray(input.allowedFactIds) || !Array.isArray(input.facts))
    return fail("invalid_input", "Facts and allowed fact IDs must be lists.");
  const allowed = new Set(input.allowedFactIds);
  const chosen = input.facts.filter((f) => allowed.has(f?.id) && f.confirmation === "confirmed");
  const parsed = factSchema.array().max(LIMITS.facts).safeParse(chosen);
  if (!parsed.success)
    return fail("invalid_input", `Choose at most ${LIMITS.facts} valid confirmed facts.`);
  if (new Set(parsed.data.map((f) => f.id)).size !== parsed.data.length)
    return fail("invalid_input", "Fact IDs must be unique.");
  return { facts: parsed.data };
}

/** Short aliases replace host IDs. Sources are never included. */
export function catalog(facts: Fact[]) {
  const byAlias = new Map(facts.map((f, i) => ["F" + (i + 1), f]));
  const rows = [...byAlias].map(([alias, f]) => ({
    id: alias,
    text: redact(f.text),
    project: f.project && redact(f.project),
    contribution: f.contribution,
    ...(f.claim && {
      claim: { attribute: redact(f.claim.attribute), value: redact(f.claim.value) },
    }),
  }));
  return { byAlias, rows };
}

export async function callModel<T>(
  llm: LlmAdapter,
  system: string,
  data: unknown,
  schema: z.ZodType<T>,
  options: { signal?: AbortSignal; timeoutMs?: number },
): Promise<{ value: T } | Failure> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel = () => {};
  let raw: string;
  try {
    const stopped = new Promise<never>((_, reject) => {
      cancel = () => {
        controller.abort();
        reject(new DOMException("Stopped", "TimeoutError"));
      };
      timer = setTimeout(cancel, options.timeoutMs ?? 30000);
      options.signal?.addEventListener("abort", cancel, { once: true });
    });
    if (options.signal?.aborted) return fail("timeout", "The request was cancelled.");
    raw = await Promise.race([
      llm({ system, user: JSON.stringify(data) }, { signal: controller.signal }),
      stopped,
    ]);
  } catch {
    // Provider errors can echo keys or prompts, so they are not passed on.
    return controller.signal.aborted
      ? fail("timeout", "The model did not answer in time or the request was cancelled.")
      : fail("model_error", "The model is unavailable.");
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", cancel);
  }
  if (typeof raw !== "string" || raw.length > 20000)
    return fail("invalid_output", "The model reply was not usable text.");
  try {
    const body = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
    return { value: schema.parse(JSON.parse(body)) };
  } catch {
    return fail("invalid_output", "The model reply did not match the required JSON.");
  }
}
