export const employer = location.port === "4174";
export const desk = "http://127.0.0.1:4174";
export const board = "http://127.0.0.1:4173";
const fragment = location.hash.slice(1);
const storageKey = "folio-space";
if (employer && /^[a-f0-9-]{36}$/.test(fragment)) {
  sessionStorage.setItem(storageKey, fragment);
  history.replaceState(null, "", location.pathname);
}
export const space = employer
  ? sessionStorage.getItem(storageKey) || crypto.randomUUID()
  : localStorage.getItem(storageKey) || crypto.randomUUID();
(employer ? sessionStorage : localStorage).setItem(storageKey, space);
export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  mode: string;
  term: string;
  length: string;
  description: string;
};
export type FieldKey =
  "name" | "email" | "project" | "contribution" | "portfolio";
export type Form = {
  id: string;
  version: string;
  fields: { key: FieldKey; label: string; limit: number }[];
};
export type Answers = Record<string, string>;
export type Receipt = {
  id: string;
  request: string;
  code: string;
  answers: Answers;
  date: string;
};
export async function read<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(7000),
    ...init,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request unavailable.");
  return data;
}
export const api = <T>(path: string, payload?: unknown) =>
  read<T>(desk + "/api/" + path, {
    method: payload ? "POST" : "GET",
    headers: {
      "X-Space": space,
      ...(payload ? { "Content-Type": "application/json" } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
type Agent = {
  name: string;
  instructions: string;
  tools: string[];
  function: { description: string };
};
type Manifest = {
  llm_router: { base_url: string };
  allowed_peers: string[];
  networks: { name: string; front_man: string; hocon: string }[];
};
async function load(origin: string) {
  const manifest = await read<Manifest>(origin + "/agent-manifest.json");
  const entry = manifest.networks[0];
  const url = new URL(entry.hocon, origin);
  if (url.origin !== origin) throw Error("Unknown network.");
  const network = await read<{ tools: Agent[] }>(url.href);
  const agent = network.tools.find((a) => a.name === entry.front_man);
  if (!agent) throw Error("No entry point.");
  return { manifest, agent };
}
type Message = {
  role: string;
  content: string;
  tool_calls?: { id: string; function: { name: string } }[];
};
async function turn(
  origin: string,
  request: string,
  action: string,
  getData: () => Promise<unknown>,
) {
  const { manifest, agent } = await load(origin);
  const router = new URL(manifest.llm_router.base_url, origin);
  if (router.origin !== origin || !agent.tools.includes(action))
    throw Error("Unknown action.");
  const messages: unknown[] = [
    { role: "system", content: agent.instructions },
    { role: "user", content: request },
  ];
  const tools = [
    {
      type: "function",
      function: {
        name: action,
        description: agent.function.description,
        parameters: {
          type: "object",
          properties: {},
          additionalProperties: false,
        },
      },
    },
  ];
  for (let step = 0; step < 4; step++) {
    const response = await read<{ choices: { message: Message }[] }>(
      router.href + "/chat/completions",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "folio-local", tools, messages }),
      },
    );
    const message = response.choices[0].message;
    if (!message.tool_calls?.length) return message.content;
    messages.push(message);
    for (const call of message.tool_calls) {
      if (call.function.name !== action) throw Error("Unavailable tool.");
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(await getData()),
      });
    }
  }
  throw Error("Try a shorter question.");
}
export function ask(request: string, getData: () => Promise<unknown>) {
  return turn(
    location.origin,
    request,
    employer ? "website_read_questions" : "website_read_workspace",
    getData,
  );
}
export async function questions(id: string) {
  const { manifest, agent } = await load(board);
  if (
    !manifest.allowed_peers.includes(desk) ||
    !agent.tools.includes(desk + "/recruiting")
  )
    throw Error("Employer unavailable.");
  const result = await turn(desk, id, "website_read_questions", async () => ({
    questions: await api<Form>("questions/" + id),
  }));
  const form = JSON.parse(result) as Form;
  const keys = form.fields.map((f) => f.key).join(",");
  if (
    form.id !== id ||
    !/^name,email,project,contribution(,portfolio)?$/.test(keys)
  )
    throw Error("Unexpected fields.");
  return form;
}
