import { approve } from "./host";
import {
  asksOwnContribution,
  collective,
  firstPerson,
  hedged,
  normalize,
  redact,
  unsupported,
  unsafeFollowUp,
} from "./guards";
import { type Fact, LIMITS } from "./types";

export type Confirmed = Fact & { confirmation: "confirmed"; contribution: "personal" | "team" };
export type Example = Pick<Confirmed, "project" | "text" | "contribution" | "source">;
export type AnswerDraft = { question: string; text: string; factIds?: string[]; limit?: number };

export function problem(example: Example, saved: Confirmed[]) {
  const { project, text, contribution } = example;
  if (!project?.trim() || !text.trim())
    return "Give the example a project and describe what happened.";
  if (text.trim().length > LIMITS.factText)
    return "Choose a shorter excerpt. Up to 500 characters fit in one example.";
  if (redact(text) !== text || redact(project) !== project)
    return "Remove contact details and links from the example.";
  if (contribution === "team" && (!collective(text) || firstPerson(text)))
    return "Use “we” or “our team” for a shared result. Save your own work separately.";
  if (contribution === "personal" && collective(text) && !firstPerson(text))
    return "This describes a group. Choose Team or describe your own part using “I”.";
  // Compare equivalent numeric statements without guessing which version is true.
  const shape = (s: string) => normalize(s.replace(/\d[\d,.]*/g, " VALUE "));
  for (const other of saved) {
    if (normalize(other.project || "") !== normalize(project)) continue;
    if (normalize(text) === normalize(other.text))
      return "This example is already saved for this project.";
    if (/\d/.test(text) && shape(text) === shape(other.text))
      return "Check this result against the saved version before adding it. “" + other.text + "”";
  }
  return "";
}

// Call on explicit confirmation only. Never import the rest of a document or bank entry.
export function confirmExample(example: Example, saved: Confirmed[], resolved = false): Confirmed {
  const error = problem(example, saved);
  if (error) throw Error(error);
  const text = example.text.trim();
  const fact = approve(
    {
      fact: {
        ...example,
        id: crypto.randomUUID(),
        project: example.project!.trim(),
        text,
        confirmation: "proposed",
      },
      quote: text,
      relatedFactIds: [],
      relation: hedged(text) ? "uncertain" : "new",
    },
    { userResolved: resolved },
  );
  return { ...fact, confirmation: "confirmed", contribution: example.contribution };
}

export function prompts(requirements: string) {
  const header = requirements.startsWith("Application questions\n");
  const lines = (header ? requirements.split("\n\n")[0] : requirements).split(/\r?\n/);
  return [
    ...new Set(
      lines
        .map((s) => s.replace(/^(Required|Optional) · /, "").trim())
        .filter(
          (q) =>
            q.length >= 8 &&
            q.length <= LIMITS.question &&
            !unsafeFollowUp(q) &&
            (q.endsWith("?") ||
              /^(describe|explain|share|tell us|please describe|what |how |why |give an example)/i.test(
                q,
              )),
        ),
    ),
  ].slice(0, 15);
}

const filler = new Set(
  "your their which with about what where from this that when have tell please describe team experience project were they personally part contribution".split(
    " ",
  ),
);
export function ranked(facts: Confirmed[], question: string) {
  const terms = new Set(
    normalize(question)
      .split(" ")
      .filter((t) => t.length > 2 && !filler.has(t)),
  );
  const personal = asksOwnContribution(question);
  const score = (fact: Confirmed) => {
    const words = new Set(normalize(fact.project + " " + fact.text).split(" "));
    return (
      [...terms].filter((t) => words.has(t)).length * 2 +
      Number(personal && fact.contribution === "personal")
    );
  };
  return facts.map((fact) => ({ fact, score: score(fact) })).sort((a, b) => b.score - a.score);
}

export function assemble(facts: Confirmed[]) {
  return facts.map((f) => (/[.!?。？！]$/u.test(f.text) ? f.text : f.text + ".")).join(" ");
}

export function checkAnswer(answer: AnswerDraft, facts: Confirmed[]) {
  const { text, question, limit, factIds } = answer;
  if (limit && text.length > limit)
    return "Shorten your answer by " + (text.length - limit) + " characters to fit the limit.";
  if (!factIds?.length) return "";
  const chosen = factIds.flatMap((id) => facts.filter((f) => f.id === id));
  if (chosen.length !== factIds.length)
    return "A supporting example was removed. Rebuild the answer or keep it as a manual draft.";
  const teamOnly = chosen.every((f) => f.contribution === "team");
  if (teamOnly && (asksOwnContribution(question) || firstPerson(text) || !collective(text)))
    return "What did you personally do? Add your own contribution alongside the team result.";
  if (chosen.some((f) => f.contribution === "team" && firstPerson(f.text)))
    return "Check who did the work before using this team example.";
  if (text !== assemble(chosen)) {
    const extra = unsupported(
      text,
      chosen.flatMap((f) => [f.text, f.project || ""]),
    );
    if (extra.length)
      return (
        "Check details missing from your examples: " +
        [...new Set(extra)].slice(0, 5).join(", ") +
        "."
      );
    if (chosen.some((f) => f.contribution === "team") && !collective(text))
      return "Keep shared results attributed to your team or remove that example.";
  }
  return "";
}
