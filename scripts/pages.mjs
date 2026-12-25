import { readFile, writeFile, mkdir, cp, copyFile } from "node:fs/promises";
import { documents } from "../network.mjs";
import { jobs } from "../catalog.mjs";

const site = (
  process.env.SITE_URL ||
  "https://4onv.github.io/Open-Agentic-Web-Challenge-Job-Search"
).replace(/\/$/, "");
const partner = site + "/employer";
const html = await readFile("pages/index.html", "utf8");
await mkdir("pages/employer", { recursive: true });
await writeFile(
  "pages/employer/index.html",
  html
    .replaceAll('"./assets/', '"../assets/')
    .replace('"./folio.svg"', '"../folio.svg"'),
);
await writeFile("pages/.nojekyll", "");
await cp("vendor/bridge", "pages/bridge", { recursive: true });
await copyFile("vendor/neuro-san/LICENSE.txt", "pages/neuro-san-license.txt");
for (const employer of [true, false]) {
  const prefix = employer ? "pages/employer/" : "pages/";
  const { manifest, network, name } = documents(employer, partner);
  manifest.actions = {
    ...manifest.actions,
    bridge: "./bridge.html",
    module: "./bridge-actions.js",
  };
  await copyFile("scripts/bridge-actions.js", prefix + "bridge-actions.js");
  await copyFile("catalog.mjs", prefix + "catalog.js");
  await writeFile(
    prefix + "bridge.html",
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Folio · Read role data</title><body><script type="module" src="${employer ? "../" : "./"}bridge/action-bridge.js"></script></body></html>`,
  );
  const gateway = "https://api.otari.ai/api/v1";
  manifest.llm_router = {
    base_url: gateway,
    byok_router: gateway,
    mock: false,
  };
  network.llm_config.model_name = "alibaba/qwen3.8-flash";
  const json = (file, body) =>
    writeFile(prefix + file + ".json", JSON.stringify(body, null, 2));
  await json("agent-manifest", manifest);
  await json(name + ".network", network);
  await json("links", { version: 1, networks: { [name]: {} } });
  await json(
    "catalog",
    jobs.map(({ question, limit, ...j }) => j),
  );
  if (employer)
    for (const { id, question, limit } of jobs)
      await json(id, { id, question, limit });
}
