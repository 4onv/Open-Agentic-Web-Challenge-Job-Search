import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  FileText,
  MessageCircle,
  Send,
  X,
  Upload,
  Trash2,
  Inbox,
  Check,
  UserRound,
  NotebookText,
  ShieldCheck,
} from "lucide-react";
import {
  ask,
  connect,
  gatewayKey,
  hosted,
  api,
  employer,
  board,
  desk,
  space,
  type Job,
  type Form,
  type Receipt,
} from "./runtime";
import { importResume, type Profile, type State } from "./model";

export function Logo({ id }: { id: string }) {
  if (id === "grove" || id === "harbor")
    return (
      <svg
        className="logo"
        viewBox="0 0 48 48"
        aria-hidden="true"
        style={{ background: id === "grove" ? "#c2eccd" : "#1d5798" }}
      >
        {id === "grove" ? (
          <path
            d="M8 24Q8 8 24 8V24Q24 8 40 8Q40 24 24 24V40Q8 40 8 24M24 40Q24 24 40 24Q40 40 24 40"
            fill="#174e38"
          />
        ) : (
          <path
            d="M7 24Q15 10 24 24T41 24M7 34Q15 20 24 34T41 34"
            stroke="white"
            fill="none"
            strokeWidth="4"
          />
        )}
      </svg>
    );
  return id === "forma" ? (
    <svg className="logo forma" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#342361"
        d="M8 31 20 10h9L17 31Zm10 6 15-26 5 9-10 17Zm12 0 10-16v16Z"
      />
    </svg>
  ) : (
    <svg className="logo sun" viewBox="0 0 48 48" aria-hidden>
      {Array.from({ length: 16 }, (_, i) => (
        <path
          key={i}
          d="M22 6h4l-1 13h-2z"
          fill="#fff7da"
          transform={"rotate(" + 22.5 * i + " 24 24)"}
        />
      ))}
    </svg>
  );
}
export function Header({
  open,
  name,
}: {
  open: (p: string) => void;
  name: string;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
  return (
    <header>
      <div className="wrap nav">
        <a className="brand" href={(employer ? desk : board) + "/"}>
          <svg width="31" height="35" viewBox="0 0 34 38" aria-hidden="true">
            <path
              fill="currentColor"
              d="M2 3 33 1 22 12 12 13 12 17 24 16 16 25 12 25 12 32 2 37Z"
            />
            <path fill="#76ab92" d="m2 3 10 10L33 1Z" />
            <path fill="#f9fbf9" d="m2 3 10 9L33 1 12 14Z" />
          </svg>
          <span>Folio</span>
        </a>
        {!employer && (
          <nav>
            <button className="active" onClick={() => open("")}>
              Applications
            </button>
            <button onClick={() => open("profile")}>My profile</button>
            <button onClick={() => open("bank")}>Answer bank</button>
          </nav>
        )}
        <div className="end">
          <a
            className="switch"
            href={employer ? board + "/" : desk + "/#" + space}
            target="_blank"
            rel="noreferrer"
          >
            {employer ? "Student view" : "Employer view"}
            <ArrowUpRight size={16} />
          </a>
          {!employer && (
            <button
              className="avatar"
              aria-label={initials + " · Edit profile"}
              onClick={() => open("profile")}
            >
              {initials}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
export function Modal({
  title,
  close,
  children,
  preview,
  stage,
}: {
  preview?: ReactNode;
  stage?: string;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    ref.current
      ?.querySelector<HTMLButtonElement>(".dialogHead button")
      ?.focus({ preventScroll: true });
  }, [stage]);
  return (
    <dialog
      ref={ref}
      className={preview ? "packetDialog" : ""}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {preview}
      <div className={preview ? "paperEditor" : ""} key={stage}>
        <div className="dialogHead">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Kit({
  state,
  open,
}: {
  state: State;
  open: (p: string) => void;
}) {
  const count = Object.keys(state.bank).length;
  return (
    <aside>
      <h2>Application kit</h2>
      <div className="panel kit">
        <button onClick={() => open("profile")}>
          <span className="tile">
            <UserRound />
          </span>
          <span>
            My profile<small>{state.profile.name}</small>
          </span>
          <ChevronRight />
        </button>
        <button onClick={() => open("resume")}>
          <span className="tile blue">
            <FileText />
          </span>
          <span>
            Résumé<small>{state.profile.file || "Add a résumé"}</small>
          </span>
          <ChevronRight />
        </button>
        <button onClick={() => open("bank")}>
          <span className="tile beige">
            <NotebookText />
          </span>
          <span>
            Answer bank
            <small>
              {count === 1 ? "1 saved answer" : count + " saved answers"}
            </small>
          </span>
          <ChevronRight />
        </button>
        <div className="hint">
          <ShieldCheck />
          <span>Only the details you approve are shared with employers.</span>
        </div>
      </div>
    </aside>
  );
}
export function ProfileEditor({
  profile,
  save,
  resume,
}: {
  profile: Profile;
  save: (profile: Profile) => void;
  resume: boolean;
}) {
  const [p, set] = useState(profile),
    [busy, wait] = useState(false),
    [error, warn] = useState("");
  const field = (key: keyof Profile, label: string, limit: number) => (
    <label>
      {label}
      <input
        required
        type={key === "email" ? "email" : "text"}
        maxLength={limit}
        value={p[key]}
        onChange={(e) => set({ ...p, [key]: e.target.value })}
      />
    </label>
  );
  const upload = (
    <section>
      <label className="upload">
        <Upload size={18} />
        {busy ? "Reading…" : "Import résumé"}
        <input
          type="file"
          accept=".txt,.pdf"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            wait(true);
            warn("");
            try {
              const info = await importResume(file);
              set({ ...info, notes: p.notes });
            } catch (err) {
              warn(
                err instanceof Error && err.message.length < 64
                  ? err.message
                  : "Unable to read that file. Try a text résumé.",
              );
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      <p className="muted">
        {p.file || "PDF or TXT"} · First 5 pages, up to 4 MB. Check the imported
        fields before saving.
      </p>
      {error && <p role="alert">{error}</p>}
      <label>
        Résumé text
        <textarea
          value={p.resume}
          rows={resume ? 7 : 3}
          onChange={(e) =>
            set({ ...p, resume: e.target.value, file: "Pasted résumé" })
          }
        />
      </label>
      {p.resume && (
        <button
          type="button"
          className="link"
          onClick={() => set({ ...p, resume: "", file: "" })}
        >
          Remove résumé
        </button>
      )}
    </section>
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!p.name.trim() || !p.project.trim())
          return warn("Add a name and project.");
        save({ ...p, name: p.name.trim(), project: p.project.trim() });
      }}
    >
      <p className="muted">
        This demo saves your profile in this browser. Use sample details.
        Changes apply to new drafts.
      </p>
      {resume && upload}
      {field("name", "Full name", 80)}
      {field("email", "Email address", 150)}
      {field("project", "Project to use", 100)}
      <label>
        Private notes
        <textarea
          rows={2}
          value={p.notes}
          onChange={(e) => set({ ...p, notes: e.target.value })}
        />
      </label>
      {!resume && upload}
      <footer>
        <button className="primary" disabled={busy}>
          Save profile
        </button>
      </footer>
    </form>
  );
}
export function Bank({
  bank,
  save,
}: {
  bank: State["bank"];
  save: (b: State["bank"]) => void;
}) {
  const [edited, set] = useState(bank),
    [project, setProject] = useState(""),
    [answer, setAnswer] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(
          project.trim() && answer.trim()
            ? {
                ...edited,
                [project.trim()]: {
                  text: answer.trim(),
                  from: "Previous application",
                },
              }
            : edited,
        );
      }}
    >
      <p className="muted">
        Saved answers are suggested for the same project. Updates apply to new
        drafts. Existing drafts keep their own copy.
      </p>
      <details className="directory">
        <summary>Add a previous answer</summary>
        <p>
          Paste an answer from a previous application. Use the exact project
          name from your profile.
        </p>
        <label>
          Project name
          <input
            maxLength={100}
            value={project}
            onChange={(e) => setProject(e.target.value)}
          />
        </label>
        <label>
          Personal contribution
          <textarea
            maxLength={400}
            rows={3}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={
            !project.trim() ||
            !answer.trim() ||
            Object.hasOwn(edited, project.trim())
          }
          className="link"
          onClick={() => {
            set({
              ...edited,
              [project.trim()]: {
                text: answer.trim(),
                from: "Previous application",
              },
            });
            setAnswer("");
            setProject("");
          }}
        >
          Add to list
        </button>
        {Object.hasOwn(edited, project.trim()) && (
          <small>Edit the existing project below.</small>
        )}
      </details>
      {!Object.keys(edited).length && (
        <p className="notice">
          No answers saved. Choose “Save to answer bank” in a draft to reuse a
          contribution.
        </p>
      )}
      {Object.entries(edited).map(([key, value]) => (
        <section key={key}>
          <label>
            {key}
            <small>Saved from {value.from}</small>
            <textarea
              required
              maxLength={400}
              rows={4}
              value={value.text}
              onChange={(e) =>
                set({ ...edited, [key]: { ...value, text: e.target.value } })
              }
            />
          </label>
          <button
            type="button"
            className="link"
            onClick={() => {
              const next = { ...edited };
              delete next[key];
              set(next);
            }}
          >
            <Trash2 size={16} />
            Remove answer
          </button>
        </section>
      ))}
      <footer>
        <button
          className="primary"
          disabled={
            !!(
              (project || answer) &&
              (!project.trim() ||
                !answer.trim() ||
                Object.hasOwn(edited, project.trim()))
            ) || Object.values(edited).some((v) => !v.text.trim())
          }
        >
          Save changes
        </button>
      </footer>
    </form>
  );
}
export function Chat({
  data,
  children,
}: {
  data: () => Promise<unknown>;
  children?: ReactNode;
}) {
  const [items, set] = useState<string[]>([]),
    [input, type] = useState(""),
    [busy, wait] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const [connected, active] = useState(!!gatewayKey);
  const [token, edit] = useState("");
  const preferences = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [items, busy]);
  async function send(value: string) {
    if (!value.trim() || busy) return;
    set((old) => [...old, value]);
    type("");
    wait(true);
    try {
      let answer = await ask(value, data);
      if (employer && !gatewayKey && answer.startsWith("[")) {
        const forms = JSON.parse(answer) as Form[];
        answer = forms
          .map(
            (f) =>
              f.id + " — " + f.fields.map((field) => field.label).join(", "),
          )
          .join("\n");
      }
      set((old) => [...old, answer]);
    } catch {
      set((old) => [
        ...old,
        gatewayKey
          ? "Otari did not respond. Check the key or disconnect to use the built-in guide."
          : "Couldn’t load the current details. Try again.",
      ]);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <details ref={preferences} className="gateway">
        <summary>Model settings{connected ? " · Otari connected" : ""}</summary>
        <p>
          Optional. Your chat messages, role information, missing field names
          and status counts go directly to Mozilla’s Otari. Keep personal
          details out of chat. The key stays in this tab until you disconnect or
          reload.
        </p>
        {connected ? (
          <button
            className="outline"
            onClick={() => {
              connect("");
              active(false);
            }}
          >
            Disconnect Otari
          </button>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!token.trim()) return;
              connect(token);
              active(true);
              edit("");
              if (preferences.current) preferences.current.open = false;
            }}
          >
            <label>
              Otari API key
              <input
                type="password"
                placeholder="API key"
                autoComplete="off"
                data-agent-check="key"
                value={token}
                onChange={(e) => edit(e.target.value)}
                required
              />
            </label>
            <button className="outline" data-agent-check="key-save">
              Apply
            </button>
          </form>
        )}
      </details>
      <div className="log" role="log" ref={log}>
        <p>
          {employer
            ? "Ask about your current application questions."
            : "I can check roles and drafts, explain what gets shared and help you reuse project answers."}
        </p>
        {items.map((v, i) => (
          <p key={i} className={i % 2 === 0 ? "mine" : ""}>
            {v}
          </p>
        ))}
        {busy && <p>Checking…</p>}
      </div>
      {!items.length && (
        <div className="chips">
          {(employer
            ? ["Show application questions"]
            : [
                "What jobs are open?",
                "What’s missing from my drafts?",
                "How can I reuse answers?",
                "What gets shared?",
              ]
          ).map((q) => (
            <button key={q} onClick={() => send(q)}>
              {q}
            </button>
          ))}
        </div>
      )}
      {items.length > 0 && !busy && children}
      <form
        className="ask"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          data-agent-check="input"
          autoComplete="off"
          aria-label="Ask a question"
          placeholder="Ask a question…"
          maxLength={600}
          value={input}
          onChange={(e) => type(e.target.value)}
        />
        <button
          className="primary"
          data-agent-check="send"
          aria-label="Send message"
          disabled={busy || !input.trim()}
        >
          <Send size={18} />
        </button>
      </form>
    </>
  );
}
export function Summary({ receipt }: { receipt: Receipt }) {
  return (
    <>
      <p className="notice">
        <Check size={18} />
        Received · {receipt.code}
      </p>
      <dl>
        {Object.entries(receipt.answers).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
export function Employer({ jobs }: { jobs: Job[] }) {
  const [rows, set] = useState<Receipt[]>([]),
    [forms, update] = useState<Form[]>([]),
    [error, warn] = useState(""),
    [show, toggle] = useState(false);
  const [pending, mark] = useState<{ id: string; value: boolean } | null>(null);
  const revision = useRef(0);
  async function changeRequirement(id: string, value: boolean) {
    revision.current++;
    mark({ id, value });
    try {
      update(await api<Form[]>("requirements/" + id, { portfolio: value }));
      warn("");
    } catch {
      warn("Could not update requirements. Try again.");
    } finally {
      revision.current++;
      mark(null);
    }
  }
  async function refresh() {
    const start = revision.current;
    try {
      const [r, f] = await Promise.all([
        api<Receipt[]>("inbox"),
        api<Form[]>("questions"),
      ]);
      set(r);
      if (start === revision.current) update(f);
    } catch {
      warn("Inbox unavailable. Refresh to try again.");
    }
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 4000);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return (
    <>
      <Header name="" open={() => {}} />
      <main className="wrap">
        <div className="inboxTitle">
          <h1>Employer inbox</h1>
          <button className="primary" onClick={() => toggle(true)}>
            <MessageCircle />
            Ask about roles
          </button>
        </div>
        <p className="muted">
          {hosted
            ? "Sandbox · Changes stay in this browser. Return to the student tab to see new requirements."
            : "Demo workspace · Only applications from this session appear here."}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="layout">
          <section>
            <h2>Applications ({rows.length})</h2>
            {!rows.length && (
              <div className="panel empty">
                <Inbox />
                <h3>No applications yet</h3>
                <p>
                  Approve an application in the student view to see it here.
                </p>
              </div>
            )}
            {rows.map((r) => (
              <article key={r.code} className="panel received">
                <h3>{jobs.find((j) => j.id === r.id)?.title}</h3>
                <small>
                  {jobs.find((j) => j.id === r.id)?.company} ·{" "}
                  {new Date(r.date).toLocaleString()}
                </small>
                <Summary receipt={r} />
              </article>
            ))}
          </section>
          <aside>
            <h2>Role requirements</h2>
            <div className="panel settings">
              {jobs.map((j) => (
                <section key={j.id}>
                  <h3>{j.company}</h3>
                  <p>{j.title}</p>
                  <label className="choice">
                    <input
                      type="checkbox"
                      disabled={!forms.length || !!pending}
                      checked={
                        pending?.id === j.id
                          ? pending.value
                          : !!forms
                              .find((f) => f.id === j.id)
                              ?.fields.some((f) => f.key === "portfolio")
                      }
                      onChange={(e) =>
                        changeRequirement(j.id, e.target.checked)
                      }
                    />
                    Require a portfolio link
                    {pending?.id === j.id ? " (saving…)" : ""}
                  </label>
                </section>
              ))}
            </div>
          </aside>
        </div>
      </main>
      {show && (
        <Modal title="Hiring desk" close={() => toggle(false)}>
          <Chat
            data={async () => ({ questions: await api<Form[]>("questions") })}
          />
        </Modal>
      )}
    </>
  );
}
