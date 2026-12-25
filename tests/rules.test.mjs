import { test } from "node:test";
import assert from "node:assert/strict";
import { formFor, jobs, validate } from "../catalog.mjs";
import { documents } from "../network.mjs";
test("Both sites publish a matching entry point and action", () => {
  for (const employer of [true, false]) {
    const { manifest, network, name } = documents(
      employer,
      "http://127.0.0.1:4174",
    );
    assert.equal(manifest.networks[0].front_man, name);
    assert.ok(
      network.tools[0].tools.includes(
        "website_" + manifest.actions.agentTools[0],
      ),
    );
  }
});
test("Do not accept extra fields, outdated forms, blank or long answers", () => {
  const simple = formFor(jobs[1], false);
  const base = {
    name: "Rin Park",
    email: "r@example.org",
    project: "Maps",
    contribution: "I tested the search field.",
  };
  const check = (answers) =>
    validate(simple, { version: simple.version, answers });
  assert.equal(check(base), null);
  for (const invalid of [
    { notes: "private" },
    { contribution: "  " },
    { contribution: "x".repeat(121) },
    { name: null },
    { email: "r@" },
  ])
    assert.ok(check({ ...base, ...invalid }));
  assert.ok(
    validate(formFor(jobs[1], true), {
      version: simple.version,
      answers: base,
    }),
  );
});
