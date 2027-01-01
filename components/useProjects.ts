import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { liveQuery } from "dexie";
import {
  blank,
  checkpoint,
  commit,
  Conflict,
  library,
  migrate,
  type Payload,
  type Project,
} from "../lib/projects";

export function useProjects(
  { state, text, name }: Payload,
  load: (value: Payload) => void,
) {
  const data = useMemo(() => ({ state, text, name }), [state, text, name]);
  const [base, update] = useState<Project>();
  const active = useRef<Project | undefined>(undefined);
  const [rows, list] = useState<Project[]>([]);
  const [error, fail] = useState("");
  const [notice, notify] = useState("");
  const queue = useRef(Promise.resolve());
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const current = useRef(data);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    current.current = data;
  }, [data]);
  useEffect(() => {
    const subscription = liveQuery(() =>
      library.projects.orderBy("updated").reverse().toArray(),
    ).subscribe({
      next: (rows) => {
        list(rows);
        setReady(true);
      },
      error: () => {
        setReady(true);
        fail("Storage unavailable. Export JSON before leaving or retry.");
      },
    });
    return () => subscription.unsubscribe();
  }, [attempt]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => notify(""), 3200);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const dirty = base
    ? base.data.state !== data.state ||
      base.data.name !== data.name ||
      base.data.text !== data.text
    : !!(data.name || data.text);
  const remote = rows.find((x) => x.id === base?.id);
  const conflict =
    !!base && !!base.rev && ready && !!remote && remote.rev > base.rev;
  const save = useCallback((force = false) => {
    const expected = active.current;
    const target = current.current;
    if (!force && !expected && !target.text && !target.name)
      return queue.current;
    if (!expected) active.current = blank();
    const identity = active.current!.id;
    setSaving(true);
    queue.current = queue.current
      .then(async () => {
        const p = active.current;
        if (!p || p.id !== identity || (!force && p.data === target)) return;
        try {
          const saved = await commit({ ...p, data: target });
          if (active.current?.id !== identity) return;
          active.current = { ...saved, data: target };
          update(active.current);
          fail("");
        } catch (e) {
          fail(
            e instanceof Conflict
              ? "Changed in another tab"
              : "Cannot save this draft. Export a copy or retry after freeing storage.",
          );
        }
      })
      .finally(() => setSaving(false));
    return queue.current;
  }, []);
  useEffect(() => {
    if (!dirty || conflict || error) return;
    const timer = setTimeout(() => void save(), 400);
    const flush = () => {
      if (document.hidden) void save();
    };
    document.addEventListener("visibilitychange", flush);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [dirty, data, save, error, conflict]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function select(p?: Project) {
    active.current = p;
    update(p);
    fail("");
    const next = p?.data ?? blank().data;
    current.current = next;
    load(next);
  }
  async function flush() {
    if (dirty) await save();
    await queue.current;
    if (
      dirty &&
      current.current !== active.current?.data &&
      (current.current.text || current.current.name)
    )
      throw Error("Save or export the current draft first.");
    return active.current;
  }
  async function store(p: Project, open = true) {
    const saved = await commit(p);
    if (open) select(saved);
    notify("Project saved");
    return saved;
  }
  async function saveBaseline(label: string) {
    const project = await flush();
    if (!project || active.current !== project)
      throw Error("Save before applying changes.");
    const saved = await commit({
      ...project,
      versions: [...project.versions, checkpoint(project.data, label)],
    });
    if (active.current !== project) throw Error("The project changed.");
    active.current = { ...saved, data: project.data };
    update(active.current);
  }
  function detach() {
    active.current = undefined;
    update(undefined);
    fail("");
  }
  async function resolve(copy: boolean) {
    try {
      await queue.current;
      const p = active.current;
      if (copy) {
        const fresh = blank(current.current);
        await store({ ...fresh, versions: p?.versions ?? [] });
      } else {
        const row = p && (await library.projects.get(p.id));
        select(row ? migrate(row) : undefined);
      }
    } catch {
      fail("Cannot open this version. Export a copy first.");
    }
  }
  return {
    base,
    rows,
    ready,
    notice,
    notify,
    dirty,
    saving,
    error,
    conflict: conflict || error === "Changed in another tab",
    select,
    store,
    detach,
    saveBaseline,
    flush,
    resolve,
    retry: () => {
      fail("");
      retry((n) => n + 1);
      void save(true);
    },
    backup: () => ({ ...(base ?? blank()), data }),
  };
}
export type Projects = ReturnType<typeof useProjects>;
