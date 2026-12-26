// Refresh the public gallery at release time. No application details or tracking URLs.
import { writeFile } from "node:fs/promises";
const boards = [
  "Figma",
  "Stripe",
  "Airbnb",
  "Discord",
  "Vercel",
  "Duolingo",
  "Cloudflare",
  "Reddit",
  "Pinterest",
  "Lyft",
  "Dropbox",
  "Twilio",
  "Roblox",
  "Datadog",
  "Elastic",
  "GitLab",
  "Coinbase",
  "Brex",
  "Databricks",
  "Asana",
  "Instacart",
  "MongoDB",
  "Twitch",
];
async function pick(company) {
  const token = company.toLowerCase();
  const result = await fetch("https://boards-api.greenhouse.io/v1/boards/" + token + "/jobs", {
    signal: AbortSignal.timeout(25000),
    redirect: "error",
  });
  if (!result.ok) throw Error(company + " HTTP " + result.status);
  const { jobs } = await result.json();
  function rank({ title, location }) {
    return (
      (/intern\b|internship|new grad|early career|junior|university grad/i.test(title) ? 60 : 0) +
      (/design|engineer|product|developer|data/i.test(title) ? 20 : 0) +
      (/remote|canada|toronto|san francisco|new york|seattle|chicago|london/i.test(location?.name)
        ? 12
        : 0) -
      (/senior|staff|director|lead|manager|principal/i.test(title) ? 28 : 0) -
      title.length / 3
    );
  }
  const job = jobs
    .filter(
      (j) =>
        Number.isSafeInteger(j.id) &&
        j.id > 0 &&
        j.title?.length <= 64 &&
        !/[<>]|\bAI\b|&\w+;/i.test(j.title),
    )
    .sort((a, b) => rank(b) - rank(a))[0];
  if (!job) throw Error("No suitable opening on " + token);
  return {
    company,
    id: job.id,
    title: job.title,
    place: job.location?.name?.split(/\s*[;•|]\s*/)[0] || "",
  };
}
const roles = [];
for (let i = 0; i < boards.length; i += 4) {
  roles.push(...(await Promise.all(boards.slice(i, i + 4).map(pick))));
}
const file = new URL("../workspace/featured.json", import.meta.url);
await writeFile(
  file,
  JSON.stringify({ date: new Date().toISOString().slice(0, 10), roles }, null, 2) + "\n",
);
console.table(roles);
