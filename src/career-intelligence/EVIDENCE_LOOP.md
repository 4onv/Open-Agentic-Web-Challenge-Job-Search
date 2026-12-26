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
```

`Requirement` is `{ id, question, limit, personal? }`. Keep `id` stable across employer edits.

| Step            | Show the user                                                                |
| --------------- | ---------------------------------------------------------------------------- |
| `ask`           | `followUp`. Save the reply with the existing `confirmExample`.               |
| `confirm_match` | Suggested examples, labelled as shared words only. The user may pick others. |
| `draft`         | The linked facts joined as written.                                          |
| `review`        | `audit.segments`, `problem` and `approved`. Cite only `backed` segments.     |
| `blocked`       | The question cannot be used.                                                 |

`next` is the first gap, then a match to confirm, a draft, an unapproved review. Ties follow question order.

## Rules

- A link holds only while the question, limit, `personal` flag and every linked fact are unchanged.
- A segment is backed only if it is a whole cited fact, character for character, as its own sentence.
- Unverified wording needs `attestUnverified`. It is never cited.
- Attestation does not override `checkAnswer`: new numbers or names, team-only work and the limit still block.
- An approval binds to the exact text, revision and evidence.

## Notes for integration

- **Persistence:** links and approvals need new fields in the vault schema, which drops unknown keys.
- **Model privacy:** give an agent `agentStatus(...)` only. `Plan` holds questions, facts and drafts.
- **Consent:** pass the current consent on every call. Statuses and question count still reveal something.
- `ref` values (`R1`…) are positions in this call's requirement list, not stable IDs.

## Known limits

- A neighbouring sentence can change what a backed sentence means ("None of this happened."). Treat
  only `fullyBacked` answers as fully sourced.
- Suggestions share words, mostly in English. Chinese questions get none; the user picks by hand.
- Spotting personal-contribution questions and unsafe questions uses patterns. Both can miss or
  over-block. Set `personal: true` when the employer says so.
- A confirmed fact is the user's statement. Nothing here checks that it happened.
