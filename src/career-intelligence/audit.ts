// Provenance, not truth: which parts of an answer are a cited fact, word for word.
import { assemble, type Confirmed } from "./local";
import { factSchema, type Fact } from "./types";

export type Segment =
  | { text: string; status: "backed"; factId: string }
  | { text: string; status: "unverified"; factId: null };
export type Audit = {
  segments: Segment[];
  backedFactIds: string[];
  unknownFactIds: string[];
  fullyBacked: boolean;
};

/** Confirmed, valid, unambiguous facts. A repeated ID disqualifies every copy. */
export function usable(facts: Fact[]): Confirmed[] {
  const count = new Map<string, number>();
  for (const f of facts) count.set(f?.id, (count.get(f?.id) ?? 0) + 1);
  return facts.filter(
    (f): f is Confirmed =>
      factSchema.safeParse(f).success &&
      f.confirmation === "confirmed" &&
      f.contribution !== "unknown" &&
      count.get(f.id) === 1,
  );
}

const ENDS_SENTENCE = /[.!?。？！]$/u;

/**
 * A segment is backed only when it is a whole cited fact, exactly, standing as its own
 * sentence. Nothing is normalized. Neighbouring sentences are reported separately and
 * can still change what a backed sentence means, so check `fullyBacked`.
 */
export function audit(answer: string, facts: Fact[], citedFactIds: string[]): Audit {
  const known = new Map(usable(facts).map((f) => [f.id, f]));
  const cited = [...new Set(citedFactIds)];
  const candidates = cited
    .flatMap((id) => {
      const fact = known.get(id);
      if (!fact) return [];
      // As assemble() renders it, or as written when nothing follows.
      return [...new Set([assemble([fact]), fact.text])].map((text) => ({ id, text: text.trim() }));
    })
    .sort((a, b) => b.text.length - a.text.length);

  const segments: Segment[] = [];
  const end = answer.trimEnd().length;
  let gap = 0;
  const flush = (to: number) => {
    const text = answer.slice(gap, to).trim();
    if (text) segments.push({ text, status: "unverified", factId: null });
  };
  for (let i = 0; i < end;) {
    const before = answer.slice(0, i).trimEnd();
    const match =
      (!before || ENDS_SENTENCE.test(before)) &&
      candidates.find(({ text }) => {
        const after = i + text.length;
        if (!answer.startsWith(text, i)) return false;
        if (after === end) return true;
        return ENDS_SENTENCE.test(text) && (/[。？！]$/u.test(text) || /\s/.test(answer[after]));
      });
    if (!match) {
      i++;
      continue;
    }
    flush(i);
    segments.push({ text: match.text, status: "backed", factId: match.id });
    i += match.text.length;
    gap = i;
  }
  flush(answer.length);

  return {
    segments,
    backedFactIds: [...new Set(segments.flatMap((s) => (s.factId ? [s.factId] : [])))],
    unknownFactIds: cited.filter((id) => !known.has(id)),
    fullyBacked: segments.length > 0 && segments.every((s) => s.status === "backed"),
  };
}
