import test from "node:test";
import assert from "node:assert/strict";
import { make, prepare, suggestedEvidence } from "../lib/verify";
import {
  applyDecision,
  deriveBrief,
  initial,
  reduceReview,
  timeline,
  scopeChange,
  reviewProgress,
} from "../lib/review";
import { handoff } from "../lib/handoff";
import { readDraft, sessionReducer, emptySession } from "../lib/session";
import { dateDecision } from "../lib/answers";

const text =
  "Build a bakery website. I’ll send the photos. Maybe add online ordering later. Add secret analytics.";
const items = prepare(text);
const start: typeof initial = {
  ...initial,
  items,
  sources: { original: text },
};
const base = items
  .slice(0, 2)
  .reduce(
    (s, i) => reduceReview(s, { type: "approve", id: i.id, revision: 0 }),
    start,
  );
const no = applyDecision(base, {
  id: "no",
  target: items[2].id,
  revision: 0,
  reply: "No",
  kind: "exclusion",
  statement: "Exclude online ordering from launch.",
});
const yes = applyDecision(no, {
  id: "yes",
  target: "no",
  revision: 0,
  reply: "Yes",
  kind: "work",
  statement: "Implement online ordering at launch.",
});
test("tab recovery validates spans and rejected edits stay out of scope", () => {
  const snapshot = JSON.stringify({ state: yes, name: "Monday" });
  const restored = readDraft(snapshot);
  assert.equal(deriveBrief(restored.state).brief, deriveBrief(yes).brief);
  assert.throws(() =>
    readDraft(
      JSON.stringify({
        state: { ...yes, sources: { ...yes.sources, yes: "No" } },
        name: "",
      }),
    ),
  );
  assert.throws(() => readDraft("{}"));
  const loaded = sessionReducer(emptySession, {
    type: "restore",
    state: start,
  });
  const reject = { type: "reject" as const, id: items[0].id, revision: 0 };
  const rejected = sessionReducer(loaded, reject);
  const undone = sessionReducer(rejected, { type: "undo" });
  assert.equal(undone.state.items[0].status, "pending");
  assert.equal(sessionReducer(undone, reject), undone);
  assert.equal(sessionReducer(rejected, { type: "reset" }).undo.length, 0);
});
test("only a date for one known milestone receives a suggested decision", () => {
  const [issue] = prepare("Launch on 3 May. Launch on 8 May.");
  assert.equal(dateDecision(issue, "8 May"), "Launch on 8 May.");
  assert.equal(dateDecision(issue, "Maybe 8 May"), undefined);
  assert.equal(
    dateDecision({ ...issue, question: "Review or launch date?" }, "8 May"),
    undefined,
  );
  assert.equal(dateDecision(items[2], "8 May"), undefined);
});

test("a later reply reopens the same question, preserves history and flags a scope expansion", () => {
  assert.equal(scopeChange(no.items.at(-1)!, "work"), "Scope expansion");
  assert.equal(scopeChange(items[2], "work"), null);
  assert.deepEqual(
    timeline(yes, yes.items.at(-1)!).map((i) => i.id),
    [items[2].id, "no", "yes"],
  );
  assert.deepEqual(deriveBrief(yes).tasks, [
    "Build a bakery website.",
    "Implement online ordering at launch.",
  ]);
  assert.deepEqual(reviewProgress(yes), {
    reviewed: 3,
    total: items.length,
    approved: 3,
    percent: 60,
  });
  assert.equal(reviewProgress(initial).percent, 0);
});
test("email and Markdown share the approved brief without review history or pending work", () => {
  const view = handoff(deriveBrief(yes), "");
  assert.equal(view.title, "Bakery website");
  assert.ok(view.email.includes(deriveBrief(yes).brief));
  for (const copy of [view.email, view.markdown]) {
    assert.match(copy, /Implement online ordering at launch/);
    assert.match(copy, /photos/);
    assert.match(copy, /final approval/);
    assert.doesNotMatch(
      copy,
      /secret analytics|Exclude online|I’ll send|Maybe|• Yes/i,
    );
  }
  assert.equal(handoff(deriveBrief(initial), "Name").email, "");
  assert.equal(handoff(deriveBrief(initial), "Name").markdown, "");
  assert.doesNotMatch(
    handoff(deriveBrief(yes), "<img src=x> [go](https://example.org)").markdown,
    /<img|\]\(/,
  );
});
test("Gemini near matches only suggest a unique exact clause and never grant approval", () => {
  const source = "Build a modern bakery website ASAP. Add a menu page.";
  const bad = make(
    { ...items[0], quotes: ["Build a modern bakery website."] },
    source,
  );
  assert.ok(bad.flags.length);
  assert.equal(
    suggestedEvidence(source, bad)?.quote,
    "Build a modern bakery website ASAP.",
  );
  assert.equal(suggestedEvidence(source + " " + source, bad), undefined);
  assert.equal(
    suggestedEvidence(source, { ...bad, quotes: ["Add Stripe"] }),
    undefined,
  );
  assert.equal(
    suggestedEvidence(source, {
      ...bad,
      quotes: ["Build a modern bakery website ASAP."],
    }),
    undefined,
  );
});
test("equivalent launch questions deduplicate but delivery and review milestones remain separate", () => {
  const text = "Build a website ASAP. Review date TBD.";
  const candidate = {
    ...items[2],
    topic: "timeline",
    kind: "unclear" as const,
    priority: "timing" as const,
    quotes: ["ASAP"],
    statement: "Time",
  };
  const result = prepare(
    text,
    [
      "What is the target launch date?",
      "When should we launch?",
      "What is the review date?",
    ].map((question) => ({ ...candidate, question })),
  );
  assert.equal(result.filter((i) => i.question?.includes("launch")).length, 1);
  assert.ok(result.some((i) => i.question?.includes("review date")));
});
