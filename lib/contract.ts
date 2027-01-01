import { z } from "zod";
// Avoid dynamic code generation under the browser content security policy.
if (typeof window !== "undefined") z.config({ jitless: true });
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
export const requestLimit = 10_000;
const language = z.enum(["en", "bn", "hi"]);
export type Language = z.infer<typeof language>;
const sourceRef = z.strictObject({
  start: z.int().nonnegative(),
  end: z.int().positive(),
  label: z.string().max(50),
});
export type SourceRef = z.infer<typeof sourceRef>;
export const request = z.strictObject({
  language: language.optional(),
  text: z
    .string()
    .max(requestLimit)
    .refine((s) => s.length <= requestLimit && !!s.trim()),
});
const short = z.string().min(1).max(500).regex(/\S/);
export const shape = z.strictObject({
  items: z
    .array(
      z.strictObject({
        kind: z.enum(labelsKeys()),
        topic: short,
        statement: short,
        quotes: z.array(z.string().min(1).max(requestLimit).regex(/\S/)).max(4),
        question: short.nullable(),
        priority: z.enum(priorities),
      }),
    )
    .min(0)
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
export const levels = [
  "Must Have",
  "Should Have",
  "Could Have",
  "Won't Have",
] as const;
const annotation = z.strictObject({
  level: z.enum(levels).optional(),
  notes: z.string().max(4000).optional(),
  blocking: z.boolean().optional(),
  links: z.array(z.string()).max(400).optional(),
  criterion: z.string().max(1500).optional(),
  agreed: z.boolean().optional(),
  assumption: z.enum(["Proposed", "Confirmed", "Rejected"]).optional(),
  riskReviewed: z.boolean().optional(),
  metric: z.string().max(1000).optional(),
  followUp: z.string().max(500).optional(),
  partial: z.string().max(4000).optional(),
});
export type Annotation = z.infer<typeof annotation>;
import { executionSchema } from "./executionSchema";
export const extras = z.strictObject({
  execution: executionSchema.optional(),
  language: language.optional(),
  references: z.array(sourceRef).max(10000).optional(),
  mode: z.enum(["Gemini", "Rules", "Manual"]).optional(),
  details: z.record(z.string(), annotation).optional(),
  order: z.array(z.string()).optional(),
  document: z.record(z.string(), z.string().max(25000)).optional(),
  events: z
    .array(
      z.strictObject({
        at: z.number(),
        id: z.string(),
        action: z.string(),
        source: z.string(),
      }),
    )
    .optional(),
  created: z.number().optional(),
});
export type Extras = z.infer<typeof extras>;
export type State = Extras & {
  items: Item[];
  sources: Record<string, string>;
  generation: number;
};
