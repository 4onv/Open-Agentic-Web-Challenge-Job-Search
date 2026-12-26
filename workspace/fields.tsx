import { useState, type ReactNode } from "react";
import { ArrowUpRight, Copy, Download, Printer } from "lucide-react";
import { safeLink, empty, download, type Role } from "./workspace";
export function Link({ to, children }: { to: string; children: ReactNode }) {
  return safeLink(to) ? (
    <a className="link" href={safeLink(to)} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={15} />
    </a>
  ) : null;
}
export function CopyText({ value }: { value: string }) {
  const [msg, set] = useState("Copy");
  return (
    <button
      className="link"
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          set("Copied");
        } catch {
          set("Select the text to copy");
        }
        setTimeout(() => set("Copy"), 2000);
      }}
    >
      <Copy size={15} />
      {msg}
    </button>
  );
}
export function Field({
  label,
  value,
  set,
  rows,
  type = "text",
  required = false,
  placeholder,
  readOnly = false,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  rows?: number;
  type?: string;
  required?: boolean;
  placeholder?: string;
  readOnly?: boolean;
}) {
  const props = {
    value,
    required,
    placeholder,
    readOnly,
    onChange: (e: { target: { value: string } }) => set(e.target.value),
  };
  return (
    <label>
      {label}
      {rows ? <textarea {...props} rows={rows} /> : <input {...props} type={type} />}
    </label>
  );
}
export function RoleFields({ r, set }: { r: Role; set: (v: Role) => void }) {
  function field(k: keyof typeof empty, label: string, req = true, rows?: number) {
    return (
      <Field
        label={label}
        required={req}
        value={String(r[k])}
        rows={rows}
        set={(v) => set({ ...r, [k]: v })}
        type={k === "apply" ? "url" : "text"}
        readOnly={r.feed}
      />
    );
  }
  return (
    <>
      {field("title", "Job title")}
      <div className="pair">
        {field("company", "Employer")}
        {field("location", "Location", false)}
      </div>
      {field("apply", "Employer application URL")}
      <small>
        Verify the employer and the exact form address. Only use public HTTPS links without login or
        invitation tokens.
      </small>
      {field("requirements", "Requirements and questions", true, 9)}
    </>
  );
}
export function DocumentEditor({
  label,
  text,
  set,
  name,
}: {
  label: string;
  text: string;
  set: (v: string) => void;
  name: string;
}) {
  return (
    <section>
      <Field label={label} rows={10} value={text} set={set} />
      {text.trim() && (
        <div className="tools">
          <CopyText value={text} />
          <button type="button" className="link" onClick={() => download(text, name)}>
            <Download size={15} />
            TXT
          </button>
          <button
            type="button"
            className="link"
            onClick={() => {
              const output = document.getElementById("print")!;
              output.textContent = text;
              const title = document.title;
              document.title = name;
              window.print();
              document.title = title;
              output.textContent = "";
            }}
          >
            <Printer size={15} />
            Print / PDF
          </button>
        </div>
      )}
    </section>
  );
}
