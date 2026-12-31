import Dexie, { type Table } from "dexie";
import { z } from "zod";
import { saved, readDraft } from "./session";
import { initial } from "./review";
import type { State } from "./contract";

const payload = saved
  .extend({ text: z.string().max(100000), name: z.string().max(100) })
  .superRefine((v, ctx) => {
    const { state: s, text } = v;
    if (!s.sources.original) {
      if (s.items.length || Object.keys(s.sources).length)
        ctx.addIssue({ code: "custom", message: "Missing original" });
      return;
    }
    try {
      if (
        s.sources.original !== text ||
        s.items.length > 1000 ||
        s.items.some(
          (i) =>
            !i.id ||
            ["__proto__", "constructor", "prototype"].includes(i.id) ||
            i.evidence.some(
              (e) =>
                e.start < 0 ||
                e.end <= e.start ||
                e.end > s.sources[e.sourceId].length,
            ),
        )
      )
        throw Error();
      const ids = new Set(s.items.map((i) => i.id));
      if (
        s.order?.some((id) => !ids.has(id)) ||
        Object.entries(s.details ?? {}).some(
          ([id, m]) => !ids.has(id) || m.links?.some((link) => !ids.has(link)),
        )
      )
        throw Error();
      readDraft(JSON.stringify({ name: "", state: s }));
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "Invalid review or source evidence",
      });
    }
  });
export type Payload = { name: string; text: string; state: State };
const snapshot = z.strictObject({
  label: z.string().min(1).max(100),
  at: z.number(),
  data: payload,
});
export const projectSchema = z.strictObject({
  schema: z.literal(2),
  id: z.string().min(1),
  rev: z.int().nonnegative(),
  updated: z.number(),
  archived: z.boolean(),
  data: payload,
  versions: z.array(snapshot),
});
export type Project = z.infer<typeof projectSchema>;
export const blank = (
  data: Payload = { name: "", text: "", state: initial },
): Project => ({
  schema: 2,
  id: crypto.randomUUID(),
  rev: 0,
  updated: Date.now(),
  archived: false,
  data,
  versions: [],
});
export function migrate(value: unknown): Project {
  const old = z
    .strictObject({
      schema: z.literal(1).optional(),
      id: z.string().optional(),
      rev: z.number().optional(),
      updated: z.number().optional(),
      state: saved.shape.state,
      name: z.string(),
    })
    .safeParse(value);
  if (!old.success) return projectSchema.parse(value);
  const { id, rev, updated, name, state } = old.data;
  const next = blank({ name, state, text: state.sources.original ?? "" });
  return projectSchema.parse({
    ...next,
    id: id ?? next.id,
    rev: rev ?? 0,
    updated: updated ?? next.updated,
  });
}
class Library extends Dexie {
  projects!: Table<Project, string>;
  backup!: Table<Project, string>;
  constructor() {
    super("BriefReadyProjects");
    this.version(1).stores({ projects: "id,updated" });
    this.version(2)
      .stores({ projects: "id,updated", backup: "id" })
      .upgrade((tx) =>
        tx
          .table("projects")
          .toCollection()
          .modify(function (value, ref) {
            if (value.schema === 1 || !value.schema)
              try {
                ref.value = migrate(value);
              } catch {
                /* Leave damaged originals available for export. */
              }
          }),
      );
  }
}
export const library = new Library();
export class Conflict extends Error {}
export function checkpoint(data: Payload, label: string) {
  return { data: structuredClone(data), label, at: Date.now() };
}
export async function commit(p: Project) {
  const next = projectSchema.parse({
    ...p,
    rev: p.rev + 1,
    updated: Date.now(),
  });
  return library.transaction(
    "rw",
    library.projects,
    library.backup,
    async () => {
      const old = await library.projects.get(p.id);
      if (
        (old?.rev ?? 0) !== p.rev ||
        (!old && p.rev > 0) ||
        (old && old.schema !== 2)
      )
        throw new Conflict();
      if (old) await library.backup.put(projectSchema.parse(old));
      await library.projects.put(next);
      return next;
    },
  );
}
export async function removeProject(p: Project) {
  await library.transaction(
    "rw",
    library.projects,
    library.backup,
    async () => {
      const old = await library.projects.get(p.id);
      if (old?.rev !== p.rev) throw new Conflict();
      await library.projects.delete(p.id);
      await library.backup.delete(p.id);
    },
  );
}
export function downloadJSON(value: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value)], { type: "application/json" }),
  );
  a.download = "BriefReady-project.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export const titleOf = (p: Project) =>
  p.data.name || p.data.text.slice(0, 52) || "Untitled project";
