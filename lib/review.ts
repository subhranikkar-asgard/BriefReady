import { local } from "./language";
import { Item, Kind, State, priorities, unresolved } from "./contract";
import { make, span, verify } from "./verify";
import {
  bareReply,
  replySuggestion,
  asksForApprover,
  explicitApprover,
  contextualLine,
} from "./answers";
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
  const origin = timeline(s, old)[0];
  const suggestion = replySuggestion(origin, c.reply);
  if (
    suggestion?.issue ||
    (suggestion?.policy &&
      (c.kind !== "exclusion" || c.statement.trim() !== suggestion.statement))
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
  next.requirement = old.requirement;
  next.previous = old.id;
  next.impact = scopeChange(old, c.kind) ?? undefined;
  // A feature list requires individual review, even after the reply is applied.
  const features = suggestion?.features;
  const replacements: Item[] = features
    ? features.map((statement, index) => ({
        ...next,
        id: index ? c.id + "-" + index : c.id,
        kind: "work",
        statement,
        status: "pending",
      }))
    : [{ ...next, status: "approved" }];
  if (replacements.some((item) => s.items.some((i) => i.id === item.id)))
    return s;
  // A decision supersedes the old row. Follow its dependency edges, but
  // require fresh review of tests and risk mitigations on changed work.
  const details = { ...s.details };
  if (details[old.id]) {
    const { level, links, notes } = details[old.id];
    details[c.id] = { level, links, notes };
  }
  for (const [id, meta] of Object.entries(details)) {
    if (meta.links?.includes(old.id))
      details[id] = {
        ...meta,
        links: meta.links.flatMap((link) =>
          link === old.id ? replacements.map((r) => r.id) : [link],
        ),
        riskReviewed: false,
      };
  }
  return {
    ...s,
    details,
    sources: { ...s.sources, [c.id]: c.reply },
    items: [
      ...s.items.map((i): Item =>
        i === old ? { ...i, status: "superseded" } : i,
      ),
      ...replacements,
    ],
  };
}
export type Action =
  | {
      type: "disposition";
      id: string;
      revision: number;
      value: Item["disposition"];
    }
  | { type: "reset" }
  | {
      type: "load";
      generation: number;
      text: string;
      items: Item[];
      mode?: State["mode"];
    }
  | { type: "save"; item: Item }
  | { type: "decline"; id: string; reply: string }
  | { type: "apply"; change: Change }
  | { type: "approve" | "reject"; id: string; revision: number };
