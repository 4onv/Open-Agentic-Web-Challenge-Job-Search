import { Builder, Sources, type ExperienceStore } from "./Experience";
import { checkAnswer, prompts } from "../src/career-intelligence/local";
import { Layers3 } from "lucide-react";
import { useState } from "react";
import { ArrowUpRight, LockKeyhole, Trash2, FileText } from "lucide-react";
import {
  stamp,
  now,
  safeLink,
  readRole,
  changed,
  letter,
  destination,
  statuses,
  displayTime,
  type State,
  type Profile,
  type Answer,
  type Job,
  type Role,
} from "./workspace";
import { Field, RoleFields, DocumentEditor, CopyText, Link } from "./fields";
export function Editor({
  initial,
  state,
  saveFacts,
  commit,
  dirty,
  remove,
}: {
  initial: Job;
  saveFacts: ExperienceStore["save"];
  state: State;
  commit: (j: Job, bank?: Answer[]) => Promise<boolean>;
  dirty: (v: boolean) => void;
  remove: () => void;
}) {
  const [j, set] = useState(initial),
    [step, show] = useState("edit"),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [fresh, propose] = useState<Role | null>(null),
    [agree, approve] = useState(false),
    [confirmed, confirm] = useState(false),
    [status, choose] = useState(initial.status),
    [ref, reference] = useState(""),
    [message, tell] = useState("");
  const [builder, build] = useState<Answer | "new" | null>(null);
  const questions = prompts(j.requirements);
  const profile = state.profile;
  function changeAnswer(a: Answer) {
    touch({ answers: j.answers.map((old) => (old.id === a.id ? a : old)) });
  }
  const touch = (v: Partial<Job>) => {
    set({ ...j, ...v });
    dirty(true);
    tell("");
    approve(false);
    warn("");
  };
  const move = (to: string) => {
    approve(false);
    show(to);
    window.scrollTo(0, 0);
  };
  const write = async (next: Job) => {
    const ok = await commit(next);
    if (ok) {
      set(next);
      dirty(false);
      tell("Draft saved");
    }
    return ok;
  };
  const save = async () => {
    warn("");
    return write(stamp(j, "Draft saved"));
  };
  const review = async () => {
    if (busy) return;
    if (!safeLink(j.apply) || !j.title.trim() || !j.company.trim() || !j.requirements.trim())
      return warn("Fill in the job details and check the application link.");
    if (j.letter.match(/\[(Why this team|One relevant project|Your name)/))
      return warn("Replace the bracketed cover letter prompts or clear the letter.");
    if (j.answers.some((a) => !a.question.trim() || !a.text.trim()))
      return warn("Finish or remove empty answers.");
    const issue = j.answers.map((a) => checkAnswer(a, state.facts ?? [])).find(Boolean);
    if (issue) return warn(issue);
    wait(true);
    warn("");
    propose(null);
    try {
      if (!(await save())) return;
      if (j.feed) {
        const current = await readRole(j.source);
        if (changed(j, current)) {
          propose(current);
          return;
        }
      }
      if (
        !(await write(
          stamp(
            { ...j, checked: j.feed ? now() : j.checked },
            j.feed ? "Greenhouse posting checked" : "Draft ready for manual verification",
          ),
        ))
      )
        return;
      move("review");
    } catch (err) {
      warn((err as Error).message + " Handoff paused. Your draft is saved.");
    } finally {
      wait(false);
    }
  };
  const aka = destination(j);
  const option = (k: keyof Profile) =>
    profile[k] && (
      <div className="contact" key={k}>
        <span>{profile[k]}</span>
        <CopyText value={profile[k]} />
      </div>
    );
  return (
    <>
      {builder && (
        <Builder
          key={typeof builder === "string" ? "new" : builder.id}
          state={state}
          job={j}
          initial={builder === "new" ? undefined : builder}
          save={saveFacts}
          close={() => build(null)}
          apply={(answer) => {
            if (builder === "new") touch({ answers: [...j.answers, answer] });
            else changeAnswer(answer);
            build(null);
            requestAnimationFrame(() =>
              document.getElementById("answer-" + answer.id)?.scrollIntoView({ block: "center" }),
            );
          }}
        />
      )}
      <section className="roleTitle">
        <div>
          <small>
            {j.company} · {j.status}
          </small>
          <h1>{j.title}</h1>
        </div>
        <div className="tools">
          {["edit", "track"].map((v, i) => (
            <button
              className={step === v ? "primary" : "outline"}
              disabled={busy}
              key={v}
              onClick={() => {
                warn("");
                move(v);
              }}
            >
              {i ? "Track status" : "Prepare"}
            </button>
          ))}
        </div>
      </section>
      <div className="layout work">
        <div className="panel surface">
          {step === "edit" && (
            <>
              <div className="line">
                <h2>Application draft</h2>
                <button className="link" disabled={busy} onClick={save}>
                  Save draft
                </button>
              </div>
              <fieldset disabled={busy}>
                <button type="button" className="buildAnswer" onClick={() => build("new")}>
                  <span className="tile iris">
                    <Layers3 />
                  </span>
                  <span>
                    <b>Build an answer</b>
                    <small>
                      {questions.length
                        ? questions.length +
                          " possible " +
                          (questions.length === 1 ? "question" : "questions") +
                          " from this posting"
                        : "Start from a résumé line or saved example"}
                    </small>
                  </span>
                  <ArrowUpRight size={19} />
                </button>
                <details className="jobDetails">
                  <summary>{j.feed ? "Imported listing" : "Edit job details"}</summary>
                  <RoleFields r={j} set={touch} />
                </details>
                <Field
                  label="Apply by"
                  type="date"
                  value={j.deadline}
                  set={(v) => touch({ deadline: v })}
                />
                <DocumentEditor
                  label="Résumé for this job"
                  text={j.resume}
                  name={j.company + " - Resume"}
                  set={(v) => touch({ resume: v })}
                />
                {profile.resume && profile.resume !== j.resume && (
                  <button
                    className="link"
                    onClick={() => {
                      if (
                        !j.resume ||
                        window.confirm("Replace this draft with the current profile résumé?")
                      )
                        touch({ resume: profile.resume });
                    }}
                  >
                    Use profile résumé
                  </button>
                )}
                <DocumentEditor
                  label="Cover letter"
                  text={j.letter}
                  name={j.company + " - Cover letter"}
                  set={(v) => touch({ letter: v })}
                />
                {!j.letter && (
                  <button className="link" onClick={() => touch({ letter: letter(j, profile) })}>
                    <FileText size={16} />
                    Start a letter outline
                  </button>
                )}
                <h2 className="sub">Application answers</h2>
                {j.answers.map((a) => (
                  <section id={"answer-" + a.id} key={a.id} className="entry">
                    <Field
                      label="Question"
                      value={a.question}
                      set={(v) =>
                        touch({
                          answers: j.answers.map((x) => (x === a ? { ...x, question: v } : x)),
                        })
                      }
                    />
                    <Field
                      rows={3}
                      label="Your answer"
                      value={a.text}
                      set={(v) =>
                        touch({
                          answers: j.answers.map((x) => (x === a ? { ...x, text: v } : x)),
                        })
                      }
                    />
                    <div className="line answerTools">
                      <button type="button" className="link" onClick={() => build(a)}>
                        <Layers3 size={15} />
                        {a.factIds?.length ? "Rebuild answer" : "Use examples"}
                      </button>
                      {!!a.limit && (
                        <small>
                          {a.text.length} / {a.limit} characters
                        </small>
                      )}
                      {!!a.factIds?.length && (
                        <button
                          type="button"
                          className="link"
                          onClick={() => changeAnswer({ ...a, factIds: undefined, limit: undefined })}
                        >
                          Keep as manual answer
                        </button>
                      )}
                    </div>
                    <Sources answer={a} state={state} />
                    {checkAnswer(a, state.facts ?? []) && (
                      <p role="status" className="advice">
                        {checkAnswer(a, state.facts ?? [])}
                      </p>
                    )}
                    <div className="line">
                      <CopyText value={a.text} />
                      {state.bank.some((x) => x.question === a.question && x.text === a.text) ? (
                        <small>In answer bank</small>
                      ) : (
                        <button
                          type="button"
                          className="link"
                          disabled={!a.text.trim() || !a.question.trim()}
                          onClick={async () => {
                            const next = stamp(j, "Draft and reusable answer saved");
                            if (
                              await commit(next, [
                                ...state.bank,
                                { question: a.question, text: a.text, id: crypto.randomUUID() },
                              ])
                            ) {
                              set(next);
                              tell("Saved to your answer bank");
                            }
                          }}
                        >
                          Save to bank
                        </button>
                      )}
                      <button
                        className="link"
                        onClick={() => touch({ answers: j.answers.filter((x) => x !== a) })}
                      >
                        Remove
                      </button>
                    </div>
                  </section>
                ))}
                <div className="tools">
                  <button
                    className="outline"
                    onClick={() =>
                      touch({
                        answers: [...j.answers, { id: crypto.randomUUID(), question: "", text: "" }],
                      })
                    }
                  >
                    Add answer
                  </button>
                  {state.bank.length > 0 && (
                    <select
                      aria-label="Reuse saved answer"
                      value=""
                      onChange={(e) => {
                        const a = state.bank.find((x) => x.id === e.target.value);
                        if (a)
                          touch({
                            answers: [...j.answers, { ...a, id: crypto.randomUUID() }],
                          });
                      }}
                    >
                      <option value="">Reuse saved answer</option>
                      {state.bank.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.question}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <Field
                  label="Private notes"
                  value={j.notes}
                  rows={3}
                  set={(v) => touch({ notes: v })}
                />
              </fieldset>
              {fresh && (
                <div className="notice changed" role="alert">
                  <h3>The employer changed this posting</h3>
                  <p>Compare the new details with your saved listing. Your draft is still here.</p>
                  <strong>
                    {fresh.title} · {fresh.company} · {fresh.location}
                  </strong>
                  <p>{fresh.apply}</p>
                  <pre>{fresh.requirements}</pre>
                  <button
                    className="primary"
                    onClick={async () => {
                      if (
                        await write(
                          stamp({ ...j, ...fresh, checked: now() }, "Updated requirements accepted"),
                        )
                      ) {
                        propose(null);
                        tell(
                          "Listing updated. Check your draft against the new requirements and review again.",
                        );
                      }
                    }}
                  >
                    Use updated listing
                  </button>
                </div>
              )}
              {error && <p role="alert">{error}</p>}
              {message && <p role="status">{message}</p>}
              <footer>
                <button className="outline" disabled={busy} onClick={save}>
                  Save changes
                </button>
                <button className="primary" disabled={busy || !!fresh} onClick={review}>
                  {busy ? "Checking…" : "Review application"}
                </button>
              </footer>
            </>
          )}
          {step === "review" && (
            <>
              <h2>Review before opening</h2>
              <p>
                {j.feed
                  ? "Greenhouse checked " + displayTime(j.checked) + "."
                  : "Manual listing. Reopen the source and compare its current requirements and application link."}{" "}
                Check for extra questions on the employer’s site.
              </p>
              <Link to={j.source}>View original posting</Link>
              <div className="destination">
                <strong>{aka}</strong>
                <div>{j.apply}</div>
              </div>
              {j.deadline && j.deadline < new Date().toLocaleDateString("sv-SE") && (
                <p role="alert">
                  The deadline you saved has passed. Check whether this position is still open.
                </p>
              )}
              <h3>Contact details</h3>
              {(["name", "email", "phone", "location", "portfolio"] as const).map(option)}
              {!profile.name && (
                <small>No name saved in your profile. Enter your details on the employer form.</small>
              )}
              {[
                { question: "Résumé", text: j.resume },
                { question: "Cover letter", text: j.letter },
                ...j.answers,
              ].map((a, i) => (
                <div className="entry" key={i}>
                  <div className="line">
                    <h3>{a.question}</h3>
                    {a.text && <CopyText value={a.text} />}
                  </div>
                  <pre>{a.text || "No draft. Prepare this separately if required."}</pre>
                  {"id" in a && <Sources answer={a as Answer} state={state} />}
                </div>
              ))}
              <p className="notice">
                <LockKeyhole size={17} />
                Folio opens a new tab. You fill out and submit the form yourself. Nothing from your
                profile is attached.
              </p>
              <label className="choice">
                <input type="checkbox" checked={agree} onChange={(e) => approve(e.target.checked)} />I
                checked the current requirements, my draft and the destination at {aka}.
              </label>
              {error && <p role="alert">{error}</p>}
              <footer>
                <button className="link" onClick={() => move("edit")}>
                  Edit draft
                </button>
                {agree ? (
                  <a
                    className="primary"
                    href={safeLink(j.apply)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={async (e) => {
                      if (j.feed && Date.now() - Date.parse(j.checked) > 180000) {
                        e.preventDefault();
                        approve(false);
                        warn("This check expired. Return to Prepare and review again.");
                        return;
                      }
                      approve(false);
                      warn("");
                      const time = now();
                      const next = stamp(
                        { ...j, checked: j.feed ? j.checked : time },
                        "Handoff approved for " + aka + " · submission unknown",
                      );
                      if (await write(next)) {
                        tell(
                          "Handoff approved. If the new tab was blocked, check your browser’s popup settings and try again. Record Applied only after you submit.",
                        );
                      }
                    }}
                  >
                    Open employer form <ArrowUpRight size={16} />
                  </a>
                ) : (
                  <button className="primary" disabled>
                    Open employer form
                  </button>
                )}
              </footer>
              {message.startsWith("Handoff") && <p role="status">{message}</p>}
            </>
          )}
          {step === "track" && (
            <>
              <h2>Track status</h2>
              <p>Record what happened on the employer’s site. These entries are your own records.</p>
              <label>
                Application status
                <select
                  value={status}
                  onChange={(e) => {
                    choose(e.target.value);
                    confirm(false);
                  }}
                >
                  {statuses.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <Field label="Confirmation reference or note (optional)" value={ref} set={reference} />
              {status === "Applied" && (
                <label className="choice">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => confirm(e.target.checked)}
                  />
                  I submitted this application on the employer’s website.
                </label>
              )}
              <div className="actions">
                <button
                  className="primary"
                  disabled={
                    (status === j.status && !ref.trim()) || (status === "Applied" && !confirmed)
                  }
                  onClick={async () => {
                    if (
                      await write(
                        stamp(
                          { ...j, status },
                          status + " · self-reported" + (ref.trim() ? " · " + ref.trim() : ""),
                        ),
                      )
                    ) {
                      reference("");
                      confirm(false);
                    }
                  }}
                >
                  Record status
                </button>
              </div>
              <h2 className="sub">Activity</h2>
              {j.events.map((event, i) => (
                <div className="event" key={i}>
                  {event.label}
                  <small>{displayTime(event.time)}</small>
                </div>
              ))}
              <button className="link remove" onClick={remove}>
                <Trash2 size={16} />
                Delete job and draft
              </button>
            </>
          )}
        </div>
        <aside>
          <div className="panel surface listing">
            <h2>Saved posting</h2>
            <p>
              {j.company} · {j.location || "Location unspecified"}
            </p>
            <Link to={j.source}>View posting</Link>
            <small>{j.source}</small>
            <small>Saved {displayTime(j.created)}</small>
            <small>
              {j.checked ? "Last checked " + displayTime(j.checked) : "Manual check required"}
            </small>
            <pre>{j.requirements}</pre>
          </div>
        </aside>
      </div>
    </>
  );
}
