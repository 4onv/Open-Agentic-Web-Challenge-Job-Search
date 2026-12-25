import { useState } from "react";
import { ShieldCheck } from "lucide-react";
export function Directory() {
  const [status, set] = useState("");
  async function lookup() {
    set("Looking up the demo publisher…");
    try {
      const response = await fetch(
        "https://api.nandaindex.org/api/v1/resolve?locator=urn:air:4onv.github.io:folio:recruiting",
        {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(5500),
        },
      );
      if (response.status === 404)
        return set("No listing found. This employer is a fictional demo.");
      if (!response.ok) throw Error();
      const entry = await response.json();
      set(
        entry.match === "exact"
          ? "Directory entry found. Confirm the employer separately before sharing details."
          : "No exact match. This demo employer is unverified.",
      );
    } catch {
      set("Directory unavailable. This demo employer is unverified.");
    }
  }
  return (
    <details className="directory">
      <summary>Check employer identity</summary>
      <p>
        These roles use Folio’s sandbox. A NANDA Index lookup sends only the
        public publisher ID, with no profile or application fields.
      </p>
      <button
        className="link"
        onClick={lookup}
        disabled={status.startsWith("Looking")}
      >
        <ShieldCheck size={17} />
        Check directory
      </button>
      <div role="status">{status}</div>
    </details>
  );
}
