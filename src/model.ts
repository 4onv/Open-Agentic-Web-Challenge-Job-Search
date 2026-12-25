import type { Answers, Form, Receipt } from "./runtime";
export type Profile = {
  name: string;
  email: string;
  project: string;
  notes: string;
  resume: string;
  file: string;
};
export type Draft = {
  form: Form;
  answers: Answers;
  request: string;
  source: Answers;
};
export type State = {
  profile: Profile;
  bank: Record<string, { text: string; from: string }>;
  drafts: Record<string, Draft>;
  receipts: Record<string, Receipt>;
  bookmarks: string[];
};
export const demo: State = {
  profile: {
    name: "Maya Chen",
    email: "maya.chen@example.com",
    file: "Maya_Chen_Resume.pdf",
    project: "Campus Paths",
    notes: "Ask about flexible hours during exams.",
    resume:
      "Maya Chen\nmaya.chen@example.com\nUniversity of Waterloo · Computer Science\n\nProject: Campus Paths\nOur hackathon team built an interactive map of accessible routes around campus.\n\nSkills: TypeScript, React, Figma",
  },
  bank: {},
  drafts: {},
  receipts: {},
  bookmarks: [],
};
export function draft(state: State, form: Form, previous?: Draft): Draft {
  const answers: Answers = {},
    source: Answers = {};
  for (const { key } of form.fields) {
    if (previous && key in previous.answers) {
      answers[key] = previous.answers[key];
      source[key] = previous.source[key];
      continue;
    }
    if (key === "contribution") {
      const saved = state.bank[answers.project];
      answers[key] = saved?.text || "";
      source[key] = saved?.text ? "Answer bank · " + saved.from : "";
    } else if (key === "portfolio") {
      answers[key] = "";
      source[key] = "";
    } else {
      answers[key] = state.profile[key];
      source[key] = "My profile";
    }
  }
  return { form, answers, source, request: crypto.randomUUID() };
}
export async function importResume(file: File) {
  if (file.size > 4 * 1024 * 1024) throw Error("Choose a file under 4 MB.");
  let text = "";
  if (/\.txt$/i.test(file.name)) text = await file.text();
  else if (/\.pdf$/i.test(file.name)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const task = pdf.getDocument({ data: await file.arrayBuffer() });
    try {
      const doc = await task.promise;
      for (let page = 1; page <= Math.min(5, doc.numPages); page++) {
        const content = await (await doc.getPage(page)).getTextContent();
        text +=
          content.items
            .map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : " ") : ""))
            .join("") + "\n";
      }
    } finally {
      await task.destroy();
    }
  } else throw Error("Choose a PDF or text file.");
  if (!text.trim()) throw Error("No readable text. Paste your résumé below.");
  const lines = text.trim().split(/\r?\n/);
  const first = lines[0].trim();
  return {
    file: file.name,
    resume: text.trim().slice(0, 16000),
    name: /^[\p{L} .’'-]{2,80}$/u.test(first) ? first : "",
    email: text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] || "",
    project:
      text
        .match(/^\s*project\s*:\s*(.+)$/im)?.[1]
        ?.trim()
        .slice(0, 100) || "",
  };
}
