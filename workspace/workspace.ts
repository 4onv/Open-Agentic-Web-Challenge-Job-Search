import type { Confirmed, AnswerDraft } from "../src/career-intelligence/local";
import { safeLink, posting, readPosting } from "./feed.mjs";

export { safeLink, posting };
export const blank = {
  name: "",
  email: "",
  phone: "",
  location: "",
  portfolio: "",
  resume: "",
};
export type Profile = typeof blank;
export type Answer = AnswerDraft & { id: string };
export type Role = {
  source: string;
  apply: string;
  title: string;
  company: string;
  location: string;
  requirements: string;
  feed: boolean;
  updated: string;
};
export type Job = Role & {
  id: string;
  status: string;
  events: { time: string; label: string }[];
  created: string;
  checked: string;
  resume: string;
  letter: string;
  answers: Answer[];
  notes: string;
  deadline: string;
};
export type SavedSearch = { boards: string[]; query: string };
export type State = {
  facts?: Confirmed[];
  searches?: SavedSearch[];
  profile: Profile;
  bank: Answer[];
  jobs: Job[];
};
export const empty: Role = {
  source: "",
  apply: "",
  title: "",
  company: "",
  location: "",
  requirements: "",
  feed: false,
  updated: "",
};
export const statuses = [
  "Shortlisted",
  "Preparing",
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
  "Closed",
];
export const now = () => new Date().toISOString();
export const stamp = (j: Job, label: string) => ({
  ...j,
  events: [{ time: now(), label }, ...j.events],
});
export function newJob(role: Role, p: Profile): Job {
  return stamp(
    {
      ...role,
      id: crypto.randomUUID(),
      status: "Preparing",
      created: now(),
      checked: role.feed ? now() : "",
      events: [],
      resume: p.resume,
      letter: "",
      answers: [],
      notes: "",
      deadline: "",
    },
    "Job saved",
  );
}
export function letter(j: Role, p: Profile) {
  return [
    "Dear " + j.company + " hiring team,",
    "I’m applying for the " +
      j.title +
      " position at " +
      j.company +
      ". [Why this team or role interests you]",
    "[One relevant project, your contribution and its result]",
    "Thank you for considering my application.",
    "Best regards,\n" + (p.name || "[Your name]"),
  ].join("\n\n");
}
export function changed(a: Role, b: Role) {
  return (Object.keys(empty) as (keyof Role)[]).some((k) => a[k] !== b[k]);
}
export const displayTime = (t: string) =>
  new Date(t).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
export function destination(j: Role) {
  const link = safeLink(j.apply);
  return link ? new URL(link).hostname : "";
}
// Decode text entities in a detached textarea. Never insert job board markup into the page.
function plain(html: string) {
  const area = document.createElement("textarea");
  let input = html;
  for (let n = 0; n < 2; n++) {
    area.innerHTML = input.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    input = area.value;
  }
  return input
    .replace(/<\s*li\b[^>]*>/gi, "\n• ")
    .replace(/<\s*\/?(?:br|p|div|h[1-6]|ul|ol|section)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}
type Question = {
  label: string;
  required: boolean;
  fields: { type: string; options: string[] }[];
};
export async function readRole(url: string): Promise<Role> {
  const { source, apply, title, company, location, content, questions, updated } =
    await readPosting(url);
  const fields = questions.map(
    (q: Question) =>
      (q.required ? "Required" : "Optional") +
      " · " +
      plain(q.label) +
      q.fields.map((f) => (f.options.length ? " (" + f.options.join(", ") + ")" : "")).join(""),
  );
  return {
    source,
    apply,
    title,
    company,
    location,
    feed: true,
    updated,
    requirements: [fields.length ? "Application questions\n" + fields.join("\n") : "", plain(content)]
      .filter(Boolean)
      .join("\n\n"),
  };
}
export function download(text: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = name.replace(/[^\p{L}\p{N} ._-]/gu, "_") + ".txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
