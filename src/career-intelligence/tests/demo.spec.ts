// Three synthetic applications. Scripted replies show the control flow, not model quality.
import { test, expect } from "@playwright/test";
import { approve, exactMatch, extractFacts, prepareAnswer, type Fact } from "../index";
import { clarification, draft, fact, scripted, supported, team } from "./fixtures";

test("demo: ask, approve, reuse in new words, ask again", async () => {
  const facts: Fact[] = [team];
  const allowed = () => ({ authorized: true, facts, allowedFactIds: facts.map((f) => f.id) });
  const bank: { question: string; text: string }[] = [];

  const q1 = "What did you personally contribute to a team project?";
  const first = await prepareAnswer(
    { ...allowed(), question: q1, maxChars: 300 },
    scripted({
      decision: "ask",
      reason: "missing_contribution",
      followUp: "What did you build yourself on Campus Paths?",
      factIds: ["F1"],
    }).llm,
  );
  expect(first).toMatchObject({ status: "needs_input", reason: "missing_contribution" });

  const extracted = await extractFacts(
    { ...allowed(), clarification, project: "Campus Paths" },
    scripted({
      proposals: [
        {
          text: clarification,
          quote: clarification,
          project: "Campus Paths",
          contribution: "personal",
          claim: null,
          relation: "new",
          relatedFactIds: [],
        },
      ],
    }).llm,
  );
  if (extracted.status !== "proposed") throw Error(extracted.detail);
  expect(facts).toHaveLength(1); // nothing is saved without approval
  facts.push(approve(extracted.proposals[0])); // stands in for the user's click
  bank.push({ question: q1, text: clarification });

  const q2 = "Tell us about a feature you owned from build to test.";
  const second = await prepareAnswer(
    { ...allowed(), question: q2, maxChars: 120 },
    scripted(draft([[clarification, ["F2"]]], true), supported()).llm,
  );
  expect(second).toMatchObject({ status: "draft", supportingFactIds: [facts[1].id] });
  expect(exactMatch(bank, q2)).toBeNull();

  const q3 = "How many users did your feature reach?";
  const third = await prepareAnswer(
    { ...allowed(), question: q3, maxChars: 120 },
    scripted(draft([["My filter reached 200 users.", ["F2"]]])).llm,
  );
  expect(third).toMatchObject({ status: "needs_input", reason: "uncertain" });
  expect(JSON.stringify(third)).not.toContain("200");
  const honest = await prepareAnswer(
    { ...allowed(), question: q3, maxChars: 120 },
    scripted({
      decision: "ask",
      reason: "no_relevant_fact",
      followUp: "Do you know how many people used the filter?",
      factIds: [],
    }).llm,
  );
  expect(honest).toMatchObject({ status: "needs_input", reason: "no_relevant_fact" });
  expect(exactMatch(bank, q3)).toBeNull();

  // Contradictory evidence: the model drafts anyway, the claim check asks instead.
  const tested = (id: string, value: string) =>
    fact(id, `${value} people tested the filter.`, {
      claim: { attribute: "testers", value },
    });
  const clash = [tested("t1", "12"), tested("t2", "30")];
  const q4 = "How many people tested it?";
  const conflicting = await prepareAnswer(
    { authorized: true, facts: clash, allowedFactIds: ["t1", "t2"], question: q4, maxChars: 120 },
    scripted(draft([["12 people tested the filter.", ["F1"]]])).llm,
  );
  expect(conflicting).toMatchObject({
    status: "needs_input",
    reason: "conflict",
    relatedFactIds: ["t1", "t2"],
  });

  for (const [name, engine, q] of [
    ["1", first, q1],
    ["2", second, q2],
    ["3 invented", third, q3],
    ["3 honest", honest, q3],
    ["3 conflict", conflicting, q4],
  ] as const)
    console.log(
      `\nApplication ${name}: ${q}\n  ${engine.status === "needs_input" ? "asks (" + engine.reason + "): " + engine.followUp : engine.status === "draft" ? "draft: " + engine.text : engine.reason}`,
    );
});
