import { useEffect, useState, type Dispatch, lazy, Suspense } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Command,
  Folders,
  SlidersHorizontal,
  Redo2,
  Undo2,
  FileDown,
} from "lucide-react";
import { Modal } from "./Controls";
import { downloadJSON, titleOf } from "../lib/projects";
import type { Projects } from "./useProjects";
import type { State } from "../lib/contract";
import { sessionReducer } from "../lib/session";
const Library = lazy(() => import("./Library"));
const Manager = lazy(() =>
  import("./Manager").then((m) => ({ default: m.Manager })),
);
const Versions = lazy(() =>
  import("./Versions").then((m) => ({ default: m.Versions })),
);
const ExportCenter = lazy(() =>
  import("./ExportCenter").then((m) => ({ default: m.ExportCenter })),
);
const tools = [
  "Projects",
  "Readiness",
  "Requirements",
  "Questions",
  "Dependencies",
  "Risks",
  "Versions",
  "Export center",
];
type Props = {
  db: Projects;
  recovery: React.ReactNode;
  state: State;
  name: string;
  busy: boolean;
  reviewing: boolean;
  open: (id: string) => void;
  send: Dispatch<Parameters<typeof sessionReducer>[1]>;
  canUndo: boolean;
  canRedo: boolean;
};
export default function Studio({
  db,
  reviewing,
  recovery,
  state,
  name,
  busy,
  open,
  send,
  canUndo,
  canRedo,
}: Props) {
  const [tab, go] = useState(""),
    [collapsed, fold] = useState(false),
    [query, search] = useState("");
  const review = !!state.sources.original;
  const available = review ? tools : ["Projects"];

  useEffect(() => {
    function hotkey(e: KeyboardEvent) {
      if (
        busy ||
        !(e.ctrlKey || e.metaKey) ||
        (e.target instanceof HTMLElement &&
          e.target.closest("textarea,input,select,[contenteditable=true]"))
      )
        return;
      if (document.querySelector("dialog[open]")) return;
      const key = e.key.toLowerCase();
      if (key === "k") {
        e.preventDefault();
        search("");
        go("Commands");
      }
      if (key === "z" && review) {
        e.preventDefault();
        send({ type: e.shiftKey ? "redo" : "undo" });
      }
    }
    window.addEventListener("keydown", hotkey);
    return () => window.removeEventListener("keydown", hotkey);
  }, [review, send, busy]);
  const close = () => go("");
  const undo = (
    <>
      <button
        disabled={!canUndo}
        aria-label="Undo last edit"
        onClick={() => send({ type: "undo" })}
      >
        <Undo2 />
      </button>
      <button
        disabled={!canRedo}
        aria-label="Redo"
        onClick={() => send({ type: "redo" })}
      >
        <Redo2 />
      </button>
    </>
  );
  const info = db.conflict
    ? "Another tab saved changes. Choose a version."
    : db.error;
  return (
    <>
      <div className="project-strip">
        <button disabled={busy} onClick={() => go("Projects")}>
          <Folders />
          Projects{db.ready ? " · " + db.rows.length : ""}
        </button>
        <span
          className="save-state"
          role="status"
          title={db.base && titleOf(db.base)}
        >
          {info
            ? "Needs attention"
            : db.dirty || db.saving
              ? "Saving…"
              : db.base
                ? "Saved · " +
                  new Date(db.base.updated).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })
                : "Local autosave"}
        </span>
        {review && (
          <>
            <button onClick={() => go("Readiness")}>
              <SlidersHorizontal />
              Manage scope
            </button>
            <button onClick={() => go("Export center")}>
              <FileDown />
              Edit & export
            </button>
            {canRedo && !tab && (
              <button aria-label="Redo" onClick={() => send({ type: "redo" })}>
                <Redo2 />
              </button>
            )}
          </>
        )}
        <button
          aria-label="Command palette"
          aria-describedby="command-tip"
          title="Commands · Ctrl / Cmd + K"
          className="command-btn"
          disabled={busy}
          onClick={() => {
            search("");
            go("Commands");
          }}
        >
          <Command />
          <span role="tooltip" id="command-tip">
            Commands · Ctrl / ⌘ K
          </span>
        </button>
      </div>
      {reviewing && (
        <div className="scope-links" role="group" aria-label="Review tools">
          {tools.slice(1).map((t) => (
            <button
              key={t}
              aria-label={"Open " + t}
              onClick={() => {
                fold(false);
                go(t);
              }}
            >
              {t === "Export center" ? "Export" : t}
            </button>
          ))}
        </div>
      )}
      {db.notice && (
        <span className="toast" role="status">
          {db.notice}
        </span>
      )}
      {info && (
        <div className="storage-error cluster" role="alert">
          {info}
          {db.conflict ? (
            <>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Discard unsaved edits and load the latest saved version?",
                    )
                  )
                    void db.resolve(false);
                }}
              >
                Reload latest
              </button>
              <button onClick={() => void db.resolve(true)}>
                Save as copy
              </button>
            </>
          ) : (
            <button onClick={db.retry}>Retry save</button>
          )}
          <button onClick={() => downloadJSON(db.backup())}>
            Export unsaved JSON
          </button>
        </div>
      )}
      {tab && (
        <Modal
          title={
            tab === "Commands"
              ? "Commands"
              : tab === "Projects"
                ? "Project library"
                : tab
          }
          close={close}
        >
          <div
            className={
              tab === "Commands"
                ? "studio commands"
                : "studio" + (collapsed ? " compact" : "")
            }
          >
            {tab !== "Commands" && (
              <div className="rail">
                <button
                  aria-label="Toggle sidebar"
                  aria-expanded={!collapsed}
                  onClick={() => fold(!collapsed)}
                >
                  {collapsed ? <ChevronRight /> : <ChevronLeft />}
                </button>
                {!collapsed &&
                  available.map((t) => (
                    <button
                      key={t}
                      aria-pressed={t === tab}
                      onClick={() => go(t)}
                    >
                      {t}
                    </button>
                  ))}
                {review && undo}
              </div>
            )}
            <Suspense
              fallback={<div className="skeleton" aria-label="Loading tools" />}
            >
              {tab === "Commands" ? (
                <div className="studio-body">
                  <input
                    autoFocus
                    type="search"
                    aria-label="Search commands"
                    placeholder="Find a tool"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  {available
                    .filter((t) =>
                      t.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((t) => (
                      <button
                        key={t}
                        className="link-action"
                        onClick={() => go(t)}
                      >
                        {t}
                      </button>
                    ))}
                  <h3>Quick guide</h3>
                  <p>
                    Create a project or try the isolated restaurant tutorial
                    under Request → More examples. Analyse the request, review
                    the highlighted quotes, then open Edit & export to prepare a
                    client document.
                  </p>
                  <p>
                    Ctrl or ⌘ + K opens commands. Ctrl or ⌘ + Z undoes an edit.
                    Add Shift to redo. Shortcuts pause while typing.
                  </p>
                </div>
              ) : tab === "Projects" ? (
                <Library recovery={recovery} db={db} close={close} />
              ) : tab === "Versions" ? (
                <Versions db={db} close={close} />
              ) : tab === "Export center" ? (
                <ExportCenter
                  state={state}
                  name={name}
                  edit={(document) =>
                    send({ type: "annotate", patch: { document } })
                  }
                />
              ) : (
                <Manager
                  key={tab}
                  tab={tab}
                  state={state}
                  send={send}
                  open={(id) => {
                    close();
                    open(id);
                  }}
                />
              )}
            </Suspense>
          </div>
          {info && (
            <p role="alert">{info} Close this window for recovery options.</p>
          )}
        </Modal>
      )}
    </>
  );
}
