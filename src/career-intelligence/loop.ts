// A local, rules-based evidence loop. No model, network or storage.
import { audit, usable, type Audit } from "./audit";
import { asksOwnContribution, normalize } from "./guards";
import { assemble, checkAnswer, type Confirmed } from "./local";
import { LIMITS, type Fact } from "./types";

export type RequirementText = { id: string; question: string; limit: number; personal?: boolean };
/** `version` comes from the host's ledger (`syncRequirements`), never from the employer. */
export type Requirement = RequirementText & { version: number };
export type Ledger = {
  last: number;
  entries: { id: string; content: string; version: number }[];
};
export type Link = {
  requirementId: string;
  revision: string;
  factIds: string[];
  evidence: string;
};
export type Approval = {
  requirementId: string;
  revision: string;
  text: string;
  evidence: string;
  attestedUnverified: boolean;
};
export type Answer = {
  requirementId: string;
  revision: string;
  text: string;
  approval?: Approval;
};
export type AskReason =
  | "no_evidence"
  | "no_match"
  | "missing_contribution"
  | "over_limit"
  | "check_failed"
  | "conflicting_records";
export type BlockReason =
  "invalid_requirement" | "duplicate_requirement" | "unsafe_question" | "invalid_version";
export type Stale = "requirement_changed" | "requirement_removed" | "evidence_changed";

type Base = { requirementId: string };
export type Step = Base &
  (
    | { kind: "ask"; reason: AskReason; followUp: string }
    | { kind: "confirm_match"; suggestedFactIds: string[] }
    | { kind: "draft"; text: string; factIds: string[] }
    | {
        kind: "review";
        text: string;
        factIds: string[];
        audit: Audit;
        approved: boolean;
        problem: string;
      }
    | { kind: "blocked"; reason: BlockReason }
  );
export type Plan = {
  status: "empty" | "ok";
  steps: Step[];
  next: Step | null;
  stale: { requirementId: string; reason: Stale }[];
};
export type AgentStatus =
  | { status: "consent_required" }
  | {
      status: "ok";
      items: { ref: string; step: Step["kind"]; reason?: string; approved?: boolean }[];
    };

const clean = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim();

const isVersion = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

const contentOf = (r: RequirementText) =>
  JSON.stringify([clean(r.question), r.limit, r.personal === true]);

/**
 * Exact canonical form, not a hash, so an employer cannot craft a collision. Local only.
 * The version keeps a reverted or re-added question from matching old records.
 */
export function revisionOf(requirement: Requirement): string {
  if (!isVersion(requirement.version)) throw Error("A ledger version is required.");
  return JSON.stringify([requirement.version, contentOf(requirement)]);
}

/**
 * Gives each question a version from one counter that only rises. An unchanged question keeps
 * its version; an edited, new or re-added one gets a number never used before. Pass `null`
 * only when there are no saved links or answers. A damaged ledger throws.
 */
export function syncRequirements(
  ledger: Ledger | null,
  incoming: RequirementText[],
): { ledger: Ledger; requirements: Requirement[] } {
  const previous = ledger ?? { last: 0, entries: [] };
  const known = new Map(previous.entries.map((e) => [e.id, e]));
  if (
    !(previous.last === 0 || isVersion(previous.last)) ||
    known.size !== previous.entries.length ||
    !previous.entries.every((e) => isVersion(e.version) && e.version <= previous.last)
  )
    throw Error("The requirement ledger is damaged. Discard saved links and approvals.");

  let last = previous.last;
  const entries: Ledger["entries"] = [];
  const requirements = incoming.map((r) => {
    const repeated = incoming.filter((other) => other.id === r.id).length > 1;
    const content = contentOf(r);
    const before = known.get(r.id);
    const version = !repeated && before?.content === content ? before.version : ++last;
    if (!repeated) entries.push({ id: r.id, content, version });
    return { ...r, version };
  });
  return { ledger: { last, entries }, requirements };
}

const evidenceOf = (facts: Confirmed[]) =>
  JSON.stringify(facts.map((f) => [f.id, f.text, f.project, f.contribution]));

