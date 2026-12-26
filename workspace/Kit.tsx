import { useState } from "react";
import { Upload, Trash2, Plus } from "lucide-react";
import { importResume } from "../src/model";
import { type Answer, type Profile } from "./workspace";
import { Field, CopyText } from "./fields";
export function ProfileForm({
  initial,
  save,
  dirty,
}: {
  initial: Profile;
  save: (p: Profile) => void;
  dirty: () => void;
}) {
  const [p, set] = useState(initial),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const input = (k: keyof Profile, label: string, type?: string) => (
    <Field
      label={label}
      type={type}
      value={p[k]}
      set={(v) => {
        dirty();
        set({ ...p, [k]: v });
      }}
    />
  );
  return (
    <form
      className="panel surface"
      onSubmit={(e) => {
        e.preventDefault();
        save(p);
      }}
    >
      <h2>Contact details</h2>
      <p className="muted">
        Use these details when preparing a job. Existing drafts keep their own copies.
      </p>
      <div className="pair">
        {input("name", "Full name")}
        {input("email", "Email", "email")}
        {input("phone", "Phone", "tel")}
        {input("location", "City or region")}
      </div>
      {input("portfolio", "Portfolio or LinkedIn", "url")}
      <h2 className="sub">Base résumé</h2>
      <label className="upload">
        <Upload size={17} />
        {busy ? "Reading…" : "Import PDF or TXT"}
        <input
          type="file"
          accept=".pdf,.txt"
          disabled={busy}
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (!file) return;
            wait(true);
            warn("");
            try {
              const info = await importResume(file);
              dirty();
              set((prev) => ({
                ...prev,
                resume: info.resume,
                name: prev.name || info.name,
                email: prev.email || info.email,
              }));
            } catch {
              warn(
                "No readable text. Choose a text-based PDF or TXT under 4 MB, or paste the text below.",
              );
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      <small>
        Imports text only, up to 5 pages and 16,000 characters. Verify formatting and contact details.
        Keep your original file for uploading.
      </small>
      {error && <p role="alert">{error}</p>}
      <Field
        label="Résumé text"
        value={p.resume}
        set={(v) => {
          dirty();
          set({ ...p, resume: v });
        }}
        rows={12}
      />
      <div className="actions">
        <button className="primary" disabled={busy}>
          Save profile
        </button>
      </div>
    </form>
  );
}
export function Bank({
  items,
  save,
  dirty,
}: {
  items: Answer[];
  save: (a: Answer[]) => void;
  dirty: () => void;
}) {
  const [list, set] = useState(items);
  function change(next: Answer[]) {
    dirty();
    set(next);
  }
  return (
    <form
      className="panel surface"
      onSubmit={(e) => {
        e.preventDefault();
        save(list);
      }}
    >
      <h2>Reusable answers</h2>
      <p className="muted">Save examples you’ve written. You choose which ones to copy into each job.</p>
      {list.map((a) => (
        <section className="entry" key={a.id}>
          <Field
            required
            label="Question or topic"
            value={a.question}
            set={(v) => change(list.map((i) => (i === a ? { ...i, question: v } : i)))}
          />
          <Field
            required
            label="Answer"
            rows={4}
            value={a.text}
            set={(v) => change(list.map((i) => (i === a ? { ...i, text: v } : i)))}
          />
          <div className="line">
            <CopyText value={a.text} />
            <button type="button" className="link" onClick={() => change(list.filter((i) => i !== a))}>
              <Trash2 size={15} />
              Remove
            </button>
          </div>
        </section>
      ))}
      <div className="actions">
        <button
          type="button"
          className="outline"
          onClick={() => change([...list, { id: crypto.randomUUID(), question: "", text: "" }])}
        >
          <Plus size={16} />
          Add answer
        </button>
        <button className="primary" disabled={list.some((a) => !a.text.trim() || !a.question.trim())}>
          Save answers
        </button>
      </div>
    </form>
  );
}
