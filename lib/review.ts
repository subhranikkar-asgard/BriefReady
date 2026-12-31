import { Item, Kind, State, priorities, unresolved } from "./contract";
import { make, span, verify } from "./verify";
import { bareReply } from "./answers";
export const initial: State = { items: [], sources: {}, generation: 0 };
export function timeline(s: State, item: Item) {
  const chain = [item];
  const seen = new Set([item.id]);
  while (chain[0].previous) {
    const previous = s.items.find((i) => i.id === chain[0].previous);
    if (!previous || seen.has(previous.id)) break;
    seen.add(previous.id);
    chain.unshift(previous);
  }
  return chain;
}
export function scopeChange(item: Item, kind: Kind) {
  if (item.status !== "approved") return null;
  if (item.kind === "exclusion" && kind === "work") return "Scope expansion";
  if (item.kind === "work" && kind === "exclusion") return "Scope reduction";
  return null;
}
export function reviewProgress(s: State) {
  const current = s.items.filter((i) => i.status !== "superseded");
  const reviewed = current.filter((i) => i.status !== "pending").length;
  const total = current.length;
  return {
    reviewed,
    total,
    approved: current.filter((i) => i.status === "approved").length,
    percent: total ? Math.round((reviewed / total) * 100) : 0,
  };
}
export function safe(i: Item, s: State) {
  const source = i.evidence[0]?.sourceId;
  return (
    !i.flags.length &&
    source &&
    i.evidence.every((e) => e.sourceId === source) &&
    s.sources[source] &&
    !verify(
      i,
      s.sources[source],
      i.evidence,
      i.previous ? timeline(s, i)[0] : undefined,
    ).length
  );
}
export type Change = {
  target: string;
  revision: number;
  kind: Kind;
  reply: string;
  statement: string;
  id: string;
};
export function applyDecision(s: State, c: Change) {
  const old = s.items.find((i) => i.id === c.target);
  if (
    !old ||
    old.revision !== c.revision ||
    !["approved", "pending"].includes(old.status) ||
    unresolved(c.kind) ||
    !c.statement.trim() ||
    !c.reply.trim() ||
    s.sources[c.id]
  )
    return s;
  const next = make(
    {
      kind: c.kind,
      topic: old.topic,
      statement: c.statement.trim(),
      priority: old.priority,
      question: null,
      quotes: [c.reply],
    },
    c.reply,
    [span(c.reply, 0, c.reply.length, c.id)],
    c.id,
    timeline(s, old)[0],
  );
  if (next.flags.length) return s;
  next.previous = old.id;
  next.impact = scopeChange(old, c.kind) ?? undefined;
  next.status = "approved";
  return {
    ...s,
    sources: { ...s.sources, [c.id]: c.reply },
    items: [
      ...s.items.map((i): Item =>
        i === old ? { ...i, status: "superseded" } : i,
      ),
      next,
    ],
  };
}
export type Action =
  | { type: "reset" }
  | { type: "load"; generation: number; text: string; items: Item[] }
  | { type: "save"; item: Item }
  | { type: "apply"; change: Change }
  | { type: "approve" | "reject"; id: string; revision: number };
export function reduceReview(s: State, a: Action): State {
  if (a.type === "reset") return { ...initial, generation: s.generation + 1 };
  if (a.type === "load")
    return a.generation === s.generation && !s.sources.original
      ? { ...s, sources: { original: a.text }, items: a.items }
      : s;
  if (a.type === "apply") return applyDecision(s, a.change);
  if (a.type === "save") {
    const old = s.items.find((i) => i.id === a.item.id);
    const item: Item = {
      ...a.item,
      status: "pending",
      revision: (old?.revision ?? -1) + 1,
    };
    return {
      ...s,
      items: old
        ? s.items.map((i) => (i === old ? item : i))
        : [item, ...s.items],
    };
  }
  return {
    ...s,
    items: s.items.map((i) =>
      i.id !== a.id ||
      i.revision !== a.revision ||
      i.status !== "pending" ||
      (a.type === "approve" && !safe(i, s))
        ? i
        : {
            ...i,
            status: a.type === "approve" ? "approved" : "rejected",
            revision: i.revision + 1,
          },
    ),
  };
}
export function deriveBrief(s: State) {
  const pending = s.items.filter((i) => i.status === "pending");
  const questionItems = pending
    .filter(
      (i) =>
        (i.kind === "missing" ||
          (i.evidence.length > 0 && i.evidence.length === i.quotes.length)) &&
        (i.question || (i.flags.length && !bareReply(i.statement))),
    )
    .sort(
      (a, b) =>
        priorities.indexOf(a.priority) - priorities.indexOf(b.priority) ||
        (a.evidence[0]?.start ?? Infinity) - (b.evidence[0]?.start ?? Infinity),
    );
  const questions = questionItems.map(
    (i) => i.question || "Could you clarify “" + i.statement + "”?",
  );
  const approved = (kind: Kind) =>
    s.items.filter(
      (i) => i.kind === kind && i.status === "approved" && safe(i, s),
    );
  const lines = (kind: Kind) => approved(kind).map((i) => i.statement);
  const taskItems = approved("work");
  const tasks = taskItems.map((i) => i.statement);
  const sections = (
    [
      ["Agreed work", tasks],
      ["Client to provide", lines("dependency")],
      ["Exclusions", lines("exclusion")],
      ["Constraints", lines("constraint")],
      ["Open questions", questions],
    ] as const
  ).filter(([, rows]) => rows.length);
  const list = (rows: string[]) => rows.map((x) => "• " + x).join("\n");
  const brief = sections
    .map(([title, rows]) => title + "\n" + list(rows))
    .join("\n\n");
  return {
    pending,
    sections,
    questionItems,
    questions,
    tasks,
    taskItems,
    brief,
    questionText: list(questions),
    taskText: tasks.map((x) => "☐ " + x).join("\n"),
  };
}
export function checklistChanges(before: State, after: State) {
  const prior = deriveBrief(before).taskItems;
  const proposed = deriveBrief(after).taskItems;
  // A reply supersedes exactly one item. Unchanged wording on that item is a no-op.
  const same = (a: Item, b: Item) =>
    (a.id === b.id || a.id === b.previous) && a.statement === b.statement;
  return {
    added: proposed
      .filter((b) => !prior.some((a) => same(a, b)))
      .map((i) => i.statement),
    removed: prior
      .filter((a) => !proposed.some((b) => same(a, b)))
      .map((i) => i.statement),
  };
}
