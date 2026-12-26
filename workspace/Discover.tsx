import { useState, useRef, useEffect } from "react";
import { ArrowRight, BriefcaseBusiness, Search } from "lucide-react";
import { Deck, type Card } from "../src/Deck";
import { type Role, newJob, posting, readRole, stamp, type State } from "./workspace";

type Listing = Card & { source: string };
type FeedJob = {
  id: number;
  title: string;
  location?: { name: string };
  company_name?: string;
  updated_at?: string;
};

function boardName(value: string) {
  const input = value.trim();
  const path = input.match(/^https:\/\/(?:job-)?boards\.greenhouse\.io\/([\w-]+)(?:[/?#]|$)/i);
  const token = path?.[1] || input;
  if (!/^[\w-]{1,80}$/.test(token))
    throw Error("Enter the board name or a Greenhouse board URL. For other sites, use Add job.");
  return token;
}

async function fetchBoard(value: string): Promise<Listing[]> {
  const token = boardName(value);
  const res = await fetch("https://boards-api.greenhouse.io/v1/boards/" + token + "/jobs", {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok)
    throw Error(
      res.status === 404
        ? "Board not found. Check its Greenhouse address."
        : "The board is unavailable. Try again later.",
    );
  const { jobs } = await res.json();
  if (!Array.isArray(jobs)) throw Error("Could not read the job board.");
  return jobs
    .filter((j) => Number.isSafeInteger(j.id) && typeof j.title === "string")
    .map((job: FeedJob, i) => {
      const source = "https://job-boards.greenhouse.io/" + token + "/jobs/" + job.id;
      const locations = (job.location?.name || "").split(/\s+[•;]\s+/);
      const updated = Date.parse(job.updated_at || "");
      const details = Number.isFinite(updated)
        ? [
            "Updated " +
              new Date(updated).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
          ]
        : [];
      return {
        id: source,
        source,
        title: job.title,
        company: job.company_name || token,
        location:
          locations.slice(0, 2).join(" · ") +
          (locations.length > 2 ? " +" + (locations.length - 2) : ""),
        description: locations.length > 2 ? locations.slice(2).join(" · ") : "",
        details,
        visual: i % 4,
      };
    });
}

function PostingDialog({
  card,
  close,
  prepare,
}: {
  card: Listing;
  close: () => void;
  prepare: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [listing, set] = useState<Role>();
  const [error, warn] = useState("");
  const [opening, wait] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    let active = true;
    readRole(card.source)
      .then((role) => {
        if (active) set(role);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
      el.close();
    };
  }, [card]);
  return (
    <dialog ref={dialog} className="posting" aria-label="Posting details" onCancel={close}>
      <div className="dialogHead">
        <h2>{card.title}</h2>
        <button className="link" onClick={close}>
          Close
        </button>
      </div>
      <p>
        {card.company} · {listing?.location || card.location}
      </p>
      {error && <p role="alert">{error}</p>}
      {listing ? (
        <pre>{listing.requirements}</pre>
      ) : (
        !error && <p role="status">Reading the public posting…</p>
      )}
      <footer>
        <a href={card.source} className="link" target="_blank" rel="noopener noreferrer">
          Original posting
        </a>
        <button
          className="primary"
          disabled={!listing || opening}
          onClick={async () => {
            wait(true);
            try {
              await prepare();
            } catch (e) {
              warn((e as Error).message);
              wait(false);
            }
          }}
        >
          {opening ? "Checking…" : "Prepare application"}
        </button>
      </footer>
    </dialog>
  );
}
export function Discover({
  state,
  save,
  go,
}: {
  state: State;
  save: (s: State) => Promise<boolean>;
  go: (path: string) => void;
}) {
  const [preview, inspect] = useState<Listing | null>(null);
  const [collapsed, collapse] = useState(false);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const [input, edit] = useState(""),
    [cards, show] = useState<Listing[]>([]),
    [query, search] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [board, name] = useState("");
  async function load(value: string) {
    if (busy) return;
    generation.current++;
    wait(true);
    warn("");
    edit(value);
    show([]);
    name("");
    try {
      const jobs = await fetchBoard(value);
      show(jobs);
      collapse(jobs.length > 0);
      name(boardName(value));
      search("");
      if (!jobs.length) warn("No jobs on this board right now. Try another employer.");
    } catch (e) {
      warn(
        e instanceof TypeError || e instanceof DOMException
          ? "Connection failed. Retry or add a job manually."
          : (e as Error).message,
      );
    } finally {
      wait(false);
    }
  }
  function saved(card: Listing) {
    return state.jobs.find((j) => j.source === card.source || posting(j.source)?.link === card.source);
  }
  async function choose(card: Listing, action: "save" | "apply" | "undo") {
    const version = generation.current;
    const match = saved(card);
    if (action === "undo") {
      if (match?.status !== "Shortlisted" || match.events.length !== 2)
        throw Error("The job has changed. Review it in your tracker.");
      if (!(await save({ ...state, jobs: state.jobs.filter((j) => j !== match) })))
        throw Error("Could not undo this save.");
      return;
    }
    if (match) {
      go(match.id);
      return;
    }
    const role = await readRole(card.source);
    if (version !== generation.current) return;
    const job = newJob(role, state.profile);
    const next =
      action === "apply" ? job : stamp({ ...job, status: "Shortlisted" }, "Saved to shortlist");
    if (!(await save({ ...state, jobs: [next, ...state.jobs] })))
      throw Error("Could not store this role. Try again.");
    if (action === "apply") go(job.id);
  }
  const matches = cards.filter((c) =>
    (c.title + " " + c.location + " " + c.description)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <section className="roleTitle">
        <h1>
          Discover <em>jobs</em>
        </h1>
        <button className="outline" onClick={() => go("add")}>
          Add job by URL <ArrowRight size={15} />
        </button>
      </section>
      {preview && (
        <PostingDialog
          card={preview}
          close={() => inspect(null)}
          prepare={() => choose(preview, "apply")}
        />
      )}
      <div className={"layout discovery" + (collapsed ? " collapsed" : "")}>
        {collapsed && (
          <button className="changeBoard link" onClick={() => collapse(false)}>
            Change board <ArrowRight size={14} />
          </button>
        )}
        <aside className="panel surface">
          <h2>Choose a job board</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(input);
            }}
          >
            <label>
              Greenhouse board name or URL
              <input
                required
                placeholder="e.g. figma"
                value={input}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy}>
              <Search size={16} />
              {busy ? "Loading…" : "Load jobs"}
            </button>
          </form>
          <div className="chips">
            {["Figma", "Cloudflare", "Duolingo"].map((company) => (
              <button disabled={busy} key={company} onClick={() => load(company.toLowerCase())}>
                {company}
              </button>
            ))}
          </div>
          <p className="muted">
            Greenhouse receives the public board name and job ID. Searches within the results stay in
            this tab.
          </p>
          {error && <p role="alert">{error}</p>}
        </aside>
        <section className="browsing">
          {board && cards.length > 0 && (
            <div className="searchBoard">
              <label>
                Search {board} · {matches.length} roles
                <input
                  type="search"
                  placeholder="Job title or location"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            </div>
          )}
          {matches.length ? (
            <Deck
              key={board}
              cards={matches}
              view={inspect}
              isSaved={(c) => !!saved(c)}
              apply={(c) => choose(c, "apply")}
              save={(c, on) => choose(c, on ? "save" : "undo")}
            />
          ) : (
            <div className="panel empty">
              <BriefcaseBusiness />
              <h3>
                {busy
                  ? "Checking the board…"
                  : query && board
                    ? "No matching jobs"
                    : "Start with an employer"}
              </h3>
              <p>
                {query && board
                  ? "Try a different title or location."
                  : "Swipe left to pass, right to save or up to prepare an application. You always submit on the employer’s site."}
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
