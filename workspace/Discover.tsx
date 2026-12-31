  import { useState, useRef, useEffect } from "react";
  import { ArrowRight, BriefcaseBusiness, Search } from "lucide-react";
  import { Deck } from "../src/Deck";
  import { type Role, newJob, posting, readRole, stamp, type State } from "./workspace";

  import { collect, type Listing } from "./boards";
  import { Directory, CompanyBadge, Autocomplete, suggest } from "./Gallery";

  export function PostingDialog({
    label = "Prepare application",
    card,
    close,
    prepare,
  }: {
    label?: string;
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
          <h2>{listing?.title || card.title}</h2>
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
            {opening ? "Checking…" : label}
          </button>
        </footer>
      </dialog>
    );
  }
  export function Discover({
    initial,
    state,
    save,
    go,
  }: {
    initial?: Listing;
    state: State;
    save: (s: State) => Promise<boolean>;
    go: (path: string) => void;
  }) {
    const [preview, inspect] = useState<Listing | null>(initial ?? null);
    const [collapsed, collapse] = useState(false);
    const generation = useRef(0);
    const controller = useRef<AbortController | null>(null);
    const [sources, setSources] = useState<string[]>([]);
    const [checked, mark] = useState("");
    const [failed, report] = useState<string[]>([]);
    useEffect(
      () => () => {
        generation.current++;
        controller.current?.abort();
      },
      [],
    );
    
    const [input, edit] = useState(""),
      [cards, show] = useState<Listing[]>([]),
      [query, search] = useState(""),
      [error, warn] = useState(""),
      [busy, wait] = useState(false),
      [board, name] = useState("");
    async function load(value: string, refresh = false, term = "") {
      if (busy) return;
      const request = ++generation.current;
      controller.current = new AbortController();
      wait(true);
      warn("");
      report([]);
      edit(value);
      collapse(false);
      search(term);
      if (!refresh || value !== sources.join(", ")) {
        show([]);
        name("");
        setSources([]);
      }
      try {
        const { jobs, failures, checked, tokens } = await collect(
          value,
          refresh,
          controller.current.signal,
        );
        if (request !== generation.current) return;
        report(failures);
        show(jobs);
        setSources(tokens);
        mark(new Date(checked).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        collapse(jobs.length > 0);
        const count = tokens.length - failures.length;
        name(tokens.length === 1 ? tokens[0] : count + (count === 1 ? " board" : " boards"));
        if (!jobs.length) warn("No jobs on these boards right now. Try another employer.");
      } catch (e) {
        if (request === generation.current) warn((e as Error).message);
      } finally {
        if (request === generation.current) wait(false);
      }
    }
    const searches = state.searches ?? [];
    const currentSearch = searches.find(
      (s) => s.query === query.trim() && s.boards.join() === sources.join(),
    );
    function removeSearch(index: number) {
      return save({ ...state, searches: searches.filter((_, i) => i !== index) });
    }
    function saved(card: Listing) {
      return state.jobs.find(
        (j) => j.source === card.source || posting(j.source)?.link === card.source,
      );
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
    const terms = query.toLowerCase().trim().split(/\s+/);
    const matches = cards.filter((card) => {
      const text = [card.company, card.title, card.location, card.description].join(" ").toLowerCase();
      // Keep "internal tools" and "international" out of internship searches.
      return terms.every((term) =>
        /^(intern|internship)s?$/.test(term)
          ? /\bintern(ship)?s?\b/i.test(card.title)
          : text.includes(term),
      );
    });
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
            <h3>Choose a job board</h3>
            <Directory
              disabled={busy}
              initial={sources}
              onChoose={(tokens) => load(tokens.join(", "))}
            />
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
                  autoComplete="off"
                  placeholder="e.g. discord, airbnb"
                  value={input}
                  onChange={(e) => edit(e.target.value)}
                  onKeyDown={(e) => {
                      if (e.key !== "Tab" || e.shiftKey) return;
                      const first = suggest(input)[0];
                      if (!first) return;
                      e.preventDefault();
                      edit(first.filled);
                    }
                  }
                />
              </label>
              <Autocomplete value={input} onSelect={edit} />
            </form>
            {searches.length > 0 && (
              <div className="savedSearches">
                <h3>Saved searches</h3>
                {searches.map(({ boards, query }, i) => (
                  <div key={i}>
                    <button disabled={busy} onClick={() => load(boards.join(", "), true, query)}>
                      {query || "All roles"} · {boards.join(", ")}
                    </button>
                    <button
                      aria-label={"Delete saved search " + (i + 1)}
                      onClick={() => removeSearch(i)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            {error && <p role="alert">{error}</p>}
          </aside>
          <section className="browsing">
            {!!failed.length && (
              <p className="notice" role="status">
                Couldn’t load {failed.join(", ")}.{" "}
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => load(sources.join(", "), true, query)}
                >
                  Retry boards
                </button>
              </p>
            )}
            {board && cards.length > 0 && (
              <div className="searchBoard">
                <label>
                  Search {board} · {matches.length} {matches.length === 1 ? "role" : "roles"}
                  <input
                    type="search"
                    maxLength={150}
                    placeholder="Job title or location"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <div className="searchTools">
                  <span>Checked {checked}</span>
                  <button disabled={busy} onClick={() => load(sources.join(", "), true, query)}>
                    Refresh
                  </button>
                  <button
                    disabled={busy || !!currentSearch || searches.length >= 12}
                    onClick={() =>
                      save({
                        ...state,
                        searches: [{ boards: sources, query: query.trim() }, ...searches],
                      })
                    }
                  >
                    {currentSearch
                      ? "Search saved"
                      : searches.length >= 12
                        ? "12 searches saved"
                        : "Save search"}
                  </button>
                </div>
              </div>
            )}
            {matches.length ? (
              <Deck
                key={board + generation.current}
                cards={matches}
                emblem={(card) => <CompanyBadge {...card} />}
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
