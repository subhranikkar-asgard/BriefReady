import { z } from "zod";
import { State, shape, requirements, dispositions } from "./contract";
import { Action, initial, reduceReview, safe } from "./review";

type Snapshot = { state: State; target?: string };
type Session = { state: State; undo: Snapshot[] };
export const emptySession: Session = { state: initial, undo: [] };
export function sessionReducer(
  session: Session,
  action: Action | { type: "undo" } | { type: "restore"; state: State },
): Session {
  const { state, undo } = session;
  if (action.type === "restore") return { state: action.state, undo: [] };
  if (action.type === "undo") {
    const prior = undo.at(-1);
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
    return { state: restored, undo: undo.slice(0, -1) };
  }
  const next = reduceReview(state, action);
  if (next === state) return session;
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
    state: next,
    undo: [...undo.slice(-19), { state, target: target?.id }],
  };
}

const item = shape.shape.items.element.extend({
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
const saved = z.strictObject({
  state: z.strictObject({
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
