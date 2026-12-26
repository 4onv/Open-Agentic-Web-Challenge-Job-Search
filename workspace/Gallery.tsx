import { useState, useRef, useEffect, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play, Grid2X2, Check, X } from "lucide-react";
import featured from "./featured.json";
import { boardLimit, sourceFor, type Listing } from "./boards";

const careers: Record<string, string> = {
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
const inks: Record<string, string> = {
  Figma: "#ff5832",
  Stripe: "#635bff",
  Airbnb: "#ffb8c9",
  Discord: "#5752e1",
  Vercel: "#202123",
  Duolingo: "#b7ec49",
  Cloudflare: "#ffac3d",
  Reddit: "#fc5424",
  Pinterest: "#c50021",
  Lyft: "#ff9cde",
  Dropbox: "#1255f5",
  Twilio: "#d31a3a",
  Roblox: "#222125",
  Datadog: "#6635a0",
  Elastic: "#ffd746",
  GitLab: "#ff875c",
  Coinbase: "#174ee5",
  Brex: "#ff9067",
  Databricks: "#ff5841",
  Asana: "#ffb2a5",
  Instacart: "#c8f77c",
  MongoDB: "#06352d",
  Twitch: "#8140eb",
};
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
function External({ name, compact = false }: { name: string; compact?: boolean }) {
  return (
    <a
      href={careers[name]}
      target="_blank"
      rel="noopener noreferrer"
      title={name + " careers ↗"}
      aria-label={name + " careers (opens new tab)"}
    >
      <SymbolMark name={name} />
      {!compact && (
        <>
          {name}
          <ArrowUpRight size={15} />
        </>
      )}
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

const two = (n: number) => String(n).padStart(2, "0");
const wrap = (n: number) => ((n % roles.length) + roles.length) % roles.length;
export function Gallery({ view }: { view: (card: Listing) => void }) {
  const [position, set] = useState(0);
  const [play, animate] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hover, pause] = useState(false);
  const [dx, drag] = useState(0);
  const start = useRef<number | null>(null),
    moved = useRef(false);
  const current = wrap(position),
    role = roles[current];
  function step(direction: number) {
    animate(false);
    set((p) => p + direction);
  }
  useEffect(() => {
    if (!play || hover) return;
    const timer = setInterval(() => {
      if (!document.hidden) set((p) => p + 1);
    }, 5400);
    return () => clearInterval(timer);
  }, [play, hover]);
  return (
    <section
      aria-label="Featured jobs"
      aria-roledescription="carousel"
      className="gallery"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") pause(true);
      }}
      onPointerLeave={() => pause(false)}
      onFocus={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && !(e.target as Element).closest(".play"))
          animate(false);
      }}
      onKeyDown={(e) => {
        if ((e.target as Element).closest("dialog")) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <h1>
        Find your <em>next role.</em>
      </h1>
      <div
        className="covers"
        data-moving={!!dx}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          animate(false);
          start.current = e.clientX;
          moved.current = false;
          (e.target as Element).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary || start.current === null) return;
          const distance = e.clientX - start.current;
          if (Math.abs(distance) > 6) moved.current = true;
          if (moved.current) drag(Math.max(-140, Math.min(140, distance)));
        }}
        onPointerUp={(e) => {
          if (start.current === null || !e.isPrimary) return;
          const distance = e.clientX - start.current;
          if (Math.abs(distance) > 32) step(distance < 0 ? 1 : -1);
          start.current = null;
          drag(0);
        }}
        onPointerCancel={() => {
          start.current = null;
          drag(0);
        }}
      >
        {[-3, -2, -1, 0, 1, 2, 3].map((offset) => {
          const index = wrap(position + offset),
            { company } = roles[index];
          const magnitude = Math.abs(offset),
            side = Math.sign(offset);
          const style = {
            backgroundColor: inks[company],
            color: [
              "Stripe",
              "Discord",
              "Vercel",
              "Pinterest",
              "Dropbox",
              "Twilio",
              "Roblox",
              "Datadog",
              "Coinbase",
              "MongoDB",
              "Twitch",
            ].includes(company)
              ? "white"
              : "#191819",
            transform:
              "translateX(calc(" +
              side * [0, 54, 92, 96][magnitude] +
              "% + " +
              dx * 0.6 +
              "px)) translateY(" +
              [0, 5, 11, 13][magnitude] +
              "%) rotate(" +
              (side * [0, 10, 19, 25][magnitude] + dx / 18) +
              "deg) rotateY(" +
              -side * 12 +
              "deg) scale(" +
              [1, 0.916, 0.81, 0.55][magnitude] +
              ")",
            zIndex: 4 - magnitude,
            opacity: magnitude === 3 ? 0 : 1,
          } as CSSProperties;
          return (
            <button
              key={company}
              className="album"
              style={style}
              tabIndex={-1}
              disabled={magnitude === 3}
              onClick={() => {
                if (!moved.current) offset ? step(offset) : view(listing(index));
              }}
            >
              <span>
                {company}
                <ArrowUpRight size={17} />
              </span>
              <SymbolMark name={company} />
              <span aria-hidden="true">
                FOLIO
                <small>
                  {two(index + 1)} / {roles.length}
                </small>
              </span>
            </button>
          );
        })}
      </div>
      <div className="jog">
        <button className="circle" aria-label="Previous job" onClick={() => step(-1)}>
          <ArrowLeft size={20} />
        </button>
        <div aria-live={play ? "off" : "polite"}>
          <button
            className="caption"
            onClick={() => {
              animate(false);
              view(listing(current));
            }}
          >
            {role.title} <ArrowUpRight size={17} />
          </button>
          <p>
            {role.company} · {role.place || "See posting"}
          </p>
        </div>
        <button className="circle" aria-label="Next job" onClick={() => step(1)}>
          <ArrowRight size={20} />
        </button>
      </div>
      <div className="edition">
        <button
          className="play"
          aria-label={play ? "Pause gallery" : "Play gallery"}
          onClick={() => {
            pause(false);
            animate(!play);
          }}
        >
          {play ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
        </button>
        Picks · {featuredDate}
        <Directory
          single
          onChoose={([token]) => {
            set(roles.findIndex((r) => r.company.toLowerCase() === token));
            animate(false);
          }}
        />
      </div>
      <div className="outbound">
        <span>
          Careers <ArrowUpRight size={13} />
        </span>
        {Object.keys(careers)
          .slice(0, 7)
          .map((name) => (
            <External key={name} name={name} compact />
          ))}
      </div>
    </section>
  );
}
