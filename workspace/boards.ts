import type { Card } from "../src/Deck";
export type Listing = Card & { source: string };
export const sourceFor = (board: string, id: number) =>
  "https://job-boards.greenhouse.io/" + board + "/jobs/" + id;

export function boardName(value: string) {
  const input = value.trim();
  const path = input.match(/^https:\/\/(?:job-)?boards\.greenhouse\.io\/([\w-]+)(?:[/?#]|$)/i);
  const token = path?.[1] || input;
  if (!/^[\w-]{1,80}$/.test(token))
    throw Error("Enter the board name or a Greenhouse board URL. For other sites, use Add job.");
  return token;
}

type Board = { list: Listing[]; time: number };
// Public metadata only. A posting is always fetched separately before preparing or saving.
const cache = new Map<string, Board>();
async function read(token: string, refresh: boolean, signal: AbortSignal): Promise<Board> {
  const recent = cache.get(token);
  if (!refresh && recent && Date.now() - recent.time < 180000) return recent;
  const response = await fetch("https://boards-api.greenhouse.io/v1/boards/" + token + "/jobs", {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });
  if (!response.ok)
    throw Error(
      response.status === 404
        ? "Board not found. Check its Greenhouse address."
        : "The board is unavailable. Try again later.",
    );
  const { jobs } = await response.json();
  if (!Array.isArray(jobs)) throw Error("Could not read the job board.");
  const seen = new Set<number>(),
    list: Listing[] = [];
  for (const job of jobs) {
    if (
      !Number.isSafeInteger(job?.id) ||
      job.id <= 0 ||
      seen.has(job.id) ||
      typeof job.title !== "string" ||
      !job.title.trim()
    )
      continue;
    seen.add(job.id);
    const source = sourceFor(token, job.id);
    const locations =
      typeof job.location?.name === "string" ? job.location.name.split(/\s*[•;]\s*/) : [];
    const date = Date.parse(job.updated_at);
    list.push({
      source,
      id: source,
      title: job.title,
      company: (typeof job.company_name === "string" && job.company_name.trim()) || token,
      location:
        locations.slice(0, 2).join(" · ") +
        (locations.length > 2 ? " +" + (locations.length - 2) : ""),
      description: locations.slice(2).join(" · "),
      details: Number.isFinite(date)
        ? [
            "Updated " +
              new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
          ]
        : [],
      visual: list.length % 4,
    });
  }
  if (jobs.length && !list.length) throw Error("No readable job listings on this board.");
  signal.throwIfAborted();
  const board = { list, time: Date.now() };
  if (cache.size >= 24) cache.delete(cache.keys().next().value!);
  cache.set(token, board);
  return board;
}

export const boardLimit = 6;
export function parseBoards(value: string) {
  const names = [...new Set(value.split(",").map(boardName))];
  if (names.length > boardLimit) throw Error("Choose up to " + boardLimit + " boards at once.");
  return names;
}
export async function collect(value: string, refresh: boolean, signal: AbortSignal) {
  const tokens = parseBoards(value);
  const boards: Board[] = [],
    failures: string[] = [];
  let firstError = "";
  let cursor = 0;
  async function worker() {
    while (cursor < tokens.length) {
      signal.throwIfAborted();
      const index = cursor++,
        token = tokens[index];
      try {
        boards[index] = await read(token, refresh, signal);
      } catch (e) {
        signal.throwIfAborted();
        failures.push(token);
        firstError ||=
          e instanceof TypeError || e instanceof DOMException
            ? "Connection failed. Retry or add a job manually."
            : (e as Error).message;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, tokens.length) }, worker));
  if (failures.length === tokens.length) throw Error(firstError);
  const loaded = boards.filter(Boolean);
  // Interleave, so large employers don't crowd the smaller boards out of the deck.
  const jobs: Listing[] = [];
  const longest = Math.max(...loaded.map((b) => b.list.length));
  for (let i = 0; i < longest; i++)
    for (const board of loaded) if (board.list[i]) jobs.push(board.list[i]);
  return { jobs, failures, checked: Math.min(...loaded.map((b) => b.time)), tokens };
}
