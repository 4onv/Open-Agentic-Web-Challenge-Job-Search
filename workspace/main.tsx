import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { Library } from "./Experience";
import { Discover } from "./Discover";
import { Intake } from "./Intake";
import { Dashboard } from "./Dashboard";
import { Editor } from "./Editor";
import { ProfileForm, Bank } from "./Kit";
import type { Session } from "./vault";
import { newJob, type State } from "./workspace";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "../src/styles.css";
import "../src/editorial.css";
import "./personal.css";
import "./studio.css";
import "./experience.css";
import type { Listing } from "./boards";
import * as serverGate from "./Gate";
import * as browserGate from "./BrowserGate";

type Save = (s: State, keepEdits?: boolean) => Promise<boolean>;
const { Gate, Settings } = import.meta.env.MODE === "pages" ? browserGate : serverGate;

function Shell() {
  const [session, enter] = useState<Session | null>(null);
  const [selected, select] = useState<Listing>();
  
  if (!session)
    return (
      <Gate
        enter={(s, card) => {
          select(card);
          enter(s);
        }}
      />
    );
  return (
    <App
      initial={selected}
      enter={enter}
      session={session}
      lock={() => {
        enter(null);
        window.scrollTo(0, 0);
      }}
    />
  );
}
function App({
  initial,
  session,
  lock,
  enter,
}: {
  initial?: Listing;
  session: Session;
  enter: (s: Session) => void;
  lock: () => void;
}) {
  const [idle, setIdle] = useState(false),
    [state, set] = useState<State>(session.state),
    [page, open] = useState(initial ? "discover" : "home"),
    [featured, clear] = useState(initial),
    [error, warn] = useState(""),
    [unsaved, dirty] = useState(false),
    [saving, wait] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    const prevent = (e: BeforeUnloadEvent) => {
      if (unsaved || pending.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [unsaved]);
  useEffect(() => {
    let last = Date.now();
    function check() {
      const elapsed = Date.now() - last;
      if (elapsed >= 30 * 60 * 1000) {
        lock();
        return false;
      }
      setIdle(elapsed >= 27 * 60 * 1000);
      return true;
    }
    function mark() {
      if (check()) {
        last = Date.now();
        setIdle(false);
      }
    }
    const timer = window.setInterval(check, 15000);
    window.addEventListener("keydown", mark, true);
    window.addEventListener("pointerdown", mark, true);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pagehide", lock);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", mark, true);
      window.removeEventListener("pointerdown", mark, true);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pagehide", lock);
    };
  }, [lock]);
  function go(to: string, force = false) {
    if (pending.current || (!force && unsaved && !window.confirm("Leave without saving your edits?")))
      return;
    dirty(false);
    warn("");
    clear(undefined);
    open(to);
    window.scrollTo(0, 0);
  }
  const save: Save = async (next, keepEdits = false) => {
    if (pending.current) return false;
    pending.current = true;
    wait(true);
    warn("");
    try {
      await session.save(next);
      set(next);
      if (!keepEdits) dirty(false);
      return true;
    } catch (e) {
      warn((e as Error).message);
      return false;
    } finally {
      pending.current = false;
      wait(false);
    }
  };
  const job = state.jobs.find((j) => j.id === page);
  return (
    <>
      <header>
        <div className="wrap nav">
          <button className="brand" onClick={() => go("home")}>
            <img src="../wordmark.svg" width="90" height="36" alt="Folio" />
          </button>
          <nav>
            {[
              ["home", "Applications"],
              ["discover", "Discover"],
              ["profile", "Profile & résumé"],
              ["bank", "Answer bank"],
            ].map(([k, label]) => (
              <button
                key={k}
                className={page === k || (job && k === "home") ? "active" : ""}
                onClick={() => go(k)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="end">
            <small>
              {saving
                ? "Saving…"
                : unsaved
                  ? "Unsaved edits"
                  : session.persistent
                    ? "Encrypted"
                    : "Temporary"}
            </small>
            <button className="link" onClick={() => go("settings")}>
              Storage
            </button>
            <button
              className="link"
              onClick={() => {
                if (
                  !pending.current &&
                  (session.persistent
                    ? !unsaved || window.confirm("Lock and discard unsaved edits?")
                    : window.confirm("Close and discard this temporary session?"))
                )
                  lock();
              }}
            >
              <LockKeyhole size={15} />
              {session.persistent ? "Lock" : "End"}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" inert={saving}>
        {idle && (
          <p className="error" role="alert">
            Folio locks soon. Save your work now to keep your edits.
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {page !== "home" && (
          <button className="link back" onClick={() => go("home")}>
            <ArrowLeft size={16} />
            Applications
          </button>
        )}
        {page === "settings" && (
          <Settings session={session} state={state} lock={lock} enter={enter} />
        )}
        {page === "home" && <Dashboard state={state} go={go} />}
        {page === "discover" && <Discover initial={featured} state={state} save={save} go={go} />}
        {page === "library" && <Library state={state} save={(facts) => save({ ...state, facts })} />}
        {job && (
          <Editor
            key={job.id}
            initial={job}
            saveFacts={(facts) => save({ ...state, facts }, true)}
            state={state}
            dirty={dirty}
            commit={(j, bank = state.bank) =>
              save({
                ...state,
                bank,
                jobs: [j, ...state.jobs.filter((x) => x.id !== job.id)],
              })
            }
            remove={async () => {
              if (
                window.confirm("Delete this job, draft and activity from your tracker?") &&
                (await save({
                  ...state,
                  jobs: state.jobs.filter((j) => j !== job),
                }))
              )
                go("home", true);
            }}
          />
        )}
        {["profile", "bank", "add"].includes(page) && (
          <section className="narrow">
            <h1>
              {page === "profile"
                ? "Profile & résumé"
                : page === "bank"
                  ? "Answer bank"
                  : "Add a job"}
            </h1>
            {page === "profile" && (
              <ProfileForm
                initial={state.profile}
                dirty={() => dirty(true)}
                save={async (profile) => {
                  if (await save({ ...state, profile })) go("home", true);
                }}
              />
            )}
            {page === "bank" && (
              <Bank
                items={state.bank}
                dirty={() => dirty(true)}
                save={async (bank) => {
                  if (await save({ ...state, bank })) go("home", true);
                }}
              />
            )}
            {page === "add" && (
              <Intake
                dirty={() => dirty(true)}
                save={async (r) => {
                  const existing = state.jobs.find(
                    (j) => j.source === r.source || j.apply === r.apply,
                  );
                  if (existing) {
                    if (window.confirm("Already saved. Open this job?")) go(existing.id, true);
                    return;
                  }
                  const j = newJob(r, state.profile);
                  if (await save({ ...state, jobs: [j, ...state.jobs] })) go(j.id, true);
                }}
              />
            )}
          </section>
        )}
      </main>
      <div id="print" />
    </>
  );
}
createRoot(document.querySelector("#root")!).render(<Shell />);
