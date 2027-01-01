// Explicit opt-in only. Sends the public synthetic bakery fixture to a configured BriefReady host.
import assert from "node:assert/strict";
import { analysisItems } from "../lib/session.ts";
import { checkRequirements } from "../lib/verify.ts";

assert.ok(
  process.env.SITE,
  "Set SITE to a BriefReady instance with Gemini enabled.",
);
const text =
  "Build a modern website for our bakery ASAP. Include a contact form. Customers must pay online at checkout. Do not accept online payments. The homepage must load in under 2 seconds. Budget is ₹40,000. We also need a form for customers to contact us.";
const response = await fetch(new URL("/api/analyze", process.env.SITE), {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ text }),
  signal: AbortSignal.timeout(30000),
});
const data = await response.json();
assert.ok(response.ok, data.error?.code);
assert.equal(data.source, "Gemini");
const items = checkRequirements(text, analysisItems(data.items, text));
const payments = items.filter((item) =>
  /pay online|online payment/i.test(item.quotes.join(" ")),
);
assert.equal(payments.length, 1);
assert.equal(payments[0].kind, "conflict");
assert.ok(payments[0].question);
assert.equal(payments[0].quotes.length, 2);
const forms = items.filter((item) => /contact/i.test(item.statement));
assert.equal(forms.length, 1);
assert.equal(forms[0].quotes.length, 2);
assert.ok(items.some((item) => item.statement.includes("₹40,000")));
assert.ok(items.some((item) => item.statement.includes("under 2 seconds")));
assert.ok(!items.some((item) => item.kind === "dependency"));
assert.ok(items.some((item) => /launch|deadline/i.test(item.question ?? "")));
assert.ok(
  items.some((item) => /style|design|visual/i.test(item.question ?? "")),
);
console.log(
  "Live Gemini response passed local conflict, evidence, clarity and constraint checks.",
);
