import { Deck } from "./Deck";
import { List, Layers } from "lucide-react";
import { Packet, Flight, Walkthrough, download } from "./paper";
import { Directory } from "./discovery";
import { catalogURL, resetSandbox, hosted } from "./runtime";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  MapPin,
  CalendarDays,
  Clock3,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  MessageCircle,
  Check,
  ShieldCheck,
  BriefcaseBusiness,
} from "lucide-react";
import {
  Header,
  Kit,
  Modal,
  ProfileEditor,
  Bank,
  Logo,
  Chat,
  Employer,
  Summary,
} from "./components";
import {
  api,
  desk,
  space,
  questions,
  employer,
  read,
  type Job,
  type Receipt,
} from "./runtime";
import { demo, draft, type State, type Draft } from "./model";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "./styles.css";
import "./editorial.css";

const key = "folio-v1-" + space;
function initial(): State {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") || demo;
  } catch {
    return demo;
  }
}
function JobMeta({ job }: { job: Job }) {
  return (
    <div className="meta">
      <span>
        <MapPin />
        {job.location}
      </span>
      <span>
        <CalendarDays />
        {job.term}
      </span>
      <span>
        <Clock3 />
        {job.length}
      </span>
    </div>
  );
}
function Student({ jobs }: { jobs: Job[] }) {
  const [cards, displayCards] = useState(true);
  const [state, set] = useState(initial),
    [page, open] = useState(""),
    [id, pick] = useState("forma"),
    [tab, select] = useState("Open roles");
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [remember, choose] = useState(false),
    [storageError, flag] = useState(false);
  const job = jobs.find((j) => j.id === id)!;
  const current = state.drafts[id];
  const status = (jobId: string) =>
    state.receipts[jobId]
      ? "Submitted"
      : state.drafts[jobId]
        ? "Drafts"
        : "Open roles";
  const tabs = ["Open roles", "Drafts", "Submitted", "Saved"];
  const list = (t: string) =>
    jobs.filter((j) =>
      t === "Saved" ? state.bookmarks.includes(j.id) : status(j.id) === t,
    );
  const close = () => {
    if (!busy) {
      open("");
      warn("");
      choose(false);
    }
  };
  function store(next: State) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      flag(false);
    } catch {
      flag(true);
    }
  }
  function saveDraft(d: Draft) {
    store({ ...state, drafts: { ...state.drafts, [id]: d } });
  }
  function activate(j: Job) {
    pick(j.id);
    warn("");
    choose(false);
    open(
      state.receipts[j.id]
        ? "receipt"
        : state.drafts[j.id]
          ? "edit"
          : "details",
    );
  }
  async function loadForm() {
    wait(true);
    warn("");
    try {
      const form = await questions(id);
      saveDraft(draft(state, form, current));
      select("Drafts");
      open("edit");
    } catch {
      warn(
        "Couldn’t get the employer’s questions. Your details haven’t been sent. Try again.",
      );
    } finally {
      wait(false);
    }
  }
  function review() {
    const project = current.answers.project.trim();
    if (remember) {
      const bank = {
        ...state.bank,
        [project]: {
          text: current.answers.contribution.trim(),
          from: job.company,
        },
      };
      store({ ...state, bank });
    }
    warn("");
    open("review");
  }
  async function submit() {
    if (busy) return;
    wait(true);
    warn("");
    try {
      const latest = await questions(id);
      if (JSON.stringify(latest) !== JSON.stringify(current.form)) {
        saveDraft(draft(state, latest, current));
        open("edit");
        warn(
          "The employer changed the form. Review the updated questions. Nothing was submitted.",
        );
        return;
      }
      const receipt = await api<Receipt>("apply/" + id, {
        version: latest.version,
        answers: current.answers,
        request: current.request,
      });
      if (
        receipt.request !== current.request ||
        !receipt.code ||
        receipt.id !== id
      )
        throw Error();
      const drafts = { ...state.drafts };
      delete drafts[id];
      store({
        ...state,
        drafts,
        receipts: { ...state.receipts, [id]: receipt },
      });
      select("Submitted");
      open("receipt");
    } catch (err) {
      warn(
        err instanceof Error &&
          /^(Already|Check |Use |Requirements)/.test(err.message)
          ? err.message
          : "No confirmation received. Check the employer inbox or retry this same application.",
      );
    } finally {
      wait(false);
    }
  }
  const name = state.profile.name.trim().split(/\s+/)[0];
  const titles: Record<string, string> = {
    guide: "How Folio works",
    reset: "Start a fresh demo?",
    details: "Role details",
    edit: "Your application",
    review: "Review application",
    receipt: "Application received",
    bank: "Answer bank",
    resume: "Résumé",
    profile: "My profile",
    chat: "Ask Folio",
    discard: "Discard draft?",
  };
  const n = list("Open roles").length;
  const staged = ["details", "edit", "review", "receipt"].includes(page);
  const hour = new Date().getHours();
  return (
    <>
      <div className="demoRail" role="region" aria-label="Choose workspace">
        <div className="wrap">
          <span>Demo · Fictional jobs</span>
          <a href="./workspace/">
            My workspace · Real jobs <ArrowRight size={15} />
          </a>
        </div>
      </div>
      <Header
        name={state.profile.name}
        open={(p) => {
          if (!p) select("Open roles");
          open(p);
        }}
      />
      <main className="wrap boardHome">
        <section className="hero">
          <Flight />
          <h1>
            Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"},{" "}
            <em>{name}</em>
          </h1>
          <p>
            {n
              ? "You have " +
                n +
                " open co-op role" +
                (n === 1 ? "" : "s") +
                " to explore."
              : list("Drafts").length
                ? "Your drafts are ready when you are."
                : "All your applications are in."}
          </p>
          <button className="primary" onClick={() => open("chat")}>
            <MessageCircle size={18} />
            Ask Folio
          </button>
          <button className="walk" onClick={() => open("guide")}>
            How it works <ArrowRight size={16} />
          </button>
        </section>
        {storageError && (
          <p role="alert">
            Browser storage is full. Recent changes may be lost on reload.
          </p>
        )}
        <div className="layout">
          <section>
            <div className="tabs" aria-label="Filter applications">
              {tabs.map((t) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => select(t)}
                >
                  {t}
                  {list(t).length > 0 && <span>{list(t).length}</span>}
                </button>
              ))}
              {tab === "Open roles" && (
                <button
                  className="toggleView"
                  onClick={() => displayCards(!cards)}
                  aria-label={cards ? "List view" : "Swipe view"}
                  title={cards ? "List view" : "Swipe view"}
                >
                  {cards ? <List size={20} /> : <Layers size={20} />}
                </button>
              )}
            </div>
            {cards && tab === "Open roles" && n > 0 ? (
              <Deck
                key={list(tab)
                  .map((j) => j.id)
                  .join("-")}
                cards={list(tab).map((j) => ({
                  ...j,
                  visual: jobs.indexOf(j),
                  details: [j.mode, j.term, j.length],
                }))}
                isSaved={(c) => state.bookmarks.includes(c.id)}
                emblem={(c) => <Logo id={c.id} />}
                apply={activate}
                view={activate}
                save={(c, on) =>
                  store({
                    ...state,
                    bookmarks: on
                      ? [...state.bookmarks, c.id]
                      : state.bookmarks.filter((id) => id !== c.id),
                  })
                }
              />
            ) : (
              list(tab).map((j) => {
                const marked = state.bookmarks.includes(j.id);
                return (
                  <article className="panel job" key={j.id}>
                    <div className="row">
                      <Logo id={j.id} />
                      <div className="identity">
                        <h2>
                          <button onClick={() => activate(j)}>{j.title}</button>
                        </h2>
                        <div>
                          {j.company}
                          <span className="mode">{j.mode}</span>
                        </div>
                      </div>
                      <button
                        className="icon bookmark"
                        aria-label={(marked ? "Unsave " : "Save ") + j.title}
                        aria-pressed={marked}
                        onClick={() =>
                          store({
                            ...state,
                            bookmarks: marked
                              ? state.bookmarks.filter((x) => x !== j.id)
                              : [...state.bookmarks, j.id],
                          })
                        }
                      >
                        <Bookmark
                          size={21}
                          fill={marked ? "currentColor" : "none"}
                        />
                      </button>
                    </div>
                    <div className="jobbottom">
                      <JobMeta job={j} />
                      <button className="outline" onClick={() => activate(j)}>
                        {state.receipts[j.id]
                          ? "View receipt"
                          : state.drafts[j.id]
                            ? "Resume draft"
                            : "View role"}
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
            {!list(tab).length && (
              <div className="panel empty">
                <BriefcaseBusiness />
                <h3>
                  {
                    {
                      "Open roles": "All roles started",
                      Drafts: "No drafts yet",
                      Submitted: "Nothing submitted yet",
                      Saved: "No saved roles yet",
                    }[tab]
                  }
                </h3>
                <p>
                  {tab === "Saved"
                    ? "Bookmark a role to find it here."
                    : tab === "Open roles"
                      ? "Check your drafts and submitted applications."
                      : "Start an application from the open roles list."}
                </p>
                <button
                  className="outline"
                  onClick={() =>
                    select(
                      n
                        ? "Open roles"
                        : list("Drafts").length
                          ? "Drafts"
                          : "Submitted",
                    )
                  }
                >
                  {n
                    ? "Explore roles"
                    : list("Drafts").length
                      ? "See drafts"
                      : "See submissions"}
                </button>
              </div>
            )}
          </section>
          <Kit state={state} open={open} />
        </div>
        <div className="demo">
          <span>Demo workspace · Use fictional data only</span>
          <button className="link" onClick={() => open("reset")}>
            Reset demo
          </button>
        </div>
      </main>
      {page && (
        <Modal
          key={staged ? "packet" : page}
          title={titles[page]}
          close={close}
          stage={page}
          preview={
            staged ? (
              <Packet
                job={job}
                step={page}
                draft={current}
                receipt={state.receipts[id]}
              />
            ) : null
          }
        >
          {page === "guide" && (
            <Walkthrough jobs={jobs} state={state} start={activate} />
          )}
          {page === "reset" && (
            <>
              <p>
                Remove your profile, saved answers, bookmarks, and drafts from
                this browser and start again with Maya’s sample data.{" "}
                {hosted
                  ? "This clears this demo inbox too."
                  : "A new demo inbox will be created."}
              </p>
              <footer>
                <button className="outline" onClick={close}>
                  Keep workspace
                </button>
                <button className="primary" onClick={resetSandbox}>
                  Start fresh
                </button>
              </footer>
            </>
          )}
          {page === "chat" && (
            <Chat
              data={async () => ({
                roles: jobs.map((j) => {
                  const d = state.drafts[j.id];
                  return {
                    ...j,
                    status: status(j.id),
                    missing: d?.form.fields
                      .filter(
                        (f) =>
                          !d.answers[f.key].trim() ||
                          d.answers[f.key].length > f.limit,
                      )
                      .map((f) => f.label),
                  };
                }),
                saved: Object.keys(state.bank).length,
              })}
            >
              <div className="chips">
                {jobs.map((j) => (
                  <button key={j.id} onClick={() => activate(j)}>
                    {j.company} ·{" "}
                    {state.receipts[j.id]
                      ? "View receipt"
                      : state.drafts[j.id]
                        ? "Resume draft"
                        : "View role"}{" "}
                    <ArrowRight size={15} />
                  </button>
                ))}
              </div>
            </Chat>
          )}
          {(page === "profile" || page === "resume") && (
            <ProfileEditor
              profile={state.profile}
              resume={page === "resume"}
              save={(profile) => {
                store({ ...state, profile });
                close();
              }}
            />
          )}
          {page === "bank" && (
            <Bank
              bank={state.bank}
              save={(bank) => {
                store({ ...state, bank });
                close();
              }}
            />
          )}
          {["details", "edit", "review", "receipt"].includes(page) && (
            <div className="row mini">
              <Logo id={id} />
              <div>
                <h3>{job.title}</h3>
                {job.company} · {job.mode}
              </div>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {page === "details" && (
            <>
              <JobMeta job={job} />
              <p>{job.description}</p>
              <Directory />
              <p className="notice">
                <ShieldCheck />
                Allow Folio to request the employer’s questions? Your résumé and
                private notes stay in this browser.
              </p>
              <footer>
                <button className="link" onClick={close} disabled={busy}>
                  Cancel
                </button>
                <button className="primary" disabled={busy} onClick={loadForm}>
                  {busy ? "Connecting…" : "Allow and start"}
                </button>
              </footer>
            </>
          )}
          {page === "edit" && current && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (Object.values(current.answers).some((v) => !v.trim())) {
                  warn("Complete all required fields.");
                  return;
                }
                review();
              }}
            >
              {current.form.fields.map(({ key: k, label, limit }) => {
                const v = current.answers[k];
                const change = (value: string) => {
                  const answers = { ...current.answers, [k]: value },
                    source = { ...current.source, [k]: "Edited by you" };
                  if (
                    k === "project" &&
                    source.contribution?.startsWith("Answer bank")
                  ) {
                    answers.contribution = "";
                    source.contribution = "";
                  }
                  saveDraft({ ...current, answers, source });
                };
                return (
                  <section key={k}>
                    <label>
                      {label}
                      {k === "contribution" ? (
                        <textarea
                          value={v}
                          rows={3}
                          required
                          placeholder="I built…"
                          onChange={(e) => change(e.target.value)}
                        />
                      ) : (
                        <input
                          required
                          maxLength={limit}
                          pattern={
                            k === "email"
                              ? "[^\\s@]+@[^\\s@]+\\.[^\\s@]+"
                              : k === "portfolio"
                                ? "https?://.+"
                                : undefined
                          }
                          title={
                            k === "portfolio"
                              ? "Enter a full link starting with https:// or http://"
                              : undefined
                          }
                          type={
                            k === "email"
                              ? "email"
                              : k === "portfolio"
                                ? "url"
                                : "text"
                          }
                          value={v}
                          onChange={(e) => change(e.target.value)}
                        />
                      )}
                    </label>
                    <small className={v.length > limit ? "over" : ""}>
                      {current.source[k] || "Needs your input"}
                      {k === "contribution"
                        ? " · " + v.length + "/" + limit
                        : ""}
                      {v.length > limit ? " — shorten this answer" : ""}
                    </small>
                    {k === "contribution" && !v && (
                      <p className="coach">
                        Describe one thing you did yourself, such as a feature
                        you built or tested.
                      </p>
                    )}
                    {k === "contribution" && (
                      <label className="choice">
                        <input
                          type="checkbox"
                          checked={remember}
                          onChange={(e) => choose(e.target.checked)}
                        />{" "}
                        Save to answer bank on review
                      </label>
                    )}
                  </section>
                );
              })}
              <footer>
                <button
                  className="link"
                  type="button"
                  onClick={() => open("discard")}
                >
                  Discard
                </button>
                <button type="button" className="outline" onClick={close}>
                  Save & exit
                </button>
                <button
                  className="primary"
                  disabled={current.form.fields.some(
                    (f) => current.answers[f.key].length > f.limit,
                  )}
                >
                  Review
                </button>
              </footer>
            </form>
          )}
          {page === "discard" && (
            <>
              <p>
                Remove this draft? Your profile and saved answers will stay.
              </p>
              <footer>
                <button className="link" onClick={() => open("edit")}>
                  Keep editing
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    const drafts = { ...state.drafts };
                    delete drafts[id];
                    store({ ...state, drafts });
                    select("Open roles");
                    close();
                  }}
                >
                  Discard draft
                </button>
              </footer>
            </>
          )}
          {page === "review" && (
            <>
              <p className="muted">
                Only these fields will go to {job.company}’s demo inbox. Your
                résumé and private notes stay in this browser.
              </p>
              <dl>
                {current.form.fields.map((f) => (
                  <div key={f.key}>
                    <dt>{f.label}</dt>
                    <dd>{current.answers[f.key]}</dd>
                  </div>
                ))}
              </dl>
              <footer>
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => {
                    open("edit");
                    warn("");
                  }}
                >
                  Edit draft
                </button>
                <button className="primary" disabled={busy} onClick={submit}>
                  {busy ? "Checking…" : "Approve & submit"}
                </button>
              </footer>
            </>
          )}
          {page === "receipt" && (
            <>
              <Summary receipt={state.receipts[id]} />
              <button
                className="link"
                onClick={() => download(state.receipts[id], job)}
              >
                Download copy
              </button>
              {state.bank[state.receipts[id].answers.project]?.text ===
                state.receipts[id].answers.contribution.trim() &&
                list("Open roles").length > 0 && (
                  <div className="again">
                    Your contribution is saved for the next role.
                    <button
                      className="link"
                      onClick={() => activate(list("Open roles")[0])}
                    >
                      Try {list("Open roles")[0].company}{" "}
                      <ArrowRight size={16} />
                    </button>
                  </div>
                )}
              <footer>
                <a
                  href={desk + "/#" + space}
                  target="_blank"
                  rel="noreferrer"
                  className="link"
                >
                  Employer inbox <ArrowUpRight size={16} />
                </a>
                <button className="primary" onClick={close}>
                  <Check size={17} />
                  Done
                </button>
              </footer>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
function App() {
  const [jobs, set] = useState<Job[]>([]),
    [error, fail] = useState(false);
  useEffect(() => {
    document.title = employer
      ? "Folio · Employer inbox"
      : "Folio · Applications";
    read<Job[]>(catalogURL)
      .then(set)
      .catch(() => fail(true));
  }, []);
  if (error)
    return (
      <main>
        <p role="alert">
          Can’t load roles. <a href="./">Retry</a>
        </p>
      </main>
    );
  if (!jobs.length) return <main role="status">Loading workspace…</main>;
  return employer ? <Employer jobs={jobs} /> : <Student jobs={jobs} />;
}
createRoot(document.querySelector("#root")!).render(<App />);
