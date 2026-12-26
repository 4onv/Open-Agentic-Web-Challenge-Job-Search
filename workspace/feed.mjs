const boards = new Set(["boards.greenhouse.io", "job-boards.greenhouse.io"]);
export function safeLink(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return "";
  }
  if (
    Array.from(url.searchParams.keys()).some((k) =>
      /^(key|token|access_token|auth|password|ticket|session|signature|code)$/i.test(k),
    ) ||
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !url.hostname.includes(".") ||
    /^(?:[\d.]+)$/.test(url.hostname) ||
    /\.(?:local|localhost|internal)$/.test(url.hostname)
  )
    return "";
  return url.href;
}
export function posting(value) {
  const href = safeLink(value);
  if (!href) return null;
  const url = new URL(href);
  const parts = url.pathname.match(/^\/([A-Za-z0-9_-]+)\/jobs\/(\d+)\/?$/);
  if (!boards.has(url.hostname) || !parts) return null;
  return {
    board: parts[1],
    id: parts[2],
    link: "https://job-boards.greenhouse.io/" + parts[1] + "/jobs/" + parts[2],
  };
}
export async function readPosting(value, request = fetch) {
  const target = posting(value);
  if (!target) throw Error("Use a direct Greenhouse job URL, or add the job manually.");
  const { board, id, link } = target;
  let res, job;
  try {
    res = await request(
      "https://boards-api.greenhouse.io/v1/boards/" + board + "/jobs/" + id + "?questions=true",
      {
        method: "GET",
        redirect: "error",
        signal: AbortSignal.timeout(11000),
        referrerPolicy: "no-referrer",
        cache: "no-store",
        credentials: "omit",
      },
    );
    if (res.ok) job = await res.json();
  } catch {
    throw Error("Could not reach the job board. Check your connection and try again.");
  }
  if (res.status === 404 || res.status === 410)
    throw Error("This posting is unavailable. Check whether the role has closed.");
  if (!job || String(job.id) !== id || !job.title || !job.content || !Array.isArray(job.questions))
    throw Error("The board did not return a complete posting. Check the listing directly.");
  const destination = safeLink(job.absolute_url);
  if (!destination) throw Error("The employer did not provide a valid application URL.");
  const parsed = posting(destination);
  if (parsed && (parsed.board !== board || parsed.id !== id))
    throw Error("The destination points to a different posting.");
  const questions = [
    ...job.questions,
    ...(job.location_questions || []),
    ...(job.compliance || []).flatMap((x) => x.questions || []),
  ].map((q) => ({
    label: q.label,
    required: !!q.required,
    fields: (q.fields || []).map((f) => ({
      type: f.type,
      options: (f.values || []).map((v) => v.label),
    })),
  }));
  return {
    title: job.title,
    company: job.company_name || board,
    location: job.location?.name || "",
    source: link,
    apply: destination,
    content: job.content,
    questions,
    updated: job.updated_at || "",
  };
}
