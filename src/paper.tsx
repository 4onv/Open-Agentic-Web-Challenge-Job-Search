import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  LockKeyhole,
  Send,
  FileText,
} from "lucide-react";
import type { Job, Receipt, Answers } from "./runtime";
import type { Draft, State } from "./model";

export function Flight() {
  return (
    <svg
      viewBox="0 0 480 195"
      className="flight"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wing" x1="0%" x2="75%" y1="0%" y2="90%">
          <stop stopColor="#fff" />
          <stop offset=".66" stopColor="#fffef7" />
          <stop offset="1" stopColor="#ede9d9" />
        </linearGradient>
        <linearGradient id="crease" x2="1" y2=".3">
          <stop stopColor="#a1baac" />
          <stop offset="1" stopColor="#eff1df" />
        </linearGradient>
        <linearGradient id="belly" x2="1" y2=".4">
          <stop stopColor="#4c7464" />
          <stop offset="1" stopColor="#c7d7c6" />
        </linearGradient>
      </defs>
      <path
        d="M8 155C90 116 162 172 195 110C226 51 140 62 166 109C190 150 267 126 332 81"
        stroke="#21563d"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeDasharray="5 7"
        className="contrail"
      />
      <g className="fold" strokeLinejoin="round" strokeWidth=".9">
        <path d="M284 52 456 14 341 85Z" fill="url(#wing)" stroke="#d7ddcb" />
        <path
          d="M337 79 456 14 316 127Z"
          fill="url(#crease)"
          stroke="#96b3a1"
        />
        <path d="M354 90 316 127 456 14Z" fill="url(#belly)" stroke="#628a78" />
        <path d="M346 89 456 14 385 142Z" fill="url(#wing)" stroke="#dae1d5" />
        <path d="M287 53 455 14 345 89" stroke="white" />
      </g>
    </svg>
  );
}

export function Packet({
  job,
  draft,
  receipt,
  step,
}: {
  job: Job;
  draft?: Draft;
  receipt?: Receipt;
  step: string;
}) {
  const a: Answers = receipt?.answers ?? draft?.answers ?? {};
  const ready = Object.values(a).filter((v) => v.trim()).length;
  const total = draft?.form.fields.length || 4;
  const blank = step === "details";
  return (
    <aside
      className={"studio " + step + " " + job.id}
      aria-label="Live application preview"
    >
      <div className="studioHeading">
        {blank
          ? "Application preview"
          : receipt
            ? "Employer copy"
            : step === "review"
              ? "Ready to send"
              : "Live preview"}
      </div>
      <div className="stack">
        <div className="cover" />
        <div className="pageBack" />
        <div className="sheet">
          <div className="paperHeader">
            <span>{job.company}</span>
            <span>{job.term}</span>
          </div>
          <h3>{job.title}</h3>
          <div className="paperLine" />
          <small>Applicant</small>
          {a.name ? <strong>{a.name}</strong> : <i />}
          {a.email ? <div>{a.email}</div> : <i />}
          <small>Project</small>
          {a.project ? <strong>{a.project}</strong> : <i />}
          <small>Personal contribution</small>
          {a.contribution ? (
            <div>{a.contribution}</div>
          ) : blank ? (
            <>
              <i />
              <i />
              <i />
            </>
          ) : (
            <span className="missing">Your answer goes here</span>
          )}
          {"portfolio" in a && (
            <>
              <small>Portfolio</small>
              {a.portfolio || "Link required"}
            </>
          )}
          {receipt && (
            <span className="stamp">
              Received
              <br />
              {receipt.code}
            </span>
          )}
        </div>
      </div>
      <div className="studioCaption">
        {receipt ? (
          <>
            <Check />
            Receipt {receipt.code}
          </>
        ) : blank ? (
          <>
            <LockKeyhole />
            Private until you approve
          </>
        ) : (
          <>
            <FileText />
            {ready} of {total} fields filled
          </>
        )}
      </div>
    </aside>
  );
}
export function Walkthrough({
  jobs,
  state,
  start,
}: {
  jobs: Job[];
  state: State;
  start: (j: Job) => void;
}) {
  const [i, go] = useState(0);
  const title = [
    "Start with one project.",
    "Fill the missing detail.",
    "Reuse your answer.",
  ];
  const text = [
    "Your résumé says your team built a campus map. After you allow the connection, Forma asks what you personally contributed.",
    "Add your part in your own words. Save it to your answer bank if you want to use it again. Review the exact fields before anything goes to the demo inbox.",
    "Sundial asks a similar question with a shorter limit. Folio suggests the answer you saved for that project. Edit it for this role or start over.",
  ];
  const j = jobs[i === 2 ? 1 : 0];
  return (
    <>
      <div className="lesson" key={i}>
        <div className="example">
          <div className="sampleCard">
            <span>
              {i === 0 ? "Campus Paths" : i === 1 ? "Forma" : "Sundial"}
            </span>
            <h3>
              {i === 0
                ? "Our team built an accessible campus map."
                : i === 1
                  ? "What did you personally contribute?"
                  : "Describe one feature you owned."}
            </h3>
            {i > 0 && (
              <p>
                I built the step-free route filter and tested it with students.
              </p>
            )}
            <small>
              {i === 0
                ? "Sample résumé"
                : i === 1
                  ? "Example student answer"
                  : "From the answer bank · Forma"}
            </small>
          </div>
        </div>
        <small>Step {i + 1} of 3</small>
        <h3>{title[i]}</h3>
        <p>{text[i]}</p>
      </div>
      <footer>
        {i > 0 ? (
          <button className="link" onClick={() => go(i - 1)}>
            <ArrowLeft size={16} />
            Back
          </button>
        ) : (
          <span />
        )}
        {i !== 2 ? (
          <button className="primary" onClick={() => go(i + 1)}>
            Next <ArrowRight size={16} />
          </button>
        ) : (
          <button
            className="primary"
            onClick={() => start(jobs.find((x) => !state.receipts[x.id]) ?? j)}
          >
            <Send size={16} />
            Try a role
          </button>
        )}
      </footer>
    </>
  );
}
export function download(receipt: Receipt, job: Job) {
  const content = [
    "Folio · Demo application",
    job.title + " at " + job.company,
    "Received " + new Date(receipt.date).toLocaleString(),
    "Receipt " + receipt.code,
    "",
    ...Object.entries(receipt.answers).map(
      ([k, v]) => k.toUpperCase() + "\n" + v + "\n",
    ),
  ].join("\n");
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "Folio-" + job.company + "-" + receipt.code + ".txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
