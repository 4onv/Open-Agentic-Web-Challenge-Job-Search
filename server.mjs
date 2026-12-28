import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomUUID, createHash, hash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { jobs, formFor, validate } from "./catalog.mjs";
import { documents, respond } from "./network.mjs";
import { success } from "zod";

mkdirSync(".local", { recursive: true });
const db = new DatabaseSync(".local/demo.db");
db.exec(
  "CREATE TABLE IF NOT EXISTS inbox (space TEXT, job TEXT, receipt TEXT, PRIMARY KEY(space, job)); CREATE TABLE IF NOT EXISTS options (space TEXT, job TEXT, portfolio INTEGER, PRIMARY KEY(space, job))",
);
db.exec(
 "CREATE TABLE IF NOT EXISTS vault (id TEXT PRIMARY KEY, secret_hash TEXT NOT NULL, revision TEXT NOT NULL, bytes BLOB NOT NULL)"
);
const origin = "http://127.0.0.1:";
const ports = [4173, 4174];
const board = origin + ports[0],
  desk = origin + ports[1];
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  mjs: "text/javascript",
  svg: "image/svg+xml",
  woff2: "font/woff2",
  png: "image/png",
};
async function jsonBody(req) {
  if (req.headers["content-type"] !== "application/json") throw Error();
  let size = 0,
    body = [];
  for await (const chunk of req) {
    size += chunk.length;

    if(size > 24 * 1024 * 1024) {
      throw Error("Json chunk over 24MB!")
    }

    body.push(chunk);
  }
  return JSON.parse(Buffer.concat(body).toString());
}
async function binaryBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if(size > 24 * 1024 * 1024) {
      throw Error("Binary chunk over 24MB!")
    }

    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}