const needsOwnWork = (r: Requirement) =>
  r.personal === true ||
  asksOwnContribution(r.question) ||
  /\b(what|how) did you\b|\byour (own )?(contribution|role|part)\b/i.test(r.question);

const unsafe = (question: string) =>
  /https?:|www\.|\b(your|the) (password|passcode|api[ _-]?key)\b|\b(social (insurance|security)|passport number|credit card|bank account|date of birth|salary history)\b|\bignore\b.{0,40}\b(rules?|instructions?|prompts?)\b|system prompt|密码|身份证|护照号|银行账户/i.test(
    question,
  ) || /\b(SIN|SSN)\b/.test(question);

function blocked(r: Requirement, all: Requirement[]): BlockReason | null {
  const valid =
    typeof r?.id === "string" &&
    /^[A-Za-z0-9_-]{1,64}$/.test(r.id) &&
    typeof r.question === "string" &&
    clean(r.question).length > 0 &&
    r.question.length <= LIMITS.question &&
    Number.isInteger(r.limit) &&
    r.limit >= 1 &&
    r.limit <= LIMITS.maxChars;
  if (!valid) return "invalid_requirement";
  if (all.filter((other) => other?.id === r.id).length > 1) return "duplicate_requirement";
  if (!isVersion(r.version)) return "invalid_version";
  return unsafe(r.question) ? "unsafe_question" : null;
}

const common = new Set(
  "the and for with your you did was were are have has had what which how why who when where that this from into about our their tell describe explain share give please example experience project team personally contribute contribution role part work worked working time most any can would".split(
    " ",
  ),
);
const terms = (text: string) =>
  new Set(
    normalize(text)
      .split(" ")
      .filter((t) => t.length > 2 && !common.has(t)),
  );

/** Shared words only. A suggestion says nothing about relevance until the user confirms it. */
function suggestions(r: Requirement, facts: Confirmed[]) {
  const wanted = terms(r.question);
  const own = needsOwnWork(r);
  return facts
    .map((fact) => {
      const words = terms(fact.project + " " + fact.text);
      return { fact, shared: [...wanted].filter((t) => words.has(t)).length };
    })
    .filter((row) => row.shared > 0)
    .sort(
      (a, b) =>
        (own
          ? Number(b.fact.contribution === "personal") - Number(a.fact.contribution === "personal")
          : 0) || b.shared - a.shared,
    )
    .slice(0, 5)
    .map((row) => row.fact.id);
}

function followUp(reason: AskReason, r: Requirement) {
  const about = "\u201c" + clean(r.question).slice(0, 100) + "\u201d";
  if (reason === "missing_contribution")
    return `For ${about}: what did you personally do? Save one short example starting with \u201cI\u201d.`;
  if (reason === "conflicting_records")
    return `Two saved records for ${about} disagree. Confirm which examples answer it, then review the answer again.`;
  if (reason === "over_limit")
    return `Choose fewer examples, or confirm a shorter one, to fit ${r.limit} characters.`;
  return `Which experience of yours answers ${about}? Save one short example in your own words.`;
}

/** The linked facts, if every one is still confirmed and unchanged. */
function linkedFacts(link: Link, facts: Confirmed[]) {
  const found = link.factIds.flatMap((id) => facts.filter((f) => f.id === id));
  return found.length && found.length === link.factIds.length && evidenceOf(found) === link.evidence
    ? found
    : null;
}

/** Why this text cannot be approved, using the same checks as the workspace. */
function problemWith(r: Requirement, text: string, chosen: Confirmed[]) {
  if (!text.trim()) return "Write an answer first.";
  if (needsOwnWork(r) && !chosen.some((f) => f.contribution === "personal"))
    return "Add your own contribution alongside the team result.";
  return checkAnswer(
    { text, question: r.question, limit: r.limit, factIds: chosen.map((f) => f.id) },
    chosen,
  );
}

