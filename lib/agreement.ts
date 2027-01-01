import { z } from "zod";

const name = z.string().trim().min(1).max(100);
const role = z.enum(["Client", "Freelancer"]);
export type Role = z.infer<typeof role>;
export const opposite = (r: Role): Role =>
  r === "Client" ? "Freelancer" : "Client";
const header = z.strictObject({
  format: z.literal("BriefReady/1"),
  id: z.uuid(),
  project: name,
  Client: name,
  Freelancer: name,
  currency: z.enum(["INR", "USD", "EUR", "GBP", "CAD", "AUD", "AED"]),
});
export type Header = z.infer<typeof header>;
export const attachmentSchema = z.strictObject({
  name: z
    .string()
    .max(180)
    .regex(
      /^[^/\\\u0000-\u001f\u202a-\u202e\u2066-\u2069]+\.(png|jpe?g|webp|pdf|txt)$/i,
    ),
  data: z
    .string()
    .max(4200000)
    .regex(
      /^data:(image\/(png|jpeg|webp)|application\/pdf|text\/plain);base64,[A-Za-z0-9+/]+=*$/,
    ),
});
export type Attachment = z.infer<typeof attachmentSchema>;
const description = z.string().trim().min(1).max(16000);
const proposal = z.strictObject({
  action: z.literal("Propose"),
  kind: z.enum(["Project", "Change", "New request"]),
  scope: description,
  owner: name,
  amount: z.number().int().min(-99999999999).max(99999999999),
  delivery: name,
  terms: description,
  files: z.array(attachmentSchema).max(5),
});
const decision = z.discriminatedUnion("action", [
  proposal,
  z.strictObject({ action: z.literal("Approve") }),
  z.strictObject({ action: z.literal("Request edits"), note: description }),
]);
export type Decision = z.infer<typeof decision>;
export type Proposal = z.infer<typeof proposal>;
const entry = z.strictObject({
  role,
  at: z.iso.datetime(),
  publicKey: z.base64().length(88),
  decision,
  signature: z.base64().length(88),
});
type Entry = z.infer<typeof entry>;
const schema = z.strictObject({
  header,
  entries: z.array(entry).min(1).max(120),
});
export type Agreement = z.infer<typeof schema>;
export const maxBytes = 12 * 1024 * 1024;
export const money = (h: Header, n: number) =>
  new Intl.NumberFormat(h.currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: h.currency,
  }).format(n / 100);
export function cents(value: string) {
  if (!/^-?\d{1,9}(\.\d{1,2})?$/.test(value))
    throw Error("Enter an amount with up to two decimal places.");
  return Math.round(Number(value) * 100);
}
export function summary(a: Agreement) {
  let total = 0,
    approved = 0;
  for (const [i, e] of a.entries.entries()) {
    const previous = a.entries[i - 1]?.decision;
    if (e.decision.action === "Approve" && previous?.action === "Propose") {
      total += previous.amount;
      approved++;
    }
  }
  const last = a.entries.at(-1);
  return {
    total,
    approved,
    last,
    pending: last?.decision.action === "Propose" ? last : undefined,
  };
}
export function nextRole(a: Agreement) {
  const { last } = summary(a);
  return !last || last.decision.action === "Approve"
    ? undefined
    : opposite(last.role);
}
function validateNext(a: Agreement, r: Role, d: Decision, key: string) {
  const { last, pending, approved, total } = summary(a);
  if (a.header.Client.toLowerCase() === a.header.Freelancer.toLowerCase())
    throw Error("Enter distinct names for both parties.");
  if (a.entries.some((e) => (e.role === r) !== (e.publicKey === key)))
    throw Error(
      "Use the original browser for this signer. Each party needs a separate browser profile.",
    );
  if (nextRole(a) && nextRole(a) !== r)
    throw Error("Waiting for the other party.");
  if (d.action === "Propose") {
    if (pending || (d.kind === "Project") !== !approved || total + d.amount < 0)
      throw Error(
        "Check the request type and price. The agreed total cannot be negative.",
      );
    if (
      last?.decision.action === "Request edits" &&
      a.entries.at(-2)?.role !== r
    )
      throw Error("Only the proposer can revise this request.");
  } else if (!pending) throw Error("There is no request awaiting approval.");
}
const algorithm = { name: "ECDSA", namedCurve: "P-256" };
const signing = { name: "ECDSA", hash: "SHA-256" };
export const makeKey = () =>
  crypto.subtle.generateKey(algorithm, false, [
    "sign",
    "verify",
  ]) as Promise<CryptoKeyPair>;
const encode = (b: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(b)));
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function publicId(pair: CryptoKeyPair) {
  return encode(await crypto.subtle.exportKey("raw", pair.publicKey));
}
function payload(a: Agreement, e: Omit<Entry, "signature">) {
  return new TextEncoder().encode(
    JSON.stringify([
      a.header,
      a.entries.length,
      a.entries.at(-1)?.signature ?? null,
      e.role,
      e.at,
      e.publicKey,
      e.decision,
    ]),
  );
}
export async function sign(
  a: Agreement,
  r: Role,
  d: Decision,
  pair: CryptoKeyPair,
): Promise<Agreement> {
  const base = { header: header.parse(a.header), entries: a.entries };
  const event = {
    role: r,
    at: new Date().toISOString(),
    publicKey: await publicId(pair),
    decision: decision.parse(d),
  };
  validateNext(base, r, event.decision, event.publicKey);
  const signature = encode(
    await crypto.subtle.sign(signing, pair.privateKey, payload(base, event)),
  );
  const result = schema.parse({
    header: base.header,
    entries: [...base.entries, { ...event, signature }],
  });
  if (new Blob([JSON.stringify(result)]).size > maxBytes)
    throw Error(
      "This agreement exceeds 12 MB. Use smaller files or paste reference links.",
    );
  return result;
}
export async function readAgreement(raw: string) {
  if (new Blob([raw]).size > maxBytes)
    throw Error("Choose a BriefReady file under 12 MB.");
  const a = schema.parse(JSON.parse(raw));
  const checked: Agreement = { header: a.header, entries: [] };
  for (const e of a.entries) {
    validateNext(checked, e.role, e.decision, e.publicKey);
    const key = await crypto.subtle.importKey(
      "raw",
      decode(e.publicKey),
      algorithm,
      false,
      ["verify"],
    );
    if (
      !(await crypto.subtle.verify(
        signing,
        key,
        decode(e.signature),
        payload(checked, e),
      ))
    )
      throw Error("The signatures do not match this file.");
    checked.entries.push(e);
  }
  return a;
}
export function extendsRecord(saved: Agreement, incoming: Agreement) {
  return (
    saved.header.id === incoming.header.id &&
    saved.entries.every(
      (e, i) => e.signature === incoming.entries[i]?.signature,
    )
  );
}
