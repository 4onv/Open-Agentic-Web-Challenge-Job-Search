import { useState } from "react";
import {
  Plus,
  ChevronRight,
  BriefcaseBusiness,
  ShieldCheck,
  UserRound,
  NotebookText,
  Layers3,
} from "lucide-react";
import { SymbolMark } from "./Gallery";
import { statuses, displayTime, type State } from "./workspace";
export function Dashboard({ state, go }: { state: State; go: (v: string) => void }) {
  const [filter, select] = useState("All"),
    [query, search] = useState("");
  const shown = state.jobs.filter(
    (j) =>
      (filter === "All" || j.status === filter) &&
      (j.company + " " + j.title + " " + j.location)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <section className="hero">
        <div className="stackPrint" aria-hidden="true">
          {["Stripe", "Discord", "Figma"].map((c) => (
            <span key={c}>
              <SymbolMark name={c} />
            </span>
          ))}
        </div>
        <h1>
          {state.profile.name ? "Welcome, " : "Your "}
          <em>{state.profile.name.trim().split(/\s+/)[0] || "job search"}</em>
        </h1>
        <p>
          {state.jobs.length
            ? state.jobs.filter((j) => j.status === "Preparing").length +
              " in preparation · " +
              state.jobs.filter((j) => j.status === "Interview").length +
              " interviewing"
            : "Save a posting and prepare your first application."}
        </p>
        <button className="primary" onClick={() => go("add")}>
          <Plus size={18} />
          Add job
        </button>
        <button className="walk" onClick={() => go("discover")}>
          Discover jobs <ChevronRight size={16} />
        </button>
        <button className="walk profileWalk" onClick={() => go("profile")}>
          {state.profile.name ? "Edit profile" : "Set up profile"}
          <ChevronRight size={16} />
        </button>
      </section>
      <div className="layout">
        <section>
          <h2>Application tracker</h2>
          {state.jobs.length > 0 && (
            <div className="filters">
              <input
                aria-label="Find a job"
                placeholder="Search job, employer or location"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label="Status filter"
                value={filter}
                onChange={(e) => select(e.target.value)}
              >
                {["All", ...statuses].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          )}
          {!shown.length && (
            <div className="panel empty">
              <BriefcaseBusiness />
              <h3>{state.jobs.length ? "No matching jobs" : "Start with a job link"}</h3>
              <p>
                {state.jobs.length
                  ? "Try a different status or keyword."
                  : "Import from Greenhouse or enter another employer’s job details."}
              </p>
              <button
                className="outline"
                onClick={() => {
                  if (state.jobs.length) {
                    select("All");
                    search("");
                  } else go("add");
                }}
              >
                {state.jobs.length ? "Clear filters" : "Add your first job"}
              </button>
            </div>
          )}
          {shown.map((j) => (
            <button className="panel tracking" key={j.id} onClick={() => go(j.id)}>
              <span className="initial">{j.company.slice(0, 1)}</span>
              <span className="joblabel">
                {j.title}
                <small>{[j.company, j.location].filter(Boolean).join(" · ")}</small>
                <small>
                  {j.answers.length > 0 &&
                    (j.answers.length === 1 ? "1 answer · " : j.answers.length + " answers · ")}
                  {j.deadline ? "Due " + j.deadline + " · " : ""}Updated{" "}
                  {displayTime(j.events[0].time)}
                </small>
              </span>
              <span className="mode">{j.status}</span>
              <ChevronRight size={17} />
            </button>
          ))}
        </section>
        <aside>
          <h2>Application kit</h2>
          <div className="panel kit">
            <button onClick={() => go("profile")}>
              <span className="tile">
                <UserRound />
              </span>
              <span>
                Profile & résumé
                <small>{state.profile.name || "Add your details"}</small>
              </span>
              <ChevronRight />
            </button>
            <button onClick={() => go("library")}>
              <span className="tile iris">
                <Layers3 />
              </span>
              <span>
                Experience library
                <small>
                  {state.facts?.length
                    ? state.facts.length + " confirmed examples"
                    : "Build answers from your projects"}
                </small>
              </span>
              <ChevronRight />
            </button>
            <button onClick={() => go("bank")}>
              <span className="tile beige">
                <NotebookText />
              </span>
              <span>
                Answer bank<small>{state.bank.length} saved</small>
              </span>
              <ChevronRight />
            </button>
            <div className="hint">
              <ShieldCheck />
              Save edits before the 30-minute idle lock. You submit on the employer’s site.
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
