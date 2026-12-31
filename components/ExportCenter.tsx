import { useEffect, useMemo, useState } from "react";
import type { State } from "../lib/contract";
import { buildDocument, markdown } from "../lib/document";
import { renderPDF } from "../lib/renderPdf";
import { Download, Printer } from "lucide-react";
export function ExportCenter({
  state,
  name,
  edit,
}: {
  state: State;
  name: string;
  edit: (document: Record<string, string>) => void;
}) {
  const [internal, mode] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const doc = useMemo(
    () => buildDocument(state, name, internal),
    [state, name, internal],
  );
  const [preview, show] = useState<{ doc: typeof doc; url: string }>();
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  const d = state.document ?? {};
  const change = (id: string, value?: string) => {
    const next = { ...d };
    if (value === undefined) delete next[id];
    else next[id] = value;
    edit(next);
  };
  const visible = doc.blocks.filter((b) => !b.hidden);
  const filename =
    (internal ? "Internal-" : "Client-") +
    doc.title.replace(/[^\p{L}\p{N}]+/gu, "-");
  function save(url: string, ext: string) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename + "." + ext;
    a.click();
  }
  return (
    <div className="studio-body">
      <div className="cluster">
        {["Client", "Internal"].map((t, i) => (
          <button
            key={t}
            aria-pressed={!!i === internal}
            onClick={() => {
              mode(!!i);
              show(undefined);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <p>
        {internal
          ? "Private. Includes notes, evidence and technical analysis."
          : "Client-safe fields only. Review all text you add before sharing."}{" "}
        Edits here are specific to this export mode. Reset an edited section to
        refresh it from Review.
      </p>
      <div className="pair">
        <label>
          Document title
          <input
            maxLength={150}
            value={d[doc.key + "title"] ?? doc.title}
            onChange={(e) => change(doc.key + "title", e.target.value)}
          />
        </label>
        <label>
          Brand
          <input
            maxLength={60}
            value={d[doc.key + "brand"] ?? doc.brand}
            onChange={(e) => change(doc.key + "brand", e.target.value)}
          />
        </label>
      </div>
      {doc.blocks.some(
        (b) =>
          b.generated &&
          /Outstanding questions|Pending decisions/.test(b.heading) &&
          (b.hidden || b.generated !== b.body),
      ) && (
        <p role="alert">
          You have hidden or changed unresolved decisions. Verify these with the
          client before sharing.
        </p>
      )}
      <div className="cluster">
        <button
          disabled={!visible.length || busy}
          className="primary"
          onClick={async () => {
            wait(true);
            fail("");
            try {
              const blob = await renderPDF(doc);
              show({ doc, url: URL.createObjectURL(blob) });
            } catch {
              fail(
                "Could not create this PDF. Use Print or retry with shorter sections.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          {busy ? "Preparing PDF…" : "Preview PDF"}
        </button>
        <button disabled={!visible.length} onClick={() => window.print()}>
          <Printer />
          Print
        </button>
        <button
          disabled={!visible.length}
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([markdown(doc)], {
                type: "text/markdown;charset=utf-8",
              }),
            );
            save(url, "md");
            setTimeout(() => URL.revokeObjectURL(url), 3000);
          }}
        >
          Export Markdown
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {preview && preview.doc === doc && (
        <>
          <iframe title="PDF preview" src={preview.url} />
          <button className="primary" onClick={() => save(preview.url, "pdf")}>
            <Download />
            Download PDF
          </button>
        </>
      )}
      <h3>Sections</h3>
      {doc.blocks.map((b) => (
        <details key={b.id}>
          <summary>
            {b.heading}
            {b.hidden ? " · Hidden" : ""}
            {d[b.id] !== undefined ? " · Edited" : ""}
          </summary>
          <label>
            <input
              type="checkbox"
              checked={!b.hidden}
              onChange={() =>
                change(b.id + ".hide", b.hidden ? undefined : "yes")
              }
            />{" "}
            Include section
          </label>
          <textarea
            aria-label={b.heading}
            value={b.body}
            maxLength={25000}
            onChange={(e) => change(b.id, e.target.value)}
          />
          {d[b.id] !== undefined && (
            <button onClick={() => change(b.id)}>Reset section</button>
          )}
        </details>
      ))}
      <article className="print-document">
        <small>
          {doc.brand} · {internal ? "Private · Internal" : "Client brief"}
        </small>
        <h2>{doc.title}</h2>
        {visible.map((b) => (
          <section key={b.id}>
            <h3>{b.heading}</h3>
            <p className="copy-text">{b.body}</p>
          </section>
        ))}
      </article>
    </div>
  );
}
