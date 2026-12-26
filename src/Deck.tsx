import { useRef, useState, type ReactNode, type PointerEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  MapPin,
  RotateCcw,
  Undo2,
  X,
  Check,
} from "lucide-react";
import "./deck.css";

export type Card = {
  id: string;
  title: string;
  company: string;
  location: string;
  details: string[];
  description: string;
  visual: number;
};

type Action = "pass" | "save" | "apply";
type Choice = { id: string; action: Action };
type Touch = { x: number; y: number; time: number; pointer: number };
type Props<T extends Card> = {
  cards: T[];
  isSaved: (card: T) => boolean;
  save: (card: T, on: boolean) => Promise<void> | void;
  apply: (card: T) => Promise<void> | void;
  emblem?: (card: T) => ReactNode;
  view?: (card: T) => void;
};

function Cover({ variant }: { variant: number }) {
  const city = variant % 2 === 0;
  return (
    <svg viewBox="0 0 520 180" preserveAspectRatio="xMaxYMax meet" className="scene" aria-hidden="true">
      <circle cx="351" cy="75" r="51" fill="var(--sun)" />
      <g fill="var(--mist)">
        <path d="M54 57q20-21 39-9 29-42 57-8 29-12 54 17Z" />
        <path d="M324 61q14-10 32-6 21-29 41-7 22-5 39 13Z" />
      </g>
      <path
        d="M0 177 96 107 135 122 228 60 291 106 332 90 361 110 440 64 520 103V180H0"
        fill="var(--ridge)"
      />
      <path d="M0 177Q110 132 206 127T386 136Q476 82 520 91V180H0" fill="var(--mid)" />
      {city ? (
        <g fill="var(--near)">
          {[
            [138, 45],
            [176, 68],
            [209, 39],
            [242, 61],
            [312, 73],
            [347, 53],
            [381, 88],
            [424, 54],
            [463, 101],
            [498, 68],
          ].map(([x, h], i) => (
            <g key={x} transform={`translate(${x} ${170 - h})`}>
              <path d={`M0 0h${i % 2 ? 32 : 27}v${h}H0Z`} />
              <path d={`M0 0h9v${h}H0Z`} fill="var(--mid)" />
              {Array.from({ length: Math.floor(h / 13) }, (_, k) => (
                <path
                  key={k}
                  d={`M14 ${k * 12 + 6}h8`}
                  stroke="var(--sun)"
                  strokeWidth={3}
                  opacity={k % 3 ? 0.7 : 0.25}
                />
              ))}
            </g>
          ))}
          <path d="M267 175 277 77 267 70 267 65 278 61 282 7 285 61 296 65 296 70 287 77 297 175Z" />
          <path d="M268 67H295" stroke="var(--sun)" strokeWidth="2" />
        </g>
      ) : (
        <>
          <path d="M0 170Q139 130 203 144Q279 143 356 116T520 102V180H0" fill="var(--near)" />
          <path d="M270 143Q376 130 315 151T354 180H400Q313 171 343 155T270 143" fill="var(--sun)" />
          <g fill="var(--inkArt)">
            {[
              [134, 37],
              [158, 55],
              [179, 28],
              [221, 55],
              [399, 62],
              [426, 115],
              [449, 81],
              [477, 142],
              [505, 112],
            ].map(([x, h]) => (
              <path
                key={x}
                transform={`translate(${x} 172) scale(${h / 100})`}
                d="M-5 0v-13h-19l11-19h-8l12-23h-6L0-100 15-55H9l12 23h-8l11 19H5V0Z"
              />
            ))}
          </g>
        </>
      )}
      <path d="M0 180Q123 146 198 155T368 169Q469 139 520 144V180Z" fill="var(--inkArt)" />
      <path
        d="M224 34q6-3 12 4 4-7 12-7m-45 20q5-3 10 3 3-6 11-6"
        fill="none"
        stroke="var(--near)"
        strokeWidth="2"
      />
    </svg>
  );
}