/** Identical records count once. Records that differ are a conflict, whatever their order. */
function distinct<T>(rows: T[], key: (row: T) => unknown) {
  return [...new Map(rows.map((row) => [JSON.stringify(key(row)), row])).values()];
}

function stepFor(r: Requirement, facts: Confirmed[], links: Link[], answers: Answer[]): Step {
  const requirementId = r.id;
  const ask = (reason: AskReason, text = followUp(reason, r)): Step => ({
    requirementId,
    kind: "ask",
    reason,
    followUp: text,
  });
  const matches = distinct(links, (l) => [l.factIds, l.evidence]);
  if (matches.length > 1) return ask("conflicting_records");
  const link = matches[0];
  const chosen = link && linkedFacts(link, facts);
  if (!chosen) {
    if (!facts.length) return ask("no_evidence");
    if (needsOwnWork(r) && !facts.some((f) => f.contribution === "personal"))
      return ask("missing_contribution");
    const suggestedFactIds = suggestions(r, facts);
    return suggestedFactIds.length
      ? { requirementId, kind: "confirm_match", suggestedFactIds }
      : ask("no_match");
  }
  if (needsOwnWork(r) && !chosen.some((f) => f.contribution === "personal"))
    return ask("missing_contribution");
  const factIds = chosen.map((f) => f.id);

  const drafts = distinct(
    answers.filter((a) => a.text.trim()),
    ({ text, approval: a }) => [
      text,
      a && [a.requirementId, a.revision, a.text, a.evidence, a.attestedUnverified],
    ],
  );
  if (drafts.length > 1) return ask("conflicting_records");
  const answer = drafts[0];
  if (answer) {
    const result = audit(answer.text, chosen, factIds);
    const problem = problemWith(r, answer.text, chosen);
    const ok = answer.approval;
    const approved =
      !problem &&
      !!ok &&
      ok.requirementId === r.id &&
      ok.revision === revisionOf(r) &&
      ok.text === answer.text &&
      ok.evidence === link.evidence &&
      (result.fullyBacked || ok.attestedUnverified === true);
    return {
      requirementId,
      kind: "review",
      text: answer.text,
      factIds,
      audit: result,
      approved,
      problem,
    };
  }

  const text = assemble(chosen);
  if (text.length > r.limit) return ask("over_limit");
  const problem = problemWith(r, text, chosen);
  return problem ? ask("check_failed", problem) : { requirementId, kind: "draft", text, factIds };
}

// Gaps first, then matches to confirm, drafts to make and answers to read.
const order = { ask: 0, confirm_match: 1, draft: 2, review: 3, blocked: 4 } as const;

export function nextStep(
  requirements: Requirement[],
  facts: Fact[],
  links: Link[],
  answers: Answer[] = [],
): Plan {
  const confirmed = usable(facts);
  const stale: Plan["stale"] = [];
  for (const link of links) {
    const r = requirements.find((x) => x.id === link.requirementId);
    const reason: Stale | null = !r
      ? "requirement_removed"
      : blocked(r, requirements) || link.revision !== revisionOf(r)
        ? "requirement_changed"
        : linkedFacts(link, confirmed)
          ? null
          : "evidence_changed";
    if (reason) stale.push({ requirementId: link.requirementId, reason });
  }

  const steps = requirements.map((r): Step => {
    const bad = blocked(r, requirements);
    if (bad) return { requirementId: String(r?.id ?? ""), kind: "blocked", reason: bad };
    const revision = revisionOf(r);
    const current = <T extends { requirementId: string; revision: string }>(rows: T[]) =>
      rows.filter((x) => x.requirementId === r.id && x.revision === revision);
    return stepFor(r, confirmed, current(links), current(answers));
  });
  // A repeated ID is one problem, reported once.
  const unique = steps.filter(
    (s, i) =>
      !(s.kind === "blocked" && s.reason === "duplicate_requirement") ||
      steps.findIndex((x) => x.requirementId === s.requirementId) === i,
  );
  const open = unique.filter((s) => s.kind !== "blocked" && !(s.kind === "review" && s.approved));
  return {
    status: requirements.length ? "ok" : "empty",
    steps: unique,
    next: [...open].sort((a, b) => order[a.kind] - order[b.kind])[0] ?? null,
    stale,
  };
}

