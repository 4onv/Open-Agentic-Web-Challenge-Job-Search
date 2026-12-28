import { useState } from "react";
import { ArrowLeft, ArrowRight, LockKeyhole, Download, Trash2, Upload, X, Copy, Check } from "lucide-react";
import { Gallery } from "./Gallery";
import { PostingDialog } from "./Discover";
import type { Listing } from "./boards";
import { createVault, temporary, unlock, type Session } from "./vault";
import type { State } from "./workspace";
import "./gate.css";

type Open = { enter: (s: Session) => void };
type GateMode = "create" | "open";

function Passphrase({ mode, enter, initial }: { mode: GateMode; initial?: State } & Open) {
  const [password, editPassword] = useState("");
  const [userId, editUserId] = useState("");
  const [confirmation, repeat] = useState("");
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const [newSession, setNewSession] = useState<Session>();

  const createMode = mode === "create";
  const openMode = mode === "open";

  const [copied, setCopied] = useState(false);

  if (newSession) {
    return (
      <div className="unlock">
        <h2>Your workspace is ready!</h2>
        <p>Save your username somewhere safe. This is the only time you'll see it.</p>

        <label>
          Username
          <div className="username-row">
            <input readOnly value={newSession.userId ?? ""} />
            <button
              type="button"
              className="outline copy-button"
              aria-label={copied ? "Username copied" : "Copy username"}
              title={copied ? "Copied!" : "Copy username"}
              onClick={async () => {
                await navigator.clipboard.writeText(newSession.userId ?? "");
                setCopied(true);
              }}
            >
              {copied ? <Check size={17} /> : <Copy size={17} />}
            </button>
          </div>
        </label>

        <button
          type="button"
          className="primary"
          onClick={() => enter(newSession)}
        >
          Continue to workspace
          <ArrowRight size={17} />
        </button>
      </div>
    );
  }

  return (
    <form
      autoComplete="off"
      className="unlock"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (createMode && password !== confirmation) return warn("The passwords don’t match.");
        wait(true);
        warn("");
        try {
          const session = createMode ? await createVault(password, initial) : await unlock(userId, password);

          if(createMode) {
            setNewSession(session);
          } else {
            enter(session);
          }
        } catch (error) {
          warn((error as Error).message);
          wait(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        <h2>{createMode ? "Create your workspace" : "Login to workspace"}</h2>
        <p className="muted">
          {createMode ? "Enter your password and receive your username." : "Login with your username and password."}
        </p>
        {openMode && (
          <label>
            Username
            <input
              required
              autoComplete="off"
              placeholder="Enter your username"
              value={userId}
              onChange={(e) => { editUserId(e.target.value) }}
            />
          </label>
        )}
        <label>
          Password
          <input
            required
            autoComplete={createMode ? "new-password" : "current-password"}
            placeholder={createMode ? "12 characters or more" : "Enter your password"}
            type="password"
            value={password}
            onChange={(e) => editPassword(e.target.value)}
          />
        </label>
        {createMode && (
          <label>
            Confirm password
            <input
              required
              autoComplete="new-password"
              type="password"
              value={confirmation}
              onChange={(e) => repeat(e.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary">
          {busy
            ? "Logging in..."
            : createMode
              ? "Create new workspace" : "Login to workspace"}
          <ArrowRight size={17} />
        </button>
      </fieldset>
    </form>
  );
}

export function Gate({ enter: open }: { enter: (session: Session, card?: Listing) => void }) {
  const [preview, view] = useState<Listing>();
  const [chosen, select] = useState<Listing>();
  const [mode, setMode] = useState<GateMode>();

  const enter = (session: Session) => {
    window.scrollTo(0, 0);
    open(session, chosen);
  };
  
  return (
    <>
      <header>
        <div className="wrap nav">
          <a className="brand" href="../">
            <img src="../wordmark.svg" width="90" height="36" alt="Folio" />
          </a>
          <a className="end link" href="../">
            <ArrowLeft size={16} />
            Practice demo
          </a>
        </div>
      </header>
      <main className="wrap gate">
        <Gallery view={view} />
        {preview && (
          <PostingDialog
            key={preview.source}
            card={preview}
            close={() => view(undefined)}
            label="Use this job"
            prepare={async () => {
              select(preview);
              view(undefined);
              requestAnimationFrame(() =>
                document
                  .querySelector(".entrance input")
                  ?.parentElement?.scrollIntoView({ block: "center" }),
              );
            }}
          />
        )}
        <section className="panel surface entrance">
          {chosen && (
            <div className="queued">
              <strong>
                {chosen.company} · {chosen.title}
              </strong>
              Review after opening your workspace.
              <button aria-label="Remove selection" onClick={() => select(undefined)}>
                <X size={16} />
              </button>
            </div>
          )}
          {mode === undefined ? (
            <div className="entry-options" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <h2>Welcome to Folio</h2>

              <button type="button" className="primary" style={{ display: "flex", justifyContent: "center", alignItems: "center" }} onClick={() => setMode("create")}>
                Create a new workspace
                <ArrowRight size={17} />
              </button>

              <button type="button" className="outline" style={{ display: "flex", justifyContent: "center", alignItems: "center" }} onClick={() => setMode("open")}>
                Login to an existing workspace
                <ArrowRight size={17} />
              </button>
            </div>
          ) : (
            <>
              <button type="button" className="link" onClick={() => setMode(undefined)}>
                <ArrowLeft size={17} />
                Back
              </button>

              <Passphrase mode={mode} enter={enter} />
            </>
          )}
          <div className="trial">
            <button className="outline" onClick={() => enter(temporary())}>
              Try without saving
            </button>
            <small>Temporary sessions clear on refresh, close or 30 minutes of inactivity.</small>
          </div>
        </section>
      </main>
    </>
  );
}

export function Settings({
  session,
  state,
  enter,
  lock,
}: Open & { session: Session; state: State; lock: () => void }) {
  const [error, warn] = useState("");
  return (
    <section className="narrow">
      <h1>Workspace storage</h1>
      <div className="panel surface">
        {session.persistent ? (
          <>
            <h2>
              <LockKeyhole size={19} /> Encrypted in this browser
            </h2>
            <p>
              Save a backup before clearing site data or switching devices. You’ll need your
              password to restore the file in a browser without a saved workspace.
            </p>
            <button className="primary" onClick={() => session.download()}>
              <Download size={16} />
              Download encrypted backup
            </button>
            <h3 className="sub">Remove local data</h3>
            <p>
              Permanently delete your profile, examples, answers, jobs and history in this browser.
              Downloaded files and the practice demo are separate.
            </p>
            <button
              className="link remove"
              onClick={async () => {
                if (window.prompt("Type DELETE to permanently remove this workspace.") !== "DELETE")
                  return;
                try {
                  await session.erase();
                  lock();
                } catch (e) {
                  warn((e as Error).message);
                }
              }}
            >
              <Trash2 size={16} />
              Delete workspace
            </button>
          </>
        ) : (
          <>
            <p className="notice">
              You’re in a temporary session. Create a saved workspace to keep your jobs after closing
              this tab. An existing workspace cannot be overwritten.
            </p>
            <Passphrase mode="create" initial={state} enter={enter} />
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <p className="muted">
          Folio locks after 30 minutes of inactivity. Save edits before leaving. Use your own browser
          profile and protect any documents you copy or download.
        </p>
      </div>
    </section>
  );
}
