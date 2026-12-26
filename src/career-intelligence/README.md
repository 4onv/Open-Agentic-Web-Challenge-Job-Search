# Career Intelligence Engine

Turns confirmed experience facts into a reviewable application answer, or asks for what is missing.
Folio uses the local checks in `local.ts` and the confirmation flow in `host.ts`. The workspace stores approved examples in the encrypted vault. It joins selected text in order and runs attribution, length and source checks locally. The optional transport below is not used in the website.

## Contract

```ts
prepareAnswer(input, llm); // draft | needs_input | unavailable
extractFacts(input, llm); // proposed | unavailable
```

`llm` is `(request: { system, user }, { signal }) => Promise<string>`. The host owns the model, key and transport.
`chatAdapter(model, send)` wraps any chat-completions transport.

| Result        | Meaning                                                                                                    | Host action                                                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `draft`       | Each sentence lists its `factIds`. `requiresReview` is always true.                                        | Show text beside its facts. The user edits and approves.                                                                                                      |
| `needs_input` | `no_relevant_fact`, `missing_contribution`, `conflict` or `uncertain`, with one `followUp`.                | Show it, then pass the reply to `extractFacts`.                                                                                                               |
| `proposed`    | Facts with a verbatim `quote` and `relation`.                                                              | Show both. Call `approve` only on a user click, then persist. For `conflict` or `uncertain`, show the disagreement first, then pass `{ userResolved: true }`. |
| `unavailable` | `not_authorized`, `invalid_input`, `model_error`, `timeout`, `invalid_output`, `over_limit`, `ungrounded`. | Say so and let the user write by hand.                                                                                                                        |

## Integration example

```ts
import { chatAdapter, prepareAnswer } from "./career-intelligence";

const llm = chatAdapter(userModel, async (packet, signal) => {
  const response = await fetch(userEndpoint + "/chat/completions", {
    method: "POST",
    signal,
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + userKey },
    body: JSON.stringify(packet),
  });
  if (!response.ok) throw Error("Model unavailable.");
  return response.json();
});

const result = await prepareAnswer(
  { authorized: userAgreed, allowedFactIds: userSelected, facts, question, maxChars: 600 },
  llm,
);
```

## Requirements for a separate host that enables remote calls

- **Change the privacy promise first.** The root README says personal pages never send document text to chat. A model call changes that for the selected facts. Get explicit, informed consent.
- **Let the user pick the facts.** Pass only atomic facts, never a whole résumé or the vault. At most 40 facts of 500 characters.
- **Persist facts itself.** Folio uses an optional vault collection so existing backups remain readable.
- **Treat old bank answers as unverified.** `fromBankAnswer` returns a `proposed` fact with `unknown` contribution. Long answers are cut to 500 characters, so the user must review them.
- **Retire replaced facts** when the user approves a `conflict` proposal.

## Data sent

`prepareAnswer`: the question, the limit and, for each allowed confirmed fact, its text, project, contribution and claim.
`extractFacts`: the clarification, follow-up, project name and the same fact rows.
Host IDs become `F1`, `F2`… and `source` is never sent. Emails, phone numbers, links and runs of 9 or more digits are replaced by pattern.
**This is not anonymization.** Names, addresses, employers, health or other personal prose in a question,
clarification or fact pass through unchanged. Let the user see and edit the text before it is sent.
The adapter receives the exact outgoing payload, so a host can preview it there.

## Limits of the checks

Code checks cover authorization, schema, citations, character count, new numbers and capitalized or technical names,
"I" over any team fact, team-only support worded as individual work, and structured `claim` contradictions.
A draft that fails these checks or the support check becomes a `needs_input` follow-up, not text. A second model call checks that cited facts support each sentence.

Contradictions and duplicates are only visible among the facts the user allowed.

They do not prove truth. An exaggeration in ordinary lower-case words ("led", "improved") depends on the model check.
The code guards are mostly English, with partial Chinese. They can also reject an honest rewording that introduces a capitalized word.
Relevance, paraphrase reuse and contradictions without a `claim` depend entirely on the model.
An injected question cannot widen which facts are sent, but it could steer which allowed facts appear in a draft.

## Run

```sh
npx playwright test src/career-intelligence --reporter=line
```

No browser or network is needed. `demo.spec.ts` prints three synthetic applications using **scripted replies**,
so it shows control flow only. `exactMatch` is the baseline: it finds nothing when a question is reworded.
(The workspace ranks examples by word overlap and uses only explicit selections.)

## Live check (not yet run against a real model)

`live.spec.ts` is skipped unless three variables are set. The host runs it with its own endpoint, key and budget:

```sh
CAREER_LLM_URL=<OpenAI-compatible base URL> CAREER_LLM_MODEL=<model id> CAREER_LLM_KEY=<key> \
  npx playwright test src/career-intelligence/tests/live.spec.ts --workers=1 --reporter=line
```

Read the key into the environment from your secret store rather than typing it into shell history.
It sends synthetic data only, about a dozen requests. Seven cases: reworded reuse, missing personal
contribution, missing evidence, unrelated and unselected facts, a contradiction with no `claim`,
an injected question, and extraction of team and hedged statements. Each prints its result.
One passing run shows behaviour on these examples only. Read the printed drafts and follow-ups,
and repeat for any model you intend to offer.
