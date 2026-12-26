import { useState } from "react";
import { empty, safeLink, posting, readRole, type Role } from "./workspace";
import { Field, Link, RoleFields } from "./fields";
export function Intake({ save, dirty }: { save: (r: Role) => void; dirty: () => void }) {
  const [r, set] = useState(empty),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [manual, mode] = useState(false);
  const board = posting(r.source);
  const ready = manual || r.feed;
  const update = (v: Role) => {
    dirty();
    set(v);
    warn("");
  };
  return (
    <form
      className="panel surface"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!safeLink(r.source)) return warn("Enter the public HTTPS link to an employer posting.");
        if (!ready) {
          if (!board) {
            mode(true);
            set({ ...r, apply: r.source });
            return;
          }
          wait(true);
          warn("");
          try {
            update(await readRole(r.source));
          } catch (err) {
            warn((err as Error).message);
          } finally {
            wait(false);
          }
          return;
        }
        if (!safeLink(r.apply) || ![r.company, r.title, r.requirements].every((v) => v.trim()))
          return warn("Check the application URL, employer, title and requirements.");
        save({ ...r, source: safeLink(r.source), apply: safeLink(r.apply) });
      }}
    >
      <h2>Where did you find the role?</h2>
      <Field
        label="Job posting URL"
        value={r.source}
        required
        type="url"
        placeholder="https://job-boards.greenhouse.io/company/jobs/123"
        readOnly={ready || busy}
        set={(v) => update({ ...r, source: v.trim() })}
      />
      <small>
        {board && !manual
          ? "Import only the public board name and job ID through Greenhouse. No profile fields are sent."
          : "For other sites, copy the job details and exact application link yourself. Folio won’t fetch these pages."}
      </small>
      {ready && (
        <>
          <div className="line">
            <Link to={r.source}>Check original</Link>
            <button
              type="button"
              className="link"
              onClick={() => {
                mode(false);
                update(empty);
              }}
            >
              Change source
            </button>
          </div>
          <RoleFields r={r} set={update} />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        {board && !ready && (
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => {
              mode(true);
              set({ ...r, apply: r.source });
              warn("");
            }}
          >
            Enter manually
          </button>
        )}
        <button className="primary" disabled={busy}>
          {busy
            ? "Checking…"
            : ready
              ? "Save job"
              : board
                ? "Import from Greenhouse"
                : "Enter job details"}
        </button>
      </div>
    </form>
  );
}
