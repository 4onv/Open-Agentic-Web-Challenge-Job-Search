import { ActionBridgeClient } from "../vendor/bridge/action-transport.js";
import { respond } from "../network.mjs";
import { demoAction } from "./demo";
import { validated } from "./engine";
export const hosted = import.meta.env.BASE_URL === "./";
export const employer = hosted
  ? location.pathname.includes("/employer/")
  : location.port === "4174";
const root = new URL(employer ? "../" : "./", location.href).href.replace(
  /\/$/,
  "",
);
export const board = hosted ? root : "http://127.0.0.1:4173";
export const desk = hosted ? root + "/employer" : "http://127.0.0.1:4174";
const endpoint = employer ? desk : board;
export const catalogURL = endpoint + (hosted ? "/catalog.json" : "/catalog");
export let gatewayKey = "";
export function connect(value: string) {
  gatewayKey = value.trim();
}
const fragment = location.hash.slice(1);
const storageKey = hosted ? "folio-pages-space-v2" : "folio-space";
if (employer && /^[a-f0-9-]{36}$/.test(fragment)) {
  sessionStorage.setItem(storageKey, fragment);
  history.replaceState(null, "", location.pathname);
}
export const space = employer
  ? sessionStorage.getItem(storageKey) ||
    (hosted && localStorage.getItem(storageKey)) ||
    crypto.randomUUID()
  : localStorage.getItem(storageKey) || crypto.randomUUID();
(employer ? sessionStorage : localStorage).setItem(storageKey, space);
export function resetSandbox() {
  localStorage.removeItem("folio-v1-" + space);
  if (hosted) localStorage.removeItem("folio-desk-" + space);
  localStorage.removeItem(storageKey);
  location.assign(board + "/");
}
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
  hosted
    ? (demoAction(path, space, payload) as Promise<T>)
    : read<T>(desk + "/api/" + path, {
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
  actions: { bridge?: string };
  allowed_peers: string[];
  networks: { name: string; front_man: string; hocon: string }[];
};
async function load(origin: string) {
  const manifest = await read<Manifest>(origin + "/agent-manifest.json");
  const entry = manifest.networks[0];
  const url = new URL(entry.hocon, origin + "/");
  if (
    url.origin !== new URL(origin).origin ||
    !url.href.startsWith(origin + "/")
  )
    throw Error("Unknown network.");
  const network = await read<{ tools: Agent[] }>(url.href);
  validated(network, entry.front_man);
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
  getData: (manifest: Manifest) => Promise<unknown>,
) {
  const { manifest, agent } = await load(origin);
  const live = !!gatewayKey && origin === endpoint;
  const provider = gatewayKey.startsWith("otk_v1_eu_")
    ? "https://eu.api.otari.ai/api/v1"
    : "https://api.otari.ai/api/v1";
  const router = live
    ? provider
    : new URL(manifest.llm_router.base_url, origin).href;
  if (
    (!hosted && !live && new URL(router).origin !== origin) ||
    !agent.tools.includes(action)
  )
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
    const packet = {
      model: live ? "alibaba/qwen3.8-flash" : "folio-local",
      tools,
      messages,
    };
    const response =
      hosted && !live
        ? (respond(packet) as { choices: { message: Message }[] })
        : await read<{ choices: { message: Message }[] }>(
            router + "/chat/completions",
            {
              method: "POST",
              credentials: "omit",
              redirect: "error",
              referrerPolicy: "no-referrer",
              signal: AbortSignal.timeout(live ? 30000 : 7000),
              headers: {
                "Content-Type": "application/json",
                ...(live ? { Authorization: "Bearer " + gatewayKey } : {}),
              },
              body: JSON.stringify(packet),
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
        content: JSON.stringify(await getData(manifest)),
      });
    }
  }
  throw Error("Try a shorter question.");
}
export function ask(request: string, getData: () => Promise<unknown>) {
  return turn(
    endpoint,
    request,
    employer ? "website_read_questions" : "website_read_workspace",
    getData,
  );
}
export async function questions(id: string) {
  const { manifest, agent } = await load(board);
  if (
    !manifest.allowed_peers.includes(new URL(desk).origin) ||
    !agent.tools.includes(desk + "/recruiting")
  )
    throw Error("Employer unavailable.");
  const result = await turn(
    desk,
    id,
    "website_read_questions",
    async (partner) => {
      if (!hosted) return { questions: await api<Form>("questions/" + id) };
      if (partner.actions.bridge !== "./bridge.html")
        throw Error("Missing employer bridge.");
      const client = new ActionBridgeClient(
        desk + "/bridge.html",
        "Hiring desk",
      );
      try {
        await client.connect();
        const { questions } = (await client.request("execute", {
          name: "read_questions",
          args: { role: id },
          requestId: crypto.randomUUID(),
        })) as { questions: Form[] };
        return { questions: questions[0] };
      } finally {
        client.dispose();
      }
    },
  );
  const form = JSON.parse(result) as Form;
  const keys = form.fields.map((f) => f.key).join(",");
  if (
    form.id !== id ||
    !/^name,email,project,contribution(,portfolio)?$/.test(keys)
  )
    throw Error("Unexpected fields.");
  return form;
}
