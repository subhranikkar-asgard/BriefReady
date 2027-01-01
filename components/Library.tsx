import { useState, useDeferredValue } from "react";
import {
  Archive,
  Copy,
  Download,
  Trash2,
  Pencil,
  Plus,
  Upload,
} from "lucide-react";
import {
  blank,
  Conflict,
  downloadJSON,
  library,
  migrate,
  removeProject,
  titleOf,
  type Project,
} from "../lib/projects";
import type { Projects } from "./useProjects";
import { draftKey } from "../lib/session";

export default function Library({
  db,
  recovery,
  close,
}: {
  db: Projects;
  recovery: React.ReactNode;
  close: () => void;
}) {
  const [search, find] = useState(""),
    [filter, choose] = useState("Active"),
    [sort, order] = useState("Recent"),
    [problem, error] = useState(""),
    [busy, wait] = useState(false);
  const q = useDeferredValue(search.toLowerCase());
  async function run(action: () => Promise<void>) {
    if (busy) return;
    wait(true);
    error("");
    try {
      await action();
    } catch (e) {
      error(
        e instanceof Conflict
          ? "Updated elsewhere. Reopen the latest copy."
          : e instanceof Error && e.name === "Error"
            ? e.message
            : "Could not complete the action. Check the file and available storage.",
      );
    } finally {
      wait(false);
    }
  }
  function create() {
    void run(async () => {
      await db.flush();
      const p = blank();

      const n = prompt("Project name", "Untitled project")?.trim();
      if (!n) return;
      p.data.name = n.slice(0, 74);
      await db.store(p);
      close();
    });
  }
  const rows = db.rows
    .flatMap((raw) => {
      try {
        return [migrate(raw)];
      } catch {
        return [];
      }
    })
    .filter(
      (p) =>
        (filter === "All" || p.archived === (filter === "Archived")) &&
        (titleOf(p) + " " + p.data.text).toLowerCase().includes(q),
    );
  if (sort === "Name")
    rows.sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
  return (
    <fieldset disabled={busy} className="studio-body">
      <h3>Projects on this device</h3>
      <p>
        Autosaved in this browser. Export a private backup before switching
        devices or clearing site data.
      </p>
      <div className="cluster">
        <button className="primary" onClick={() => create()}>
          <Plus />
          New project
        </button>

        <label className="file-btn">
          <Upload size={16} /> Import JSON
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file)
                void run(async () => {
                  if (file.size > 10 * 1024 * 1024)
                    throw Error("Choose a JSON file up to 10 MB.");
                  let p: Project;
                  try {
                    p = migrate(JSON.parse(await file.text()));
                  } catch {
                    throw Error(
                      "Invalid or unsupported project. No drafts changed.",
                    );
                  }
                  if (
                    !confirm(
                      "Import as a separate project? This file may contain private notes. Verify decisions with the sender.",
                    )
                  )
                    return;
                  await db.flush();
                  await db.store({
                    ...p,
                    id: crypto.randomUUID(),
                    rev: 0,
                    archived: false,
                  });
                  close();
                });
            }}
          />
        </label>
      </div>
      <div className="cluster">
        <input
          type="search"
          aria-label="Search projects"
          placeholder="Search projects"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <select
          aria-label="Project filter"
          value={filter}
          onChange={(e) => choose(e.target.value)}
        >
          {["Active", "Archived", "All"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Sort projects"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          <option>Recent</option>
          <option>Name</option>
        </select>
      </div>
      {!db.ready ? (
        <div className="skeleton" />
      ) : (
        !rows.length && (
          <p>No matching drafts. Start a project or change your filters.</p>
        )
      )}
      {db.rows.map((raw) => {
        try {
          migrate(raw);
          return null;
        } catch {
          return (
            <div key={raw.id} className="box">
              Unreadable or newer draft • kept unchanged
              <button onClick={() => downloadJSON(raw)}>Export original</button>
              <button
                onClick={() =>
                  run(async () => {
                    const old = await library.backup.get(raw.id);
                    if (!old)
                      throw Error(
                        "No earlier copy available. Keep the original export.",
                      );
                    await db.flush();
                    await db.store({
                      ...migrate(old),
                      id: crypto.randomUUID(),
                      rev: 0,
                    });
                    close();
                  })
                }
              >
                Recover previous copy
              </button>
            </div>
          );
        }
      })}
      {rows.map((p) => (
        <div key={p.id} className="box">
          <button
            className="link-action"
            onClick={() =>
              run(async () => {
                await db.flush();
                const latest = await library.projects.get(p.id);
                if (!latest) throw Error("Draft no longer available.");
                db.select(migrate(latest));
                close();
              })
            }
          >
            {titleOf(p)}
          </button>
          <small>
            {p.id === db.base?.id ? "Current · " : ""}
            {p.archived ? "Archived · " : ""}
            {new Date(p.updated).toLocaleString()} · {p.data.state.items.length}{" "}
            items · {p.versions.length} versions
          </small>
          <details
            className="project-actions"
            onKeyDown={(e) => {
              if (e.key === "Escape" && e.currentTarget.open) {
                e.preventDefault();
                e.stopPropagation();
                e.currentTarget.open = false;
                e.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary>Project actions</summary>
            <div className="cluster">
              {(
                [
                  "Rename",
                  "Duplicate",
                  p.archived ? "Unarchive" : "Archive",
                  "Export JSON",
                  "Delete",
                ] as const
              ).map((label, i) => {
                const Icon = [Pencil, Copy, Archive, Download, Trash2][i];
                return (
                  <button
                    key={label}
                    onClick={(event) => {
                      const summary = event.currentTarget
                        .closest("details")
                        ?.querySelector("summary");
                      summary?.focus();
                      void run(async () => {
                        await db.flush();
                        const current = db.base?.id === p.id;
                        const record = migrate(
                          await library.projects.get(p.id),
                        );
                        if (record.rev !== p.rev) throw new Conflict();
                        if (i === 0) {
                          const name = prompt(
                            "Rename project",
                            titleOf(p),
                          )?.trim();
                          if (name)
                            await db.store(
                              {
                                ...p,
                                data: { ...p.data, name: name.slice(0, 74) },
                              },
                              current,
                            );
                        }
                        if (i === 1)
                          await db.store(
                            {
                              ...p,
                              id: crypto.randomUUID(),
                              rev: 0,
                              archived: false,
                              data: {
                                ...p.data,
                                name: ("Copy · " + titleOf(p)).slice(0, 74),
                              },
                            },
                            false,
                          );
                        if (i === 2)
                          await db.store(
                            { ...p, archived: !p.archived },
                            current,
                          );
                        if (i === 3) downloadJSON(record);
                        if (
                          i === 4 &&
                          confirm(
                            "Delete “" +
                              titleOf(p) +
                              "” and all its versions from this device?",
                          )
                        ) {
                          await removeProject(p);
                          if (current) db.select();
                          db.notify("Project deleted");
                        }
                      });
                    }}
                  >
                    <Icon />
                    {label}
                  </button>
                );
              })}
            </div>
          </details>
        </div>
      ))}
      <details>
        <summary>Settings & data</summary>
        {recovery && (
          <>
            <p>
              Autosave keeps this project in this browser. Save in tab adds a
              separate recovery copy of this review until the tab closes.
            </p>
            {recovery}
          </>
        )}
        <p>
          JSON backups include sources, decision history, private notes and
          versions. Signed agreements and signing keys are kept separately under
          Agreements.
        </p>
        <button
          onClick={() =>
            run(async () => {
              if (
                !confirm(
                  "Permanently remove all supported projects, versions, recovery copies and this tab’s saved draft? Separate agreements and unreadable or newer records are retained.",
                )
              )
                return;
              await db.flush();
              await library.transaction(
                "rw",
                library.projects,
                library.backup,
                async () => {
                  for (const row of await library.projects.toArray()) {
                    try {
                      migrate(row);
                    } catch {
                      continue;
                    }
                    await library.projects.delete(row.id);
                    await library.backup.delete(row.id);
                  }
                },
              );
              db.select();
              sessionStorage.removeItem(draftKey);
              db.notify("Local projects cleared");
            })
          }
        >
          Clear project data
        </button>
      </details>
      {problem && <p role="alert">{problem}</p>}
    </fieldset>
  );
}
