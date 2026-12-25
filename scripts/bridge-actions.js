import { jobs, formFor } from "./catalog.js";

const hiring = new URL(import.meta.url).pathname.includes("/employer/");
export function registerActions(actions) {
  actions.register({
    name: hiring ? "read_questions" : "read_workspace",
    description: hiring
      ? "Get application fields, requirements and answer limits for a role or all roles."
      : "Read role availability and the count of reusable answers.",
    inputSchema: {
      type: "object",
      properties: hiring
        ? { role: { type: "string", enum: jobs.map((j) => j.id) } }
        : {},
      additionalProperties: false,
    },
    effect: "read",
    availability: "bridge",
    callerOrigins: [location.origin],
    async execute({ role }) {
      const space = localStorage.getItem("folio-pages-space-v2");
      if (!hiring) {
        const state = JSON.parse(
          localStorage.getItem("folio-v1-" + space) || "{}",
        );
        return {
          roles: jobs.map((j) => ({
            title: j.title,
            company: j.company,
            status: state.receipts?.[j.id]
              ? "Submitted"
              : state.drafts?.[j.id]
                ? "Drafts"
                : "Open roles",
          })),
          saved: Object.keys(state.bank || {}).length,
        };
      }
      const { required = {} } = JSON.parse(
        localStorage.getItem("folio-desk-" + space) || "{}",
      );
      const roles = jobs.filter((j) => !role || j.id === role);
      return {
        questions: await Promise.all(
          roles.map(async (job) => {
            const res = await fetch(
              new URL(job.id + ".json", import.meta.url),
              { cache: "no-store", signal: AbortSignal.timeout(7000) },
            );
            if (!res.ok) throw Error("Could not read posting.");
            const spec = await res.json();
            if (
              spec.id !== job.id ||
              spec.limit !== job.limit ||
              spec.question !== job.question
            )
              throw Error("Posting changed. Refresh the page.");
            return formFor(job, !!required[job.id]);
          }),
        ),
      };
    },
  });
}
