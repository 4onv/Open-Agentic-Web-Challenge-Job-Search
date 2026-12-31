  import { useState, useRef, useEffect } from "react";
  import { ArrowRight, ArrowUpRight, Pause, Play, Grid2X2, Check, X } from "lucide-react";
  import featured from "./featured.json";
  import { boardLimit, sourceFor, type Listing } from "./boards";
  import "./gallery.css"

  const careers: Record<string, string> = {
    LinkedIn: "https://careers.linkedin.com/",
    Mango: "https://jobs.mango.com/en/work",
    Google: "https://www.google.com/about/careers/applications/jobs/results/",
    Apple: "https://jobs.apple.com/en-us/search",
    Microsoft: "https://careers.microsoft.com/",
    Amazon: "https://www.amazon.jobs/en/search",
    Meta: "https://www.metacareers.com/jobsearch/",
    Netflix: "https://jobs.netflix.com/",
    NVIDIA: "https://www.nvidia.com/en-us/about-nvidia/careers/",
    Tesla: "https://www.tesla.com/careers/search",
    Adobe: "https://www.adobe.com/careers.html",
    Spotify: "https://www.lifeatspotify.com/jobs",
    Salesforce: "https://careers.salesforce.com/en/jobs/",
  };
  const { roles, date } = featured;
  const featuredDate = new Date(date + "T12:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  // One continuous revolution. The directory below is the stable interaction target.
  const exhibition = [
    ["LinkedIn", "#0867bf", "#fff"],
    ["Mango", "#19171c", "#fdf7e9"],
    ["Microsoft", "#e1d8ff", "#16141b"],
    ["Amazon", "#ffad39", "#201d26"],
    ["Meta", "#1269ed", "#fff"],
    ["Netflix", "#1e151a", "#ff283c"],
    ["Figma", "#ff7052", "#211524"],
    ["MongoDB", "#023b36", "#8af1a8"],
    ["NVIDIA", "#b9ec54", "#15181c"],
    ["Stripe", "#635bff", "#fff"],
    ["Tesla", "#cc0825", "#fff"],
    ["Spotify", "#2ce77a", "#121414"],
    ["Adobe", "#fc4239", "#fff"],
    ["Salesforce", "#bfe8ff", "#10374b"],
    ["Apple", "#222127", "#fff"],
    ["Google", "#fff", "#346be5"],
  ];
  function listing(index: number): Listing {
    const { company, title, place, id } = roles[index],
      source = sourceFor(company.toLowerCase(), id);
    return {
      company,
      title,
      id: source,
      source,
      location: place,
      description: "",
      details: [],
      visual: index % 4,
    };
  }

  export function SymbolMark({ name }: { name: string }) {
    if (name === "Mango")
      return (
        <span className="mangoMark" aria-hidden="true">
          M
        </span>
      );
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
        <use href={"../companies.svg#" + name.toLowerCase()} />
      </svg>
    );
  }
  export function CompanyBadge({ source, company }: Listing) {
    const token = new URL(source).pathname.split("/")[1];
    const known = roles.some((role) => role.company.toLowerCase() === token);
    return <span>{known ? <SymbolMark name={token} /> : company[0]}</span>;
  }
  function External({ name }: { name: string }) {
    return (
      <a
        href={careers[name]}
        target="_blank"
        rel="noopener noreferrer"
        title={name + " careers ↗"}
        aria-label={name + " careers (opens new tab)"}
      >
        <SymbolMark name={name} />
        {name}
        <ArrowUpRight size={15} />
      </a>
    );
  }

  type DirectoryProps = {
    onChoose: (tokens: string[]) => void;
    initial?: string[];
    single?: boolean;
    disabled?: boolean;
  };
  export function Directory({ onChoose, initial = [], single, disabled }: DirectoryProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [chosen, pick] = useState<string[]>([]);
    const [query, filter] = useState("");
    const matches = (name: string) => name.toLowerCase().includes(query.trim().toLowerCase());
    const boards = roles.filter((r) => matches(r.company)),
      sites = Object.keys(careers).filter(matches);
    function useBoards(names: string[]) {
      dialog.current?.close();
      onChoose(names);
    }
    return (
      <>
        <button
          className="link directoryOpen"
          disabled={disabled}
          onClick={() => {
            pick(initial);
            filter("");
            dialog.current?.showModal();
          }}
        >
          <Grid2X2 size={15} />
          All {roles.length + Object.keys(careers).length} companies
        </button>
        <dialog className="directory" aria-label="Companies" ref={dialog}>
          <div className="dialogHead">
            <h2>Companies</h2>
            <button
              className="circle"
              aria-label="Close companies"
              onClick={() => dialog.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <input
            type="search"
            placeholder="Find a company"
            aria-label="Find a company"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
          {!boards.length && !sites.length && <p>No matches. Try another company.</p>}
          {!!boards.length && (
            <>
              <h3>
                {single
                  ? "Featured jobs · " + featuredDate
                  : "Choose up to " + boardLimit + " job boards"}
              </h3>
              <div className="companies">
                {boards.map(({ company }) => {
                  const token = company.toLowerCase(),
                    active = chosen.includes(token);
                  return (
                    <button
                      key={company}
                      aria-pressed={single ? undefined : active}
                      disabled={!single && !active && chosen.length >= boardLimit}
                      onClick={() => {
                        if (single) useBoards([token]);
                        else pick(active ? chosen.filter((c) => c !== token) : [...chosen, token]);
                      }}
                    >
                      <SymbolMark name={company} />
                      {company}
                      {active && <Check size={15} />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {!!sites.length && (
            <>
              <h3>Official careers pages ↗</h3>
              <div className="companies">
                {sites.map((name) => (
                  <External key={name} name={name} />
                ))}
              </div>
            </>
          )}
          {!single && (
            <footer>
              <button className="link" onClick={() => pick([])}>
                Clear
              </button>
              <button className="primary" disabled={!chosen.length} onClick={() => useBoards(chosen)}>
                Load {chosen.length || ""} {chosen.length === 1 ? "board" : "boards"}{" "}
                <ArrowRight size={16} />
              </button>
            </footer>
          )}
        </dialog>
      </>
    );
  }

  function CompanyRing() {
    const [playing, play] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
    useEffect(() => {
      const preference = matchMedia("(prefers-reduced-motion: reduce)");
      const change = () => play(!preference.matches);
      preference.addEventListener("change", change);
      return () => preference.removeEventListener("change", change);
    }, []);
    return (
      <>
        <div className="showroom" aria-hidden="true">
          <div className="spindle">
            <div className="orbit" style={{ animationPlayState: playing ? "running" : "paused" }}>
              {exhibition.map(([name, background, color], i) => (
                <div
                  className="plaque"
                  key={name}
                  style={{
                    backgroundColor: background,
                    color,
                    transform:
                      "rotateY(" + (i * 360) / exhibition.length + "deg) translateZ(var(--radius))",
                  }}
                >
                  {name === "Mango" ? <strong>MANGO</strong> : <SymbolMark name={name} />}
                  <span>{name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <button
          className="play"
          onClick={() => play(!playing)}
          aria-label={playing ? "Pause gallery" : "Play gallery"}
        >
          {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
        </button>
      </>
    );
  }
  export function Gallery({ view }: { view: (card: Listing) => void }) {
    return (
      <section aria-label="Company gallery" className="gallery">
        <h1>
          Find your <em>next role.</em>
        </h1>
        <CompanyRing />
        <p>Explore openings, tailor your résumé and track applications in one place.</p>
        <Directory
          single
          onChoose={([token]) => {
            const index = roles.findIndex((r) => r.company.toLowerCase() === token);
            if (index >= 0) view(listing(index));
          }}
        />
      </section>
    );
  }
  
  export function suggest(value: string) {
    const parts = value.split(",").map((part) => part.trim());
    const term = (parts.pop() ?? "").toLowerCase();

    return roles
      .map((role) => role.company)
      .filter((company) => {
        const token = company.toLowerCase();
        return term && token !== term && token.includes(term) && !parts.includes(token);
      })
      .map((company) => ({ company, filled: [...parts, company.toLowerCase()].join(", ") }));
  }

  export function Autocomplete({ value, onSelect }: { value: string; onSelect: (value: string) => void }) {
    const suggestions = suggest(value);
    if (suggestions.length === 0) return null;

    return (
      <ul className="autocomplete">
        {suggestions.map(({ company, filled }) => (
          <li key={company}>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onSelect(filled)}>
              {company}
            </button>
          </li>
        ))}
      </ul>
    );
  }
