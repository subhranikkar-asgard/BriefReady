import type { State } from "../lib/contract";
import { reviewChange } from "../lib/scope";
import { affectedWork } from "../lib/analysis";
import { reduceReview } from "../lib/review";
import test from "node:test";
import assert from "node:assert/strict";
import { prepare, checkRequirements } from "../lib/verify";
import { deriveBrief, initial, applyDecision } from "../lib/review";
import { assess } from "../lib/analysis";
import { replySuggestion } from "../lib/answers";
const request =
  "Build a modern website for our bakery ASAP. Include a contact form. Customers must pay online at checkout. Do not accept online payments. The homepage must load in under 2 seconds. Budget is ₹40,000. We also need a form for customers to contact us.";
const parse = (text: string) => ({
  ...initial,
  sources: { original: text },
  items: checkRequirements(text, prepare(text)),
});
test("payment disagreement, distinct thresholds and contact references survive review", () => {
  const s = parse(request),
    conflicts = s.items.filter((i) => i.kind === "conflict");
  assert.equal(conflicts.length, 1);
  const [c] = conflicts;
  assert.equal(assess(s).blockers[0].id, c.id);
  assert.deepEqual(
    new Set(c.quotes),
    new Set([
      "Customers must pay online at checkout.",
      "Do not accept online payments.",
    ]),
  );
  assert.equal(
    s.items.filter((i) =>
      /pay online|online payments/i.test(i.quotes.join(" ")),
    ).length,
    1,
  );
  const forms = s.items.filter((i) => /contact/i.test(i.statement));
  assert.equal(forms.length, 1);
  assert.equal(forms[0].evidence.length, 2);
  assert.ok(s.items.some((i) => i.statement.includes("under 2 seconds")));
  assert.ok(
    s.items.some((i) => i.statement.includes("₹40,000") && !i.question),
  );
  assert.match(deriveBrief(s).questionText, /style reference/);
  assert.match(deriveBrief(s).questionText, /launch date/);
  const reply = "No online payments. Customers pay at pickup.";
  const result = applyDecision(s, {
    ...replySuggestion(c, reply)!,
    kind: "exclusion",
    statement: replySuggestion(c, reply)!.statement!,
    id: "r",
    target: c.id,
    revision: c.revision,
    reply,
  });
  assert.match(deriveBrief(result).brief, /pay at pickup/i);
  assert.ok(
    s.items.filter((i) => i !== c).every((i) => result.items.includes(i)),
  );
});
test("rephrased retail conflict, negative-only and non-conflicting alternatives", () => {
  for (const [text, n] of [
    [
      "Design a florist shop. Accept online payments. Never allow online payments.",
      1,
    ],
    ["No online payments. Collect cash on delivery.", 0],
    ["Accept online payments. Do not accept cash.", 0],
    ["Do not pay online. Pay in person.", 0],
  ] as const)
    assert.equal(
      parse(text).items.filter((i) => i.kind === "conflict").length,
      n,
      text,
    );
});
test("approved scope: additions, removals, revisions, clarifications and reverse edges", () => {
  const s = parse("Pickup only. Add a cart. Add a catalog.");
  const [a, b, c] = s.items;
  const current = {
    ...s,
    details: { [b.id]: { links: [a.id] }, [c.id]: { links: [b.id] } },
  };
  const approved = reduceReview(current, {
    type: "approve",
    id: a.id,
    revision: 0,
  });
  const old = approved.items[0];
  assert.equal(
    reviewChange(approved, old, "work", "Add delivery tracking.").category,
    "Addition",
  );
  assert.equal(
    reviewChange(approved, old, "work", "Pickup at the store.").category,
    "Change",
  );
  assert.equal(
    reviewChange(approved, old, "exclusion", "No pickup.").category,
    "Removal",
  );
  assert.equal(
    reviewChange(approved, old, "work", old.statement).category,
    "Clarification",
  );
  assert.deepEqual(
    affectedWork(approved, a.id).map((i) => i.id),
    [b.id, c.id],
  );
  assert.equal(
    reviewChange(approved, b, "work", "Add delivery tracking.").otherBoundary
      ?.id,
    a.id,
  );
});
test("multilingual evidence keeps original amounts, units, dates and exclusions", () => {
  for (const text of [
    "বাজেট ₹৪০,০০০। অনলাইন পেমেন্ট নয়। লঞ্চ ১২ মে ২০২৭। পেজ ২ সেকেন্ডের কম সময়ে খুলতে হবে।",
    "बजट ₹४०,०००। ऑनलाइन भुगतान नहीं। लॉन्च १२ मई २०२७। पेज २ सेकंड से कम समय में खुले।",
    "Budget is ₹40,000. No online payments. Launch 12 May 2027. Pages load in under 2 seconds.",
  ]) {
    const s = parse(text);
    const eligible = s.items.filter((i) => !i.question);
    assert.equal(eligible.filter((i) => i.kind === "exclusion").length, 1);
    assert.equal(eligible.filter((i) => i.requirement).length, 2);
    const result = eligible.reduce<State>(
      (state, i) =>
        reduceReview(state, { type: "approve", id: i.id, revision: 0 }),
      s,
    );
    for (const item of eligible)
      assert.ok(
        deriveBrief(result).brief.includes(item.evidence[0].quote),
        item.statement,
      );
  }
});
test("unsupported urgency is not a client obligation and equivalent questions are grouped", () => {
  const text = "Build a modern shop ASAP.";
  const items = prepare(text, [
    {
      kind: "dependency",
      priority: "dependency",
      statement: "Build site as soon as possible.",
      topic: "Timing",
      quotes: [text],
      question: null,
    },
    ...[
      "Which design reference should we follow?",
      "Can you share a style reference?",
    ].map((question) => ({
      kind: "missing" as const,
      topic: "Style",
      priority: "other" as const,
      quotes: [],
      statement: "Design",
      question,
    })),
  ]);
  const checked = checkRequirements(text, items);
  assert.ok(!checked.some((i) => i.kind === "dependency"));
  assert.equal(
    checked.filter((i) => /reference/i.test(i.question ?? "")).length,
    1,
  );
});
