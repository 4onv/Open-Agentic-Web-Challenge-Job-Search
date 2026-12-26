# Evidence-driven application loop

Local, rules-based evidence coverage and provenance. It calls no model or network, stores nothing
and submits nothing. It does not judge truth or meaning, and it is not cross-origin interoperability.
**Not wired into the workspace**: the shipped review screen behaves as before until a host uses it.

## API

```ts
nextStep(requirements, facts, links, answers?) // { status, steps, next, stale }
confirmMatch(requirement, factIds, facts, { userConfirmed }) // Link
approveAnswer(requirement, text, link, facts, { userApproved, attestUnverified? }) // Answer
audit(answer, facts, citedFactIds) // { segments, backedFactIds, unknownFactIds, fullyBacked }
agentStatus(plan, { granted }) // positions and status words, or consent_required
revisionOf(requirement)
syncRequirements(ledger, incoming) // { ledger, requirements }
prune(requirements, facts, links, answers) // { links, answers }
```

`Requirement` is `{ id, question, limit, personal?, version }`. Keep `id` stable across employer edits.
`version` is assigned locally by `syncRequirements`. Never take it from the employer.
A missing or invalid version blocks the question.

## Host update flow

Store the ledger, links and answers in **one record**, and write them together.

1. When questions arrive or change:
   `{ ledger, requirements } = syncRequirements(savedLedger, incoming)`.
2. After that, and after **any** fact is added, edited, retired or removed:
   `({ links, answers } = prune(requirements, facts, links, answers))`.
3. Save `ledger`, `links` and `answers` in that same write. Then call `nextStep`.
4. Keep one link and one answer per question: on confirm or approve, **replace** the old record.
5. If the ledger is lost or `syncRequirements` throws, delete all links and approvals, then start with `null`.
   Restore the ledger and records only together.

The pure functions cannot see history. A change the host never passes in (edited and reverted between two
calls) is treated as no change. Fact history is protected only by step 2; alternatively never reuse a fact ID.

| Step            | Show the user                                                                |
| --------------- | ---------------------------------------------------------------------------- |
| `ask`           | `followUp`. Save the reply with the existing `confirmExample`.               |
| `confirm_match` | Suggested examples, labelled as shared words only. The user may pick others. |
| `draft`         | The linked facts joined as written.                                          |
| `review`        | `audit.segments`, `problem` and `approved`. Cite only `backed` segments.     |
| `blocked`       | The question cannot be used.                                                 |

`next` is the first gap, then a match to confirm, a draft, an unapproved review. Ties follow question order.

## Rules

- A link holds only while the version, question, limit, `personal` flag and every linked fact are unchanged.
- Identical saved links or answers count once. Differing ones for a question give `ask` (`conflicting_records`),
  whatever their order. Fact order counts: `[a, b]` and `[b, a]` differ.
- A segment is backed only if it is a whole cited fact, character for character, as its own sentence.
- Unverified wording needs `attestUnverified`. It is never cited.
- Attestation does not override `checkAnswer`: new numbers or names, team-only work and the limit still block.
- An approval binds to the exact text, revision and evidence.

## Notes for integration

- **Persistence:** links and approvals need new fields in the vault schema, which drops unknown keys.
- **Model privacy:** give an agent `agentStatus(...)` only. `Plan` holds questions, facts and drafts.
- **Consent:** pass the current consent on every call. Statuses and question count still reveal something.
- `ref` values (`R1`…) are positions in this one snapshot. They are **not** handles: never store one or send
  it back to address a question in a later call.

## Known limits

- A neighbouring sentence can change what a backed sentence means ("None of this happened."). Treat
  only `fullyBacked` answers as fully sourced.
- Suggestions share words, mostly in English. Chinese questions get none; the user picks by hand.
- Spotting personal-contribution questions and unsafe questions uses patterns. Both can miss or
  over-block. Set `personal: true` when the employer says so.
- A confirmed fact is the user's statement. Nothing here checks that it happened.