function site(port, employer) {
  const here = origin + port;
  const { name, manifest, network } = documents(employer, desk);
  return createServer(async (req, res) => {
    const send = (data, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(data));
    };
    const getWorkspaceIdAndSecret = (path, req) => {
      const match = /^\/api\/vault\/([0-9a-f-]{36})$/.exec(path);
      if(!match) {
        send({ error: "Invalid workspace id" }, 400);
        return null;
      }
      const id = match[1];

      const authorization = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization ?? "");
      if(!authorization) {
        send({ error: "Invalid access secret" }, 401);
        return null;
      }
      const secret = authorization[1];

      return [id, secret];
    };
    try {
      if (req.headers.host !== "127.0.0.1:" + port)
        return send({ error: "Wrong host" }, 403);
      const path = new URL(req.url, here).pathname;
      const method = req.method;
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (
        [
          "/agent-manifest.json",
          "/" + name + ".network.json",
          "/links.json",
        ].includes(path)
      ) {
        res.setHeader("Access-Control-Allow-Origin", "*");
        return send(
          path === "/agent-manifest.json"
            ? manifest
            : path === "/links.json"
              ? { version: 1, networks: { [name]: {} } }
              : network,
        );
      }
      const caller = req.headers.origin;
      if (caller && caller !== here && !(employer && caller === board))
        return send({ error: "Origin not allowed" }, 403);
      if (employer && caller === board) {
        res.setHeader("Access-Control-Allow-Origin", board);
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Space");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      }
      if (method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
      }
      if (!employer && path.startsWith("/api/vault/") && method === "PUT") {
        const credentials = getWorkspaceIdAndSecret(path, req);
        if(!credentials) return;

        const [id, secret] = credentials;

        const secretHash = createHash("sha256").update(secret).digest("hex");
        const bytes = await binaryBody(req);

        if (bytes.length === 0) {
          return send({ error: "Empty workspace." }, 400);
        }

        const expectedRevision = req.headers["if-match"];
        const revision = randomUUID();

        if(expectedRevision === undefined) {
          const result = db.prepare(`
            INSERT INTO vault (id, secret_hash, revision, bytes)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(id) DO NOTHING
          `).run(id, secretHash, revision, bytes);

          if (result.changes === 0) {
            return send({ error: "Workspace already exists." }, 409);
          }
        } else {
          const result = db.prepare(`
            UPDATE vault
            SET bytes = ?, revision = ?
            WHERE id = ? AND secret_hash = ? AND revision = ?
          `).run(bytes, revision, id, secretHash, expectedRevision);

          if (result.changes === 0) {
            return send({ error: "Invalid workspace or revision conflict" }, 409);
          }
        }

        return send({ revision }, expectedRevision === undefined ? 201 : 200);
      }
      if (!employer && path.startsWith("/api/vault/") && method === "GET") {
        const credentials = getWorkspaceIdAndSecret(path, req);
        if(!credentials) return;

        const [id, secret] = credentials;

        const secretHash = createHash("sha256").update(secret).digest("hex");

        const entry = db.prepare(
          "SELECT secret_hash, revision, bytes FROM vault WHERE id = ?"
        ).get(id);

        if (!entry || entry.secret_hash !== secretHash) {
          return send({ error: "Workspace unavailable" }, 404);
        }

        return send({
          revision: entry.revision,
          bytes: Buffer.from(entry.bytes).toString("base64"),
        });
      }
      if (!employer && path.startsWith("/api/vault/") && method === "DELETE") {
        const credentials = getWorkspaceIdAndSecret(path, req);
        if(!credentials) return;

        const [id, secret] = credentials;

        const secretHash = createHash("sha256").update(secret).digest("hex");
        const result = db.prepare(
          "DELETE FROM vault WHERE id = ? AND secret_hash = ?"
        ).run(id, secretHash);

        if (result.changes === 0) {
          return send({ error: "Workspace unavailable" }, 404);
        }

        return send({ success: true });
      }
      if (path === "/router/v1/chat/completions" && method === "POST")
        return send(respond(await jsonBody(req)));
      if (path === "/catalog")
        return send(jobs.map(({ question, limit, ...item }) => item));
      if (employer && path.startsWith("/api/")) {
        const space = req.headers["x-space"];
        if (!/^[a-f0-9-]{36}$/.test(space || ""))
          return send({ error: "Open the inbox from your workspace." }, 403);
        const all = () =>
          jobs.map((job) =>
            formFor(
              job,
              db
                .prepare(
                  "SELECT portfolio FROM options WHERE space=? AND job=?",
                )
                .get(space, job.id)?.portfolio,
            ),
          );
        if (path === "/api/inbox" && method === "GET" && caller !== board)
          return send(
            db
              .prepare(
                "SELECT receipt FROM inbox WHERE space=? ORDER BY rowid DESC",
              )
              .all(space)
              .map((x) => JSON.parse(x.receipt)),
          );
        if (path === "/api/questions" && method === "GET" && caller !== board)
          return send(all());
        const [, , kind, id] = path.split("/");
        const job = jobs.find((j) => j.id === id);
        if (!job) return send({ error: "Role unavailable." }, 404);
        if (kind === "questions" && method === "GET")
          return send(all().find((item) => item.id === id));
        if (kind === "requirements" && method === "POST" && caller === desk) {
          const { portfolio } = await jsonBody(req);
          db.prepare("INSERT OR REPLACE INTO options VALUES (?,?,?)").run(
            space,
            id,
            portfolio === true ? 1 : 0,
          );
          return send(all());
        }
        if (kind === "apply" && method === "POST" && caller === board) {
          const body = await jsonBody(req);
          const prior = db
            .prepare("SELECT receipt FROM inbox WHERE space=? AND job=?")
            .get(space, id);
          if (prior) {
            const saved = JSON.parse(prior.receipt);
            if (
              saved.request === body.request &&
              JSON.stringify(saved.answers) === JSON.stringify(body.answers)
            )
              return send(saved);
            return send(
              {
                error:
                  "Already received. Check the employer inbox before trying again.",
              },
              409,
            );
          }
          const issue = validate(
            all().find((f) => f.id === id),
            body,
          );
          if (issue) return send({ error: issue }, 409);
          if (!/^[a-f0-9-]{36}$/.test(body.request || ""))
            return send({ error: "Invalid request." }, 400);
          const receipt = {
            id,
            request: body.request,
            code: randomUUID().slice(0, 8).toUpperCase(),
            answers: body.answers,
            date: new Date().toISOString(),
          };
          db.prepare("INSERT INTO inbox VALUES (?,?,?)").run(
            space,
            id,
            JSON.stringify(receipt),
          );
          return send(receipt, 201);
        }
      }
      if (method !== "GET" && method !== "HEAD")
        return send({ error: "Unknown action" }, 405);
      const file =
        !employer && path === "/workspace/"
          ? "/workspace/index.html"
          : path === "/" || path === "/" + name
            ? "/index.html"
            : path;
      if (
        !/^\/((?:workspace\/)?index\.html|valley\.png|[\w-]+\.svg|assets\/[\w.-]+)$/.test(
          file,
        )
      )
        return send({ error: "Unknown page" }, 404);
      const content = await readFile("dist" + file);
      res.writeHead(200, {
        "Content-Type":
          types[file.split(".").at(-1)] || "application/octet-stream",
      });
      res.end(content);
    } catch (e) {
      if (!res.headersSent)
        send(
          { error: "Request unavailable." },
          e.code === "ENOENT" ? 404 : 400,
        );
    }
  }).listen(port, "127.0.0.1", () => console.log(here));
}
site(ports[0], false);
site(ports[1], true);