function direction(dx: number, dy: number, limit: number): Action | undefined {
  if (dy < -limit && -dy > Math.abs(dx)) return "apply";
  if (Math.abs(dx) > limit && Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "save" : "pass";
}

export function Deck<T extends Card>({ cards, save, apply, isSaved, emblem, view }: Props<T>) {
  const [choices, setChoices] = useState<Choice[]>([]);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [hint, label] = useState("");
  const gesture = useRef<Touch | null>(null);
  const face = useRef<HTMLElement>(null);
  const mutex = useRef(false);
  const excluded = new Set(choices.map((c) => c.id));
  const remaining = cards.filter((c) => !excluded.has(c.id) && !isSaved(c));
  const card = remaining[0];
  const last = choices.at(-1);
  const recent = cards.find((c) => c.id === last?.id);
  function reset() {
    gesture.current = null;
    label("");
    face.current?.removeAttribute("data-moving");
    face.current?.style.removeProperty("transform");
  }
  async function choose(action: Action) {
    if (!card || mutex.current) return;
    mutex.current = true;
    wait(true);
    warn("");
    const node = face.current;
    const refocus = node === document.activeElement;
    let motion: Animation | undefined;
    const to = {
      save: "translate(115%, -12%) rotate(12deg)",
      pass: "translate(-115%, -12%) rotate(-12deg)",
      apply: "translateY(-85%) scale(.95)",
    }[action];
    try {
      if (node && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        motion = node.animate(
          [
            { transform: getComputedStyle(node).transform, opacity: 1 },
            { transform: to, opacity: 0 },
          ],
          { duration: 230, fill: "forwards", easing: "cubic-bezier(.3,.05,.54,1)" },
        );
        await motion.finished;
      }
      reset();
      if (action === "apply") await apply(card);
      else {
        if (action === "save") await save(card, true);
        setChoices((items) => [...items, { id: card.id, action }]);
        if (refocus) requestAnimationFrame(() => face.current?.focus({ preventScroll: true }));
      }
    } catch (err) {
      warn((err as Error).message);
    } finally {
      motion?.cancel();
      mutex.current = false;
      wait(false);
    }
  }
  async function undo() {
    if (!last || !recent || mutex.current) return;
    mutex.current = true;
    wait(true);
    warn("");
    try {
      if (last.action === "save") await save(recent, false);
      setChoices((items) => items.slice(0, -1));
    } catch (err) {
      warn((err as Error).message);
    } finally {
      mutex.current = false;
      wait(false);
    }
  }
  function move(e: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    if (!start || e.pointerId !== start.pointer || !face.current) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    const action = direction(dx, dy, 25);
    label(action || "");
    face.current.dataset.moving = "true";
    face.current.style.transform = `translate3d(${dx}px,${Math.min(45, dy)}px,0) rotate(${dx / 22}deg)`;
  }
  function end(e: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    if (!start || e.pointerId !== start.pointer) return;
    const fast = e.timeStamp - start.time < 230;
    const action = direction(e.clientX - start.x, e.clientY - start.y, fast ? 50 : 82);
    gesture.current = null;
    if (action) void choose(action);
    else reset();
  }
  return (
    <section className="deck" aria-label="Swipe jobs" aria-busy={busy}>
      <div className="deckStage">
        {card ? (
          <>
            {remaining
              .slice(1, 3)
              .reverse()
              .map((c, i, a) => (
                <div
                  key={c.id}
                  aria-hidden="true"
                  className={`deckBack tone${c.visual % 4} depth${a.length - i}`}
                />
              ))}
            <article
              key={card.id}
              ref={face}
              className={`job swipeCard tone${card.visual % 4}`}
              tabIndex={0}
              aria-label={card.title + " at " + card.company}
              aria-keyshortcuts="ArrowLeft ArrowUp ArrowRight"
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || e.repeat || e.altKey || e.metaKey) return;
                const action = ({ ArrowUp: "apply", ArrowLeft: "pass", ArrowRight: "save" } as const)[
                  e.key as "ArrowUp" | "ArrowLeft" | "ArrowRight"
                ];
                if (action) {
                  e.preventDefault();
                  void choose(action);
                }
              }}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0 || busy || (e.target as Element).closest("button,a"))
                  return;
                gesture.current = {
                  x: e.clientX,
                  y: e.clientY,
                  pointer: e.pointerId,
                  time: e.timeStamp,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={reset}
              onLostPointerCapture={() => {
                if (gesture.current) reset();
              }}
            >
              <div className="coverScene">
                <Cover variant={card.visual} />
                <div className="companyMark">
                  {emblem ? emblem(card) : <span>{card.company[0]}</span>}
                  {card.company}
                </div>
              </div>
              <div className="swipeBody">
                <h2>{card.title}</h2>
                <div className="jobFacts">
                  <span>
                    <MapPin size={15} />
                    {card.location || "See posting"}
                  </span>
                  {card.details.filter(Boolean).map((v) => (
                    <span key={v}>{v}</span>
                  ))}
                </div>
                {card.description && <p>{card.description}</p>}
                {view && (
                  <button className="link" disabled={busy} onClick={() => view(card)}>
                    View role <ArrowRight size={15} />
                  </button>
                )}
              </div>
              {hint && (
                <div className={"gestureLabel " + hint}>
                  {hint === "pass" ? "Pass" : hint === "apply" ? "Apply" : "Save"}
                </div>
              )}
            </article>
          </>
        ) : (
          <div className="deckEnd">
            <Check />
            <h3>You’ve seen every role</h3>
            <p>Saved jobs stay in your list.</p>
            {choices.some((c) => c.action === "pass") && (
              <button
                className="outline"
                onClick={() => setChoices((prev) => prev.filter((c) => c.action !== "pass"))}
              >
                <RotateCcw size={16} />
                Revisit passed roles
              </button>
            )}
          </div>
        )}
      </div>
      {card && (
        <div className="decisions">
          <button disabled={busy} onClick={() => choose("pass")}>
            <X size={19} />
            Pass
          </button>
          <button className="raise" disabled={busy} onClick={() => choose("apply")}>
            <ArrowUp size={19} />
            Apply
          </button>
          <button aria-label={"Save " + card.title} disabled={busy} onClick={() => choose("save")}>
            <Bookmark size={18} />
            Save
          </button>
        </div>
      )}
      <div className="deckFoot" aria-live="polite">
        <span>{busy ? "Working…" : remaining.length + " left"}</span>
        {recent ? (
          <>
            <span className="decisionNote">
              {last?.action === "save" ? "Saved" : "Passed"} · {recent.company}
            </span>
            <button disabled={busy} className="link" onClick={undo}>
              <Undo2 size={15} />
              Undo
            </button>
          </>
        ) : (
          card && (
            <span className="swipeTip">
              <ArrowLeft />
              Pass · Swipe up to apply · Save
              <ArrowRight />
            </span>
          )
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
