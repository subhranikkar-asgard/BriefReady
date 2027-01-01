import { z } from "zod";
import {
  State,
  shape,
  requirements,
  dispositions,
  extras,
  type Extras,
} from "./contract";
import { Action, initial, reduceReview, safe } from "./review";

type Snapshot = { state: State; target?: string };
type Session = { state: State; undo: Snapshot[]; redo?: Snapshot[] };
export const emptySession: Session = { state: initial, undo: [] };
export function sessionReducer(
  session: Session,
  action:
    | Action
    | { type: "batch"; actions: Action[] }
    | { type: "annotate"; patch: Extras }
    | { type: "undo" }
    | { type: "redo" }
    | { type: "restore"; state: State },
): Session {
  const { state, undo } = session;
  if (action.type === "restore") return { state: action.state, undo: [] };
  if (action.type === "undo" || action.type === "redo") {
    const redo = session.redo ?? [];
    const prior = (action.type === "undo" ? undo : redo).at(-1);
    if (!prior) return session;
    const restored = {
      ...prior.state,
      items: prior.state.items.map((i) =>
        i.id === prior.target
          ? {
              ...i,
              revision:
                Math.max(
                  i.revision,
                  state.items.find((x) => x.id === i.id)?.revision ?? 0,
                ) + 1,
            }
          : i,
      ),
    };
    const reverse = { state, target: prior.target };
    return action.type === "undo"
      ? { state: restored, undo: undo.slice(0, -1), redo: [...redo, reverse] }
      : { state: restored, undo: [...undo, reverse], redo: redo.slice(0, -1) };
  }
  if (action.type === "annotate" && action.patch.execution) {
    const execution = action.patch.execution;
    // A signed handoff cannot be rolled back by undoing a text field.
    const external = Object.entries(execution.jobs).some(([id, job]) => {
      const prior = state.execution?.jobs[id];
      return (
        job.packet &&
        (job.signature !== prior?.signature ||
          (prior?.stage === "Submitted" && job.stage !== "Submitted") ||
          (prior?.stage !== "Payment confirmed" &&
            job.stage === "Payment confirmed"))
      );
    });
    if (external) return { state: { ...state, ...action.patch }, undo: [] };
  }
  if (action.type === "annotate")
    return {
      state: { ...state, ...action.patch },
      undo: [...undo.slice(-19), { state }],
    };
  if (action.type === "batch") {
    const next = action.actions.reduce(
      (s, a) => sessionReducer(s, a),
      session,
    ).state;
    return next === state
      ? session
      : { state: next, undo: [...undo.slice(-19), { state }] };
  }
  const next = reduceReview(state, action);
  if (next === state) return session;
  if (action.type === "decline") return { ...session, state: next };
  if (action.type === "load" || action.type === "reset")
    return { state: next, undo: [] };
  const id =
    action.type === "apply"
      ? action.change.target
      : action.type === "save"
        ? action.item.id
        : action.id;
  const target = state.items.find((i) => i.id === id);
  if (target && next.items.includes(target)) return session;
  return {
    state: {
      ...next,
      events: [
        ...(state.events ?? []),
        {
          id,
          action:
            action.type === "apply"
              ? "Reviewer applied reply"
              : action.type === "disposition"
                ? (action.value ?? "Reopened")
                : action.type,
          source:
            action.type === "apply"
              ? action.change.reply
              : target?.evidence.map((e) => e.quote).join(" / ") ||
                target?.question ||
                "",
          at: Date.now(),
        },
      ],
    },
    undo: [...undo.slice(-19), { state, target: target?.id }],
  };
}

export const item = shape.shape.items.element.extend({
  requirement: z.enum(requirements).optional(),
  disposition: z.enum(dispositions).optional(),
  id: z.string(),
  status: z.enum(["pending", "approved", "superseded", "rejected"]),
  revision: z.int().nonnegative(),
  previous: z.string().optional(),
  impact: z.enum(["Scope expansion", "Scope reduction"]).optional(),
  topic: z.string(),
  statement: z.string(),
  question: z.string().nullable(),
  quotes: z.array(z.string()),
  flags: z.array(z.string()),
  evidence: z.array(
    z.strictObject({
      start: z.int(),
      end: z.int(),
      quote: z.string(),
      sourceId: z.string(),
    }),
  ),
});
export function analysisItems(raw: unknown, text: string) {
  const result = z.array(item).min(1).safeParse(raw);
  if (
    !result.success ||
    new Set(result.data.map((i) => i.id)).size !== result.data.length ||
    result.data.some(
      (i) =>
        !i.id.trim() ||
        i.status !== "pending" ||
        i.quotes.some((q) => !q.trim() || !text.includes(q)) ||
        i.evidence.some(
          (e) =>
            e.sourceId !== "original" ||
            e.start < 0 ||
            e.end > text.length ||
            !e.quote.trim() ||
            text.slice(e.start, e.end) !== e.quote,
        ),
    )
  )
    throw Error("Could not verify the response.");
  return result.data;
}
export const saved = z.strictObject({
  state: extras.extend({
    items: z.array(item),
    sources: z.record(z.string(), z.string()),
    generation: z.int(),
  }),
  name: z.string().max(74),
});
export const draftKey = "briefready.tab.v1";
export function readDraft(raw: string) {
  const { state, name } = saved.parse(JSON.parse(raw));
  if (
    !state.sources.original?.trim() ||
    new Set(state.items.map((i) => i.id)).size !== state.items.length ||
    state.items.some(
      (i) =>
        (i.previous && !state.items.some((p) => p.id === i.previous)) ||
        i.evidence.some(
          (e) =>
            !state.sources[e.sourceId] ||
            state.sources[e.sourceId].slice(e.start, e.end) !== e.quote,
        ) ||
        (i.status === "approved" && !safe(i, state)),
    )
  )
    throw Error("Invalid draft");
  return { state, name };
}
