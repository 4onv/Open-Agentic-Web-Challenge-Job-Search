import { factSchema, LIMITS } from "../src/career-intelligence/types";
import { z } from "zod";
import { blank, safeLink, posting, statuses, type State } from "./workspace";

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
const store = "documents";
const record = "workspace";
type RecordData = { revision: string; bytes: Uint8Array<ArrayBuffer> };

export type Credentials = {
  workspaceId: string;
  secret: string;
};

type UserId = string;

function validUserId(userId: UserId): boolean {
  const parts = userId.split(".");

  return parts.length === 3 &&
    parts[0] === "folio" &&
    /^[0-9a-f-]{36}$/.test(parts[1]) &&
    /^[0-9a-f]{64}$/.test(parts[2]);
}

export function generateCredentials(): Credentials {
  const workspaceId = crypto.randomUUID();
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));

  const secretArray = Array.from(randomBytes).map((byte) => byte.toString(16).padStart(2, "0"));
  const secret = secretArray.join("");

  return {
    workspaceId,
    secret
  };
}

export function credentialsToUserId(credentials: Credentials): UserId {
  return "folio." + credentials.workspaceId + "." + credentials.secret;
}

export function userIdToCredentials(userId: UserId): Credentials {
  if(!validUserId(userId)) {
    throw Error("Invalid user ID");
  }

  const parts = userId.split(".");

  return {
    workspaceId: parts[1],
    secret: parts[2]
  };
}

export type Session = {
  state: State;
  persistent: boolean;
  save: (state: State) => Promise<void>;
  download: () => void;
  erase: () => Promise<void>;
};

function connect() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("folio.personal.v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(Error("Site storage unavailable. Allow site data or use a temporary session."));
  });
}

// Compare versions inside the same write transaction so a stale tab cannot
// overwrite a newer application, including after a restore or local reset.
async function transaction(change?: (value?: RecordData) => RecordData | null) {
  const db = await connect();

  try {
    return await new Promise<RecordData | undefined>((resolve, reject) => {
      const tx = db.transaction(store, change ? "readwrite" : "readonly");
      const table = tx.objectStore(store);
      const req = table.get(record);
      let result: RecordData | undefined;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(Error("Browser storage could not save this change. Check available space."));
      req.onsuccess = () => {
        result = req.result;
        if (!change) return;
        try {
          const next = change(result);
          if (next) table.put(next, record);
          else table.delete(record);
        } catch (err) {
          reject(err);
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}
export async function savedHere() {
  return !!(await transaction());
}
function expectVersion(before?: RecordData, actual?: RecordData) {
  if (before?.revision !== actual?.revision)
    throw Error("Another tab changed this workspace. Copy unsaved text, then lock and reopen it.");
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
): Session {
  return {
    state,
    persistent: true,
    async save(value) {
      const next = await encrypt(key, salt, value);
      await transaction((actual) => {
        expectVersion(entry, actual);
        return next;
      });
      entry = next;
    },
    async erase() {
      await transaction((actual) => {
        expectVersion(entry, actual);
        return null;
      });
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
  if (password.trim().length < 12) throw Error("Choose at least 12 characters.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derive(password, salt);
  const entry = await encrypt(key, salt, state);
  await transaction((actual) => {
    expectVersion(undefined, actual);
    return entry;
  });
  return session(state, key, salt, entry);
}
export async function unlock(password: string, backup?: File) {
  if (backup && backup.size > maxBytes) throw Error("Choose a Folio backup smaller than 24 MB.");
  const existing = await transaction();
  if (backup && existing)
    throw Error(
      "A workspace already exists in this browser. Use a fresh browser profile to restore this backup.",
    );
  const entry = backup
    ? { revision: crypto.randomUUID(), bytes: new Uint8Array(await backup.arrayBuffer()) }
    : existing;
  if (!entry) throw Error("No saved workspace found. Reload this page.");
  const { bytes } = entry;
  if (bytes.length <= payloadOffset || !magic.every((v, i) => bytes[i] === v))
    throw Error("This file is not a supported Folio backup.");
  const salt = bytes.slice(saltOffset, ivOffset);
  const key = await derive(password, salt);
  let result: unknown;
  try {
    const data = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(ivOffset, payloadOffset), additionalData: magic },
      key,
      bytes.slice(payloadOffset),
    );
    result = JSON.parse(new TextDecoder().decode(data));
  } catch {
    throw Error("Check your passphrase. This workspace couldn’t be unlocked.");
  }
  const parsed = schema.safeParse(result);
  if (!parsed.success) throw Error("The backup has invalid application data. Nothing was imported.");
  if (backup)
    await transaction((actual) => {
      expectVersion(undefined, actual);
      return entry;
    });
  return session(parsed.data, key, salt, entry);
}
