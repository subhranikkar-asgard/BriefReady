import { exportStem } from "../lib/handoff";
import { local } from "../lib/language";
import { useEffect, useLayoutEffect, useRef, useMemo, useState } from "react";
import { flushSync } from "react-dom";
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
  const [preview, show] = useState(false);
  const [printing, printMode] = useState(false);
  const current = useRef<typeof doc | null>(null);
  const generating = useRef(false);
  const article = useRef<HTMLElement>(null);
  useEffect(() => {
    if (preview) article.current?.scrollIntoView({ block: "start" });
  }, [preview]);
  useLayoutEffect(() => {
    current.current = doc;
    return () => {
      current.current = null;
    };
  }, [doc]);
  useEffect(() => {
    function before() {
      flushSync(() => printMode(true));
    }
    function after() {
      printMode(false);
    }
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  async function download() {
    if (generating.current) return;
    generating.current = true;
    wait(true);
    fail("");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const blob = await Promise.race([
        renderPDF(doc),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Error("timeout")), 50000);
        }),
      ]);
      if (current.current !== doc) {
        if (current.current)
          fail("Document changed. Download the updated version again.");
        return;
      }
      if ((await blob.slice(0, 5).text()) !== "%PDF-") throw Error();
      if (current.current !== doc) return;
      const url = URL.createObjectURL(blob);
      try {
        save(url, "pdf");
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    } catch {
      if (current.current)
        fail("Could not create this PDF. Retry Download PDF or choose Print.");
    } finally {
      clearTimeout(timer);
      generating.current = false;
      if (current.current) wait(false);
    }
  }
  const d = state.document ?? {};
  const change = (id: string, value?: string) => {
    const next = { ...d };
    if (value === undefined) delete next[id];
    else next[id] = value;
    edit(next);
  };
  const visible = doc.blocks.filter((b) => !b.hidden);
  const filename = (internal ? "Internal-" : "Client-") + exportStem(doc.title);
  function save(url: string, ext: string) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename + "." + ext;
    a.click();
  }
  return (
    <div className="studio-body export-center">
      <fieldset disabled={busy}>
        <div className="cluster">
          {["Client", "Internal"].map((t, i) => (
            <button
              key={t}
              aria-pressed={!!i === internal}
              onClick={() => {
                mode(!!i);
                fail("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <p>
          {internal
            ? "Private. Includes notes, evidence and technical analysis."
            : "Detailed client document. Brief and Email are compact copies of the same reviewed scope."}{" "}
          Edits here are specific to this export mode. Reset an edited section
          to refresh it from Review.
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
            /Outstanding questions|Pending decisions/.test(b.id) &&
            (b.hidden || b.generated !== b.body),
        ) && (
          <p role="alert">
            You have hidden or changed unresolved decisions. Verify these with
            the client before sharing.
          </p>
        )}
        {d[doc.key + "title"] !== undefined && (
          <p>
            Custom title · independent of the project name.{" "}
            <button onClick={() => change(doc.key + "title")}>
              Use project title
            </button>
          </p>
        )}
        {doc.blocks.some(
          (b) => d[b.id] !== undefined && b.generated !== b.body,
        ) && (
          <p role="status">
            Edited sections may be out of date. Compare with Review before
            sharing or reset individual sections.
          </p>
        )}
        <div className="cluster">
          <button
            className="primary"
            disabled={!visible.length || busy}
            onClick={download}
          >
            <Download />
            {busy ? "Preparing PDF…" : "Download PDF"}
          </button>
          <button
            aria-expanded={preview}
            aria-controls={preview ? "export-preview" : undefined}
            disabled={!visible.length && !preview}
            onClick={() => show(!preview)}
          >
            {preview ? "Close preview" : "Preview document"}
          </button>
        </div>
        <details className="secondary-exports">
          <summary>More export options</summary>
          <div className="cluster">
            <button
              disabled={!visible.length}
              onClick={() => {
                flushSync(() => printMode(true));
                try {
                  window.print();
                } finally {
                  printMode(false);
                }
              }}
            >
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
        </details>
        {error && <p role="alert">{error}</p>}
        <details className="customize">
          <summary>Customize sections</summary>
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
                  checked={d[b.id + ".hide"] === "no" || !b.hidden}
                  onChange={() =>
                    change(
                      b.id + ".hide",
                      d[b.id + ".hide"] === "no" || !b.hidden ? "yes" : "no",
                    )
                  }
                />{" "}
                Include section
              </label>
              {!b.body.trim() && (
                <small>
                  Empty sections are omitted. Add text to include this section.
                </small>
              )}
              <textarea
                aria-label={b.heading}
                placeholder="Add section text"
                value={d[b.id] ?? b.generated}
                maxLength={25000}
                onChange={(e) => change(b.id, e.target.value)}
              />
              {d[b.id] !== undefined && (
                <button onClick={() => change(b.id)}>Reset section</button>
              )}
            </details>
          ))}
        </details>
      </fieldset>
      {(preview || printing) && (
        <article
          ref={article}
          id="export-preview"
          className="print-document"
          aria-label="Document preview"
        >
          <small>
            {doc.brand} ·{" "}
            {internal ? "Private · Internal" : local("Client brief", doc.lang)}
          </small>
          <h2>{doc.title}</h2>
          {visible.map((b) => (
            <section key={b.id}>
              <h3>{b.heading}</h3>
              <p className="copy-text">{b.body}</p>
            </section>
          ))}
        </article>
      )}
    </div>
  );
}
