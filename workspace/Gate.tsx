import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, LockKeyhole, Download, Trash2, Upload, X } from "lucide-react";
import { Gallery } from "./Gallery";
import { PostingDialog } from "./Discover";
import type { Listing } from "./boards";
import { createVault, savedHere, temporary, unlock, type Session, generateCredentials, credentialsToUserId, userIdToCredentials } from "./vault";
import type { State } from "./workspace";
import "./gate.css";

type Open = { enter: (s: Session) => void };

function Passphrase({ exists, enter, initial }: { exists: boolean; initial?: State } & Open) {
  const [password, edit] = useState(""),
    [confirmation, repeat] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);

  const [restore, choose] = useState(false),
    [file, select] = useState<File>();

  const fresh = !restore && !exists;

  return (
    <form
      autoComplete="off"
      className="unlock"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (fresh && password !== confirmation) return warn("The passphrases don’t match.");
        if (restore && !file) return warn("Select your .folio backup.");
        wait(true);
        warn("");
        try {
          const session = fresh ? await createVault(password, initial) : await unlock(password, file);
          enter(session);
        } catch (error) {
          warn((error as Error).message);
          wait(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        <h2>{fresh ? "Create your workspace" : restore ? "Restore a backup" : "Welcome back"}</h2>
        <p className="muted">
          {fresh
            ? "Keep your résumé, answers and tracker encrypted in this browser. There’s no passphrase reset."
            : restore
              ? "Use the passphrase you chose when creating this backup."
              : "Unlock the workspace saved in this browser."}
        </p>
        {restore && (
          <label className="upload">
            <Upload size={16} />
            {file?.name || "Select .folio file"}
            <input type="file" accept=".folio" onChange={(e) => select(e.target.files?.[0])} />
          </label>
        )}
        <label>
          Passphrase
          <input
            required
            autoComplete={fresh ? "new-password" : "current-password"}
            placeholder={fresh ? "12 characters or more" : "Enter your passphrase"}
            type="password"
            value={password}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        {fresh && (
          <label>
            Confirm passphrase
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
            ? "Opening…"
            : fresh
              ? "Create workspace"
              : restore
                ? "Restore workspace"
                : "Unlock workspace"}
          <ArrowRight size={17} />
        </button>
        {!exists && !initial && (
          <button
            type="button"
            className="link"
            onClick={() => {
              warn("");
              choose(!restore);
              select(undefined);
              edit("");
              repeat("");
            }}
          >
            {restore ? "Create a new workspace" : "Restore from backup"}
          </button>
        )}
      </fieldset>
    </form>
  );
}

export function Gate({ enter: open }: { enter: (session: Session, card?: Listing) => void }) {
  const [preview, view] = useState<Listing>();
  const [chosen, select] = useState<Listing>();

  const enter = (session: Session) => {
    window.scrollTo(0, 0);
    open(session, chosen);
  };
  
  const [exists, found] = useState<boolean>();
  const [error, warn] = useState("");
  useEffect(() => {
    savedHere()
      .then(found)
      .catch(() =>
        warn(
          "Couldn’t open browser storage. Check your site data permissions or try a temporary session.",
        ),
      );
  }, []);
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
          <div className="device">
            <LockKeyhole size={15} /> Private on this device
          </div>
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
          {error ? (
            <p role="alert">{error}</p>
          ) : exists === undefined ? (
            <p role="status">Checking this browser…</p>
          ) : (
            <Passphrase exists={exists} enter={enter} />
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
              passphrase to restore the file in a browser without a saved workspace.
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
            <Passphrase exists={false} initial={state} enter={enter} />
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