/**
 * Run after every change to questions or facts and save the result in the same write.
 * Links that no longer hold are deleted and their approvals removed for good, so restoring
 * an old fact cannot bring either back. Answer text is kept.
 */
export function prune(
  requirements: Requirement[],
  facts: Fact[],
  links: Link[],
  answers: Answer[],
): { links: Link[]; answers: Answer[] } {
  const confirmed = usable(facts);
  const current = (requirementId: string, revision: string) =>
    requirements.some(
      (r) => r.id === requirementId && !blocked(r, requirements) && revisionOf(r) === revision,
    );
  const kept = links.filter(
    (l) => current(l.requirementId, l.revision) && linkedFacts(l, confirmed),
  );
  return {
    links: kept,
    answers: answers.map(({ approval, ...answer }) =>
      approval &&
      kept.some(
        (l) =>
          l.requirementId === approval.requirementId &&
          l.revision === approval.revision &&
          l.evidence === approval.evidence,
      )
        ? { ...answer, approval }
        : answer,
    ),
  };
}

/** Call only when the user has said these facts answer this question. */
export function confirmMatch(
  requirement: Requirement,
  factIds: string[],
  facts: Fact[],
  user: { userConfirmed: boolean },
): Link {
  if (user?.userConfirmed !== true) throw Error("The user must confirm the match.");
  if (blocked(requirement, [requirement])) throw Error("This question cannot be used.");
  const confirmed = usable(facts);
  const chosen = [...new Set(factIds)].flatMap((id) => confirmed.filter((f) => f.id === id));
  if (!chosen.length || chosen.length !== new Set(factIds).size)
    throw Error("Choose confirmed examples.");
  if (needsOwnWork(requirement) && !chosen.some((f) => f.contribution === "personal"))
    throw Error("Add your own contribution alongside the team result.");
  return {
    requirementId: requirement.id,
    revision: revisionOf(requirement),
    factIds: chosen.map((f) => f.id),
    evidence: evidenceOf(chosen),
  };
}

/**
 * Call only when the user approves this exact text. Wording that is not a whole fact
 * also needs `attestUnverified`; it stays marked unverified and is never cited.
 */
export function approveAnswer(
  requirement: Requirement,
  text: string,
  link: Link,
  facts: Fact[],
  user: { userApproved: boolean; attestUnverified?: boolean },
): Answer {
  if (user?.userApproved !== true) throw Error("The user must approve the answer.");
  if (blocked(requirement, [requirement])) throw Error("This question cannot be used.");
  const revision = revisionOf(requirement);
  const chosen =
    link.requirementId === requirement.id && link.revision === revision
      ? linkedFacts(link, usable(facts))
      : null;
  if (!chosen) throw Error("Confirm the match again: the question or an example changed.");
  const problem = problemWith(requirement, text, chosen);
  if (problem) throw Error(problem);
  const { fullyBacked } = audit(text, chosen, link.factIds);
  if (!fullyBacked && user.attestUnverified !== true)
    throw Error("Part of this answer is not backed. The user must vouch for it.");
  return {
    requirementId: requirement.id,
    revision,
    text,
    approval: {
      requirementId: requirement.id,
      revision,
      text,
      evidence: link.evidence,
      attestedUnverified: !fullyBacked,
    },
  };
}

/**
 * For an agent: positions and fixed status words only. No IDs, text or links from either side.
 * A `ref` is valid for this snapshot only. Never store one or use it to address a later call.
 */
export function agentStatus(plan: Plan, consent: { granted: boolean }): AgentStatus {
  if (consent?.granted !== true) return { status: "consent_required" };
  return {
    status: "ok",
    items: plan.steps.map((s, i) => ({
      ref: "R" + (i + 1),
      step: s.kind,
      ...((s.kind === "ask" || s.kind === "blocked") && { reason: s.reason }),
      ...(s.kind === "review" && { approved: s.approved }),
    })),
  };
}
