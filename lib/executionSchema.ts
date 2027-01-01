import { z } from "zod";
import { attachmentSchema } from "./agreement";
export const stages = [
  "Pending",
  "In progress",
  "Completed",
  "Submitted",
  "Client approved",
  "Payment confirmed",
] as const;
const line = z.string().max(4000);
const job = z.strictObject({
  stage: z.enum(stages).optional(),
  due: z.iso.date().or(z.literal("")).optional(),
  steps: z
    .array(
      z.strictObject({ text: z.string().min(1).max(400), done: z.boolean() }),
    )
    .optional(),
  owner: line.optional(),
  client: line.optional(),
  milestone: line.optional(),
  fee: z.string().max(15).optional(),
  currency: z
    .enum(["INR", "USD", "EUR", "GBP", "CAD", "AUD", "AED"])
    .optional(),
  link: line.optional(),
  proof: line.optional(),
  files: z.array(attachmentSchema).max(5).optional(),
  packet: z.uuid().optional(),
  signature: z.string().length(88).optional(),
  changes: z
    .array(z.strictObject({ at: z.number(), text: z.string() }))
    .optional(),
});
export const executionSchema = z.strictObject({
  baseline: z.array(
    z.strictObject({
      id: z.string(),
      statement: z.string(),
      criterion: z.string(),
    }),
  ),
  jobs: z.record(z.string(), job),
  received: z.array(z.string()),
  revisions: z.array(z.strictObject({ at: z.number(), text: z.string() })),
});
export type Execution = z.infer<typeof executionSchema>;
export type Job = z.infer<typeof job>;
export const plannerRequest = z.strictObject({
  purpose: z.enum(["steps", "next"]),
  text: z.string().min(1).max(10000),
  language: z.enum(["en", "bn", "hi"]).optional(),
});
export const advice = z.strictObject({
  suggestions: z.array(z.string().trim().min(1).max(400)).min(1).max(10),
});
export const plannerResponse = advice.extend({ source: z.literal("Gemini") });
