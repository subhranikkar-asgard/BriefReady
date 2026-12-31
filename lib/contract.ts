import { z } from "zod";
export const labels = {
  work: "Requested work",
  dependency: "Client to provide",
  exclusion: "Exclusion",
  constraint: "Constraint",
  unclear: "Open question",
  missing: "Missing detail",
  conflict: "Conflict",
};
export type Kind = keyof typeof labels;
export const priorities = ["scope", "timing", "dependency", "other"] as const;
export const request = z.strictObject({
  text: z
    .string()
    .max(4000)
    .refine((s) => !!s.trim()),
});
const short = z.string().min(1).max(500).regex(/\S/);
export const shape = z.strictObject({
  items: z
    .array(
      z.strictObject({
        kind: z.enum(labelsKeys()),
        topic: short,
        statement: short,
        quotes: z.array(z.string().min(1).max(4000).regex(/\S/)).max(4),
        question: short.nullable(),
        priority: z.enum(priorities),
      }),
    )
    .min(1)
    .max(24),
});
export function labelsKeys() {
  return Object.keys(labels) as Kind[];
}
export const unresolved = (kind: Kind) =>
  ["unclear", "missing", "conflict"].includes(kind);
export const output = shape.refine((o) =>
  o.items.every(
    (i) =>
      unresolved(i.kind) === !!i.question &&
      (i.kind === "missing"
        ? !i.quotes.length
        : new Set(i.quotes).size >= (i.kind === "conflict" ? 2 : 1)),
  ),
);
export type Candidate = z.infer<typeof shape>["items"][number];
export type Span = {
  sourceId: string;
  start: number;
  end: number;
  quote: string;
};
export const requirements = [
  "Budget",
  "Launch or delivery",
  "Additional requirements",
] as const;
export const dispositions = ["Not applicable", "To be decided later"] as const;
export type Item = Candidate & {
  requirement?: (typeof requirements)[number];
  disposition?: (typeof dispositions)[number];
  id: string;
  revision: number;
  status: "pending" | "approved" | "superseded" | "rejected";
  evidence: Span[];
  flags: string[];
  previous?: string;
  impact?: "Scope expansion" | "Scope reduction";
};
export type State = {
  items: Item[];
  sources: Record<string, string>;
  generation: number;
};