export function reduceReview(s: State, a: Action): State {
  if (a.type === "decline")
    return {
      ...s,
      events: [
        ...(s.events ?? []),
        {
          at: Date.now(),
          action: "Reviewer declined change",
          id: a.id,
          source: a.reply,
        },
      ],
    };
  if (a.type === "reset") return { ...initial, generation: s.generation + 1 };
  if (a.type === "load")
    return a.generation === s.generation && !s.sources.original
      ? {
          ...s,
          sources: { original: a.text },
          items: a.items,
          mode: a.mode,
          created: Date.now(),
        }
      : s;
  if (a.type === "apply") return applyDecision(s, a.change);
  if (a.type === "disposition") {
    const target = s.items.find((i) => i.id === a.id);
    if (
      !target?.requirement ||
      target.revision !== a.revision ||
      (target.status !== "pending" && !target.disposition)
    )
      return s;
    return {
      ...s,
      items: s.items.map((i): Item =>
        i !== target
          ? i
          : {
              ...i,
              disposition: a.value,
              status: a.value ? "rejected" : "pending",
              revision: i.revision + 1,
            },
      ),
    };
  }
  if (a.type === "save") {
    const old = s.items.find((i) => i.id === a.item.id);
    const item: Item = {
      ...a.item,
      requirement: old?.requirement ?? a.item.requirement,
      status: "pending",
      revision: (old?.revision ?? -1) + 1,
    };
    return {
      ...s,
      ...(old && s.details?.[old.id]
        ? {
            details: {
              ...s.details,
              [old.id]: {
                ...s.details[old.id],
                agreed: false,
                riskReviewed: false,
                followUp: undefined,
              },
            },
          }
        : {}),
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
        (s.order?.includes(a.id) ? s.order.indexOf(a.id) : Infinity) -
          (s.order?.includes(b.id) ? s.order.indexOf(b.id) : Infinity) ||
        Number(b.kind === "conflict") - Number(a.kind === "conflict") ||
        priorities.indexOf(a.priority) - priorities.indexOf(b.priority) ||
        (a.evidence[0]?.start ?? Infinity) - (b.evidence[0]?.start ?? Infinity),
    );
  const questions = questionItems.map(
    (i) =>
      s.details?.[i.id]?.followUp?.trim() ||
      i.question ||
      "Could you clarify “" + i.statement + "”?",
  );
  const decisions = s.items
    .filter(
      (i) =>
        i.status === "approved" &&
        safe(i, s) &&
        !(i.kind === "work" && s.details?.[i.id]?.level === "Won't Have"),
    )
    .map((item) => {
      const origin = timeline(s, item)[0];
      const reply = item.previous ? s.sources[item.evidence[0].sourceId] : "";
      const line = reply
        ? contextualLine(origin, reply, item.statement)
        : item.statement;
      const kind =
        (asksForApprover(origin) || explicitApprover.test(item.statement)) &&
        item.kind === "dependency"
          ? "approval"
          : item.kind;
      return { item, origin, reply, line, kind };
    });
  const answers = decisions
    .flatMap(({ item, origin, reply, line }) =>
      item.previous &&
      origin.question &&
      (origin.kind === "missing" ||
        (origin.evidence.length > 0 &&
          origin.evidence.length === origin.quotes.length))
        ? [
            {
              id: item.id,
              question:
                s.details?.[origin.id]?.followUp?.trim() || origin.question,
              reply,
              line,
            },
          ]
        : [],
    )
    .reverse();
  const group = (kind: Kind | "approval") =>
    decisions.filter((i) => i.kind === kind);
  function section<T extends string>(title: T, kind: Kind | "approval") {
    const entries = group(kind);
    return [
      title,
      entries.map((i) => i.line),
      entries.map((i) => i.item.id),
    ] as const;
  }
  const taskItems = group("work").map((i) => ({
    ...i.item,
    statement: i.line,
  }));
  const work = section("Agreed work", "work");
  const tasks = work[1];
  const exclusions = section("Exclusions", "exclusion");
  for (const i of s.items) {
    if (
      i.status === "approved" &&
      i.kind === "work" &&
      s.details?.[i.id]?.level === "Won't Have" &&
      safe(i, s)
    ) {
      exclusions[1].push("Deferred · " + i.statement);
      exclusions[2].push(i.id);
    }
  }
  const constraints = section("Constraints", "constraint");
  // One confirmed reply owns both lines so undo and supersession stay atomic.
  for (const { item, origin, reply } of group("exclusion")) {
    if (!reply) continue;
    const suggestion = replySuggestion(origin, reply);
    if (suggestion?.policy && item.statement === suggestion.statement) {
      constraints[1].push(suggestion.policy);
      constraints[2].push(item.id);
    }
  }
  for (const item of s.items) {
    if (item.requirement && item.disposition && item.status === "rejected") {
      constraints[1].push(item.requirement + " — " + item.disposition);
      constraints[2].push(item.id);
    }
  }
  const sections = (
    [
      work,
      section("Client to provide", "dependency"),
      section("Final approval", "approval"),
      exclusions,
      constraints,
      ["Open questions", questions, questionItems.map((i) => i.id)],
    ] as const
  ).filter(([, rows]) => rows.length);
  const list = (rows: string[]) => rows.map((x) => "• " + x).join("\n");
  const brief = sections
    .map(([title, rows]) => local(title, s.language) + "\n" + list(rows))
    .join("\n\n");
  return {
    language: s.language,
    pending,
    answers,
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
