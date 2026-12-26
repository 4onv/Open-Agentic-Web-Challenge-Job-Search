import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  Layers3,
  Plus,
  Trash2,
  Users,
  UserRound,
  X,
  BookOpen,
  FileText,
  PenLine,
} from "lucide-react";
import {
  assemble,
  checkAnswer,
  confirmExample,
  problem,
  prompts,
  ranked,
  type Confirmed,
} from "../src/career-intelligence/local";
import { hedged, normalize, redact } from "../src/career-intelligence/guards";
import { LIMITS } from "../src/career-intelligence/types";
import type { Answer, Job, State } from "./workspace";

export type ExperienceStore = { state: State; save: (facts: Confirmed[]) => Promise<boolean> };
type Close = { close: () => void };

function Sheet({ title, close, children }: Close & { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const sheet = ref.current!;
    sheet.showModal();
    return () => sheet.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="experienceSheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="sheetTop">
        <h2>{title}</h2>
        <button type="button" className="circle" aria-label="Close panel" onClick={close}>
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function Byline({ fact }: { fact: Confirmed }) {
  return (
    <span className="byline">
      <b>{fact.project}</b>
      <span>
        {fact.contribution === "team" ? (
          <>
            <Users size={14} />
            Team
          </>
        ) : (
          <>
            <UserRound size={14} />
            My work
          </>
        )}
      </span>
    </span>
  );
}

function NewExample({
  state,
  save,
  close,
  added,
  project = "",
  resume = state.profile.resume,
}: ExperienceStore &
  Close & {
    added: (f: Confirmed) => void;
    project?: string;
    resume?: string;
  }) {
  const saved = state.facts ?? [];
  const [verified, verify] = useState("");
  const [source, choose] = useState<"manual" | "resume_selection" | "answer_bank">("manual");
  const [name, rename] = useState(project),
    [text, write] = useState(""),
    [label, tag] = useState("");
  const [kind, mark] = useState<Confirmed["contribution"]>("personal");
  const [busy, wait] = useState(false),
    [failure, report] = useState("");
  const lines = resume
    .split(/\n+/)
    .map((l) => l.trim().replace(/^[•*-]\s*/, ""))
    .filter((l) => l.length >= 10 && redact(l) === l);
  const row = {
    text,
    project: name,
    contribution: kind,
    source: { kind: source },
  };
  const issue = problem(row, saved);
  const isSource = source !== "manual";
  const incomplete = (isSource && !label) || (hedged(text) && verified !== text);
  const options =
    source === "answer_bank"
      ? state.bank.map((a) => ({ label: a.question, text: a.text }))
      : lines.map((t) => ({ label: t, text: t }));
  return (
    <form
      className="experienceBody"
      onSubmit={async (e) => {
        e.preventDefault();
        if (issue || busy || incomplete) return;
        wait(true);
        try {
          const fact = confirmExample(row, saved, verified === text);
          if (await save([fact, ...saved])) added(fact);
          else report("Couldn’t save this example. Check the workspace warning before trying again.");
        } catch (e) {
          report((e as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        <div className="sourceTabs">
          {(
            [
              ["manual", "Write", PenLine],
              ["resume_selection", "Résumé", FileText],
              ["answer_bank", "Answer bank", BookOpen],
            ] as const
          ).map(([id, title, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={source === id}
              onClick={() => {
                if (source === id) return;
                if (text.trim() && !window.confirm("Replace the current example text?")) return;
                choose(id);
                write("");
                tag("");
                report("");
              }}
            >
              <Icon size={16} />
              {title}
            </button>
          ))}
        </div>
        {isSource &&
          (options.length ? (
            <label>
              Start from {source === "answer_bank" ? "a saved answer" : "a résumé line"}
              <select
                defaultValue=""
                key={source}
                onChange={(e) => {
                  const pick = options[Number(e.target.value)];
                  tag(pick.label);
                  write(pick.text);
                }}
              >
                <option disabled value="">
                  Select an excerpt
                </option>
                {options.map((line, i) => (
                  <option value={i} key={i}>
                    {line.label.slice(0, 115)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="advice">
              No {source === "answer_bank" ? "saved answers" : "résumé lines without contact details"}{" "}
              yet. Choose Write to add an example here.
            </p>
          ))}
        <label>
          Project or workplace
          <input
            value={name}
            maxLength={100}
            required
            placeholder="Campus transit map"
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <div className="kindChoice">
          <button type="button" aria-pressed={kind === "personal"} onClick={() => mark("personal")}>
            <UserRound size={16} />
            My work
          </button>
          <button type="button" aria-pressed={kind === "team"} onClick={() => mark("team")}>
            <Users size={16} />
            Team
          </button>
        </div>
        <label>
          Experience in your own words
          <textarea
            rows={4}
            value={text}
            required
            readOnly={isSource && !label}
            onChange={(e) => write(e.target.value)}
            placeholder={
              kind === "personal"
                ? "I built the route filter and tested it with 12 students."
                : "Our team launched a map of accessible routes."
            }
          />
        </label>
        <div className="wordCount">
          {text.length} / {LIMITS.factText}
        </div>
        {text.trim() && issue ? (
          <p className="advice" role="status">
            {issue}
          </p>
        ) : (
          <p className="fine">
            {hedged(text)
              ? "This sounds uncertain. Check the details before confirming."
              : "Confirm only what you can stand behind. You can reuse this example across applications."}
          </p>
        )}
        {!issue && hedged(text) && (
          <label className="choice verify">
            <input
              type="checkbox"
              checked={verified === text}
              onChange={(e) => verify(e.target.checked ? text : "")}
            />
            I checked the wording and any estimates.
          </label>
        )}
        {failure && <p role="alert">{failure}</p>}
        <div className="actions">
          <button type="button" className="link" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={!!issue || incomplete}>
            <Check size={16} />
            Confirm example
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export function Library({ state, save }: ExperienceStore) {
  const [adding, open] = useState(false),
    [query, search] = useState("");
  const facts = state.facts ?? [];
  const rows = facts.filter((f) => normalize(f.project + " " + f.text).includes(normalize(query)));
  return (
    <section className="library narrow">
      <div className="roleTitle">
        <h1>
          Experience <em>library</em>
        </h1>
        <button className="primary" onClick={() => open(true)}>
          <Plus size={18} />
          Add example
        </button>
      </div>
      <p>
        Keep your contributions separate from team results. Pick the examples you want when you
        prepare an application.
      </p>
      {adding && (
        <Sheet title="Add an example" close={() => open(false)}>
          <NewExample
            state={state}
            save={save}
            close={() => open(false)}
            added={() => {
              open(false);
              search("");
            }}
          />
        </Sheet>
      )}
      {facts.length > 0 && (
        <input
          type="search"
          aria-label="Search experience"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Find a project or skill"
        />
      )}
      {!rows.length && (
        <div className="panel empty">
          <Layers3 size={28} />
          <h3>{facts.length ? "No matching examples" : "What did you build?"}</h3>
          <p>
            {facts.length
              ? "Try a project name or a different keyword."
              : "Start with one thing you did. Add the team’s result as a separate example."}
          </p>
          <button className="outline" onClick={() => (facts.length ? search("") : open(true))}>
            {facts.length ? "Clear search" : "Add your first example"}
          </button>
        </div>
      )}
      {rows.map((f) => (
        <article className="panel exampleCard" key={f.id}>
          <Byline fact={f} />
          <p>{f.text}</p>
          <div className="line">
            <small>
              {f.source.kind === "manual"
                ? "Written here"
                : f.source.kind === "answer_bank"
                  ? "From answer bank"
                  : "From résumé"}{" "}
              · Confirmed
            </small>
            <button
              className="link remove"
              onClick={() => {
                if (
                  window.confirm(
                    "Remove this example? Existing answers keep their text and will need a source review.",
                  )
                )
                  void save(facts.filter((x) => x.id !== f.id));
              }}
            >
              <Trash2 size={15} />
              Remove
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}

export function Builder({
  state,
  save,
  job,
  initial,
  close,
  apply,
}: ExperienceStore &
  Close & {
    job: Job;
    initial?: Answer;
    apply: (a: Answer) => void;
  }) {
  const questions = prompts(job.requirements);
  const [question, ask] = useState(
    initial?.question ?? questions.find((q) => !job.answers.some((a) => a.question === q)) ?? "",
  );
  const [limit, cap] = useState(String(initial?.limit ?? 600)),
    [selected, pick] = useState(initial?.factIds ?? []);
  const [adding, open] = useState(false),
    [query, search] = useState("");
  const facts = state.facts ?? [];
  const chosen = selected.flatMap((id) => facts.filter((f) => f.id === id));
  const options = ranked(facts, question).filter(({ fact }) =>
    normalize(fact.project + " " + fact.text).includes(normalize(query)),
  );
  const text = assemble(chosen),
    max = Number(limit);
  const answer = { text, question: question.trim(), factIds: chosen.map((f) => f.id), limit: max };
  const feedback =
    !Number.isInteger(max) || max < 1 || max > LIMITS.maxChars
      ? "Choose a limit between 1 and 5,000 characters."
      : checkAnswer(answer, facts);
  const dismiss = () => (adding ? open(false) : close());
  const ready = !!answer.question && chosen.length > 0 && !feedback;
  return (
    <Sheet title={adding ? "Add an example" : "Build an answer"} close={dismiss}>
      {adding ? (
        <NewExample
          state={state}
          save={save}
          project={chosen[0]?.project ?? ""}
          resume={job.resume || state.profile.resume}
          close={dismiss}
          added={(f) => {
            pick([...chosen.map((x) => x.id), f.id]);
            search("");
            open(false);
          }}
        />
      ) : (
        <div className="experienceBody">
          <div className="questionHead">
            <strong>{job.company}</strong>
            <span>{job.title}</span>
          </div>
          {questions.length > 1 && (
            <label>
              From this posting
              <select
                value={questions.includes(question) ? question : ""}
                onChange={(e) => ask(e.target.value)}
              >
                <option value="">Write a question</option>
                {questions.map((q) => (
                  <option value={q} key={q}>
                    {q}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Employer question
            <textarea
              rows={2}
              maxLength={LIMITS.question}
              value={question}
              onChange={(e) => ask(e.target.value)}
              placeholder="What was your contribution to this project?"
            />
          </label>
          <div className="line exampleTitle">
            <h3>Choose your examples</h3>
            <button
              type="button"
              className="link"
              disabled={chosen.length >= LIMITS.facts}
              onClick={() => open(true)}
            >
              <Plus size={16} />
              Add example
            </button>
          </div>
          {facts.length > 4 && (
            <input
              type="search"
              value={query}
              aria-label="Search saved examples"
              onChange={(e) => search(e.target.value)}
              placeholder="Find a project or skill"
            />
          )}
          {!facts.length ? (
            <button className="emptyExample" onClick={() => open(true)}>
              <Layers3 size={23} />
              <span>
                <b>Start with your experience</b>
                <small>Write an example or select a line from your résumé or answer bank.</small>
              </span>
              <ArrowRight size={17} />
            </button>
          ) : (
            <div className="exampleList">
              {!options.length && <p>No matching examples.</p>}
              {options.map(({ fact }) => {
                const index = chosen.indexOf(fact);
                return (
                  <button
                    type="button"
                    key={fact.id}
                    disabled={index < 0 && chosen.length >= LIMITS.facts}
                    className="pickExample"
                    aria-pressed={index >= 0}
                    onClick={() =>
                      pick(index < 0 ? [...selected, fact.id] : selected.filter((i) => i !== fact.id))
                    }
                  >
                    <span className="order">{index >= 0 ? index + 1 : "+"}</span>
                    <span>
                      <Byline fact={fact} />
                      {fact.text}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <section className="answerProof">
            <div className="line">
              <h3>Answer preview</h3>
              <label>
                Character limit
                <input
                  type="number"
                  min="1"
                  max={LIMITS.maxChars}
                  value={limit}
                  onChange={(e) => cap(e.target.value)}
                />
              </label>
            </div>
            <p>{text || "Select examples in the order you want them to appear."}</p>
            <small>
              {text.length} / {limit || "—"} characters · You can edit the wording in your draft.
            </small>
          </section>
          {feedback && (
            <p className="advice" role="status">
              {feedback}
            </p>
          )}
          <div className="actions">
            <button className="link" onClick={close}>
              Cancel
            </button>
            <button
              className="primary"
              disabled={!ready}
              onClick={() => {
                if (
                  initial?.text &&
                  initial.text !== text &&
                  !window.confirm("Replace the answer text with this preview?")
                )
                  return;
                apply({ ...answer, id: initial?.id ?? crypto.randomUUID() });
              }}
            >
              {initial ? "Replace answer" : "Add to draft"}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

export function Sources({ answer, state }: { answer: Answer; state: State }) {
  if (!answer.factIds?.length) return null;
  const notes = answer.factIds.map((id) => state.facts?.find((f) => f.id === id));
  return (
    <details className="citations">
      <summary>
        {notes.length} supporting {notes.length === 1 ? "example" : "examples"}
      </summary>
      {notes.map((fact, i) => (
        <div key={i}>
          {fact ? (
            <>
              <Byline fact={fact} />
              <p>{fact.text}</p>
            </>
          ) : (
            "Example removed"
          )}
        </div>
      ))}
    </details>
  );
}
