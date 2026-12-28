import { factSchema, LIMITS } from "../src/career-intelligence/types";
import { z } from "zod";
import { blank, safeLink, posting, statuses, type State } from "./workspace";
import {
  credentialsToUserId,
  userIdToCredentials,
  generateCredentials,
  type UserId,
  type Credentials,
} from "./credentials";

const text = z.string();
const link = text.refine((value) => !!safeLink(value));
const answer = z.object({
  id: z.uuid(),
  question: text,
  text,
  factIds: z.array(z.uuid()).max(LIMITS.facts).optional(),
  limit: z.number().int().positive().max(LIMITS.maxChars).optional(),
});
const savedFact = factSchema.extend({
  id: z.uuid(),
  confirmation: z.literal("confirmed"),
  contribution: z.enum(["team", "personal"]),
});
const job = z
  .object({
    id: z.uuid(),
    title: text,
    company: text,
    location: text,
    source: link,
    apply: link,
    requirements: text,
    feed: z.boolean(),
    updated: text,
    status: text.refine((s) => statuses.includes(s)),
    checked: text,
    created: z.iso.datetime(),
    deadline: text,
    resume: text,
    letter: text,
    events: z.array(z.object({ label: text, time: z.iso.datetime() })).min(1),
    answers: z.array(answer),
    notes: text,
  })
  .refine((j) => !j.feed || !!posting(j.source));
const schema = z.object({
  facts: z
    .array(savedFact)
    .refine((rows) => new Set(rows.map((f) => f.id)).size === rows.length)
    .optional(),
  profile: z.object({
    name: text,
    email: text,
    location: text,
    phone: text,
    portfolio: text,
    resume: text,
  }),
  bank: z.array(answer),
  jobs: z.array(job),
  searches: z
    .array(
      z.object({
        boards: z
          .array(z.string().regex(/^[\w-]{1,80}$/))
          .min(1)
          .max(6),
        query: z.string().max(150),
      }),
    )
    .max(12)
    .optional(),
});
const encoder = new TextEncoder();
const magic = encoder.encode("FOLIO-1");
const maxBytes = 24 * 1024 * 1024;
const saltOffset = magic.length;
const ivOffset = saltOffset + 16;
const payloadOffset = ivOffset + 12;
type RecordData = { 
  revision: string; bytes: 
  Uint8Array<ArrayBuffer> 
};

export type Session = {
  userId?: UserId;
  state: State;
  persistent: boolean;
  save: (state: State) => Promise<void>;
  download: () => void;
  erase: () => Promise<void>;
};

type VaultPutResponse = {
  revision: string;
};

type VaultGetResponse = {
  revision: string;
  bytes: string;
};

type VaultDeleteResponse = {
  success: boolean;
};

async function vaultRequest<T>(
  credentials: Credentials,
  method: "GET" | "PUT" | "DELETE",
  bytes?: Uint8Array<ArrayBuffer>,
  revision?: string
): Promise<T> {
  const response = await fetch(
    "/api/vault/" + credentials.workspaceId,
    {
      method,
      headers: {
        Authorization: "Bearer " + credentials.secret,
        ...(bytes ? { "Content-Type": "application/octet-stream" } : {}),
        ...(revision ? { "If-Match": revision} : {})
      },
      body: bytes ? new Blob([bytes]) : null
    }
  );
  const result = await response.json();

  if(!result.ok) {
    const error = await response.json() as { error?: string };
    throw Error(error.error ?? "Vault API request failed.");
  }

  return await response.json() as T;
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function encrypt(key: CryptoKey, salt: Uint8Array<ArrayBuffer>, state: State) {
  const clear = encoder.encode(JSON.stringify(schema.parse(state)));
  if (clear.length > maxBytes - payloadOffset - 16)
    throw Error("Workspace exceeds 24 MB. Shorten the documents or remove old entries.");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: magic },
    key,
    clear,
  );
  const bytes = new Uint8Array(payloadOffset + data.byteLength);
  bytes.set(magic);
  bytes.set(salt, saltOffset);
  bytes.set(iv, ivOffset);
  bytes.set(new Uint8Array(data), payloadOffset);
  return { revision: crypto.randomUUID(), bytes };
}
function session(
  state: State,
  key: CryptoKey,
  salt: Uint8Array<ArrayBuffer>,
  entry: RecordData,
  credentials: Credentials): Session {
  return {
    userId: credentialsToUserId(credentials),
    state, 
    persistent: true,
    async save(value) {
      const next = await encrypt(key, salt, value);
      
      const result = await vaultRequest<VaultPutResponse>(
        credentials,
        "PUT",
        next.bytes,
        entry.revision
      );

      entry = {
        revision: result.revision,
        bytes: next.bytes
      };
    },
    async erase() {
      await vaultRequest<VaultDeleteResponse>(credentials, "DELETE");
    },
    download() {
      const url = URL.createObjectURL(new Blob([entry.bytes], { type: "application/octet-stream" }));

      const a = document.createElement("a");
      a.href = url;
      a.download = "Folio-" + new Date().toISOString().slice(0, 10) + ".folio";
      a.click();

      setTimeout(() => URL.revokeObjectURL(url), 30000);
    },
  };
}
function initial(): State {
  return { profile: { ...blank }, jobs: [], bank: [] };
}
export function temporary(): Session {
  return {
    state: initial(),
    persistent: false,
    save: async () => {},
    download: () => {},
    erase: async () => {},
  };
}
export async function createVault(password: string, state = initial()) {
  if (password.trim().length < 12) {
    throw Error("Choose at least 12 characters.");
  }

  const credentials = generateCredentials();

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derive(password, salt);
  const encrypted = await encrypt(key, salt, state);

  const result = await vaultRequest<VaultPutResponse>(
    credentials,
    "PUT",
    encrypted.bytes
  );

  const entry: RecordData = {
    revision: result.revision,
    bytes: encrypted.bytes,
  };

  return session(state, key, salt, entry, credentials);
}
export async function unlock(userId: string, password: string) {
  const credentials = userIdToCredentials(userId);

  const result = await vaultRequest<VaultGetResponse>(credentials, "GET");

  const binary = atob(result.bytes);
  const bytes = Uint8Array.from(
    binary,
    (character) => character.charCodeAt(0),
  );

  if (bytes.length > maxBytes) {
    throw Error("Workspace exceeds the 24 MB limit")
  }

  const entry: RecordData = {
    revision: result.revision,
    bytes,
  };

  if (bytes.length <= payloadOffset || !magic.every((v, i) => bytes[i] === v)) {
    throw Error("This is not a supported Folio workspace");
  }

  const salt = bytes.slice(saltOffset, ivOffset);
  const key = await derive(password, salt);

  let data: unknown;

  try {
    const decrypted = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: bytes.slice(ivOffset, payloadOffset),
        additionalData: magic,
      },
      key,
      bytes.slice(payloadOffset),
    );

    data = JSON.parse(new TextDecoder().decode(decrypted));
  } catch {
    throw Error("Check your password; this workspace couldn't be unlocked");
  }

  const parsed = schema.safeParse(data);

  if (!parsed.success) {
    throw Error("The workspace contains invalid application data");
  }

  return session(
    parsed.data,
    key,
    salt,
    entry,
    credentials,
  );
}
