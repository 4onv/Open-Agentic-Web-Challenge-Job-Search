import { formFor, validate, jobs } from "../catalog.mjs";
import type { Receipt, Form } from "./runtime";

type DeskState = {
  requests: Record<string, Receipt>;
  required: Record<string, boolean>;
};
// Keep each sandbox's employer records separate from student drafts.
export async function demoAction(
  path: string,
  space: string,
  payload: unknown,
) {
  const key = "folio-desk-" + space;
  const [action, id] = path.split("/");
  const job = jobs.find((j) => j.id === id);
  const run = () => {
    const state: DeskState = JSON.parse(
      localStorage.getItem(key) || '{"requests":{},"required":{}}',
    );
    const persist = () => localStorage.setItem(key, JSON.stringify(state));
    const forms = () =>
      jobs.map((j) => formFor(j, !!state.required[j.id]) as Form);
    if (action === "inbox") return Object.values(state.requests).reverse();
    if (action === "questions" && !id) return forms();
    if (!job) throw Error("Unknown posting.");
    if (action === "requirements") {
      state.required[id] =
        (payload as { portfolio: boolean }).portfolio === true;
      persist();
      return forms();
    }
    const form = formFor(job, !!state.required[id]);
    if (action === "questions") return form;
    if (action !== "apply") throw Error("Unknown operation.");
    const body = payload as Pick<Receipt, "request" | "answers"> & {
      version: string;
    };
    const prior = state.requests[id];
    if (prior) {
      if (
        prior.request === body.request &&
        JSON.stringify(prior.answers) === JSON.stringify(body.answers)
      )
        return prior;
      throw Error(
        "Already received. Open the employer inbox to check this application.",
      );
    }
    const issue = validate(form, body);
    if (issue) throw Error(issue);
    const receipt = {
      id,
      request: body.request,
      answers: body.answers,
      code: crypto.randomUUID().slice(0, 8).toUpperCase(),
      date: new Date().toISOString(),
    };
    state.requests[id] = receipt;
    persist();
    return receipt;
  };
  return navigator.locks ? navigator.locks.request(key, run) : run();
}
