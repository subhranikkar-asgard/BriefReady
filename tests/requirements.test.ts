import test from "node:test";
import assert from "node:assert/strict";
import { prepare, checkRequirements } from "../lib/verify";
import { deriveBrief, reduceReview, initial } from "../lib/review";
import { readDraft } from "../lib/session";

function analyse(text: string) {
  return {
    ...initial,
    sources: { original: text },
    items: checkRequirements(text, prepare(text)),
  };
}
test("requirements distinguish budget, incomplete date and open scope", () => {
  const state = analyse(
    "Build a bakery website. My budget is ₹25,000. It must launch by 15 February. I'll provide the photographs.",
  );
  const brief = deriveBrief(state);
  assert.doesNotMatch(brief.questionText, /budget/i);
  assert.match(brief.questionText, /year.*15 February/i);
  assert.match(brief.questionText, /additional requirements/i);
  assert.equal(
    state.items.find((i) => i.requirement === "Budget")?.kind,
    "constraint",
  );
  assert.equal(brief.tasks.length, 0);
});
test("one date conflict, no redundant questions for explicit answers", () => {
  const state = analyse("Launch on 3 May. Launch on 8 May.");
  assert.equal(
    state.items.filter((i) => i.requirement === "Launch or delivery").length,
    1,
  );
  assert.equal(state.items[0].kind, "conflict");
  const complete = analyse(
    "Budget is $500. Launch on 15 February 2027. No additional requirements.",
  );
  assert.doesNotMatch(
    deriveBrief(complete).questionText,
    /budget|launch|additional/i,
  );
});
test("reviewer deferral survives recovery without creating client evidence", () => {
  const state = analyse("Build a website.");
  const budget = state.items.find((i) => i.requirement === "Budget")!;
  const next = reduceReview(state, {
    type: "disposition",
    id: budget.id,
    revision: 0,
    value: "To be decided later",
  });
  const brief = deriveBrief(
    readDraft(JSON.stringify({ state: next, name: "" })).state,
  );
  assert.match(brief.brief, /Budget — To be decided later/);
  assert.doesNotMatch(brief.questionText, /budget/i);
  assert.deepEqual(next.sources, state.sources);
});
test("model follow-ups reuse a single question and remove answered gaps", () => {
  const text = "Budget is ₹25,000. Launch on 15 February.";
  const candidates = [
    "What is your budget?",
    "When should we launch?",
    "What is the launch date?",
  ].map((question) => ({
    kind: "missing" as const,
    statement: question,
    topic: question,
    priority: "timing" as const,
    question,
    quotes: [],
  }));
  const checked = checkRequirements(text, prepare(text, candidates));
  const questions = checked.filter((i) => i.question).map((i) => i.question);
  assert.deepEqual(questions, [
    "Which year applies to the launch date 15 February?",
    "Who gives final approval?",
    "Are there any additional requirements or features?",
  ]);
});
test("uncertain amounts and conflicting budgets produce one follow-up", () => {
  for (const text of ["Budget TBD.", "Budget is ₹500. Budget is ₹800."]) {
    const state = analyse(text);
    assert.equal(
      deriveBrief(state).questions.filter((q) => /budget/i.test(q)).length,
      1,
    );
    assert.ok(
      !state.items.some((i) => i.kind === "constraint" && !i.flags.length),
    );
  }
});
test("quota guidance uses valid retry delays only", async () => {
  const { retrySeconds } = await import("../lib/retry");
  assert.equal(retrySeconds("15"), 15);
  assert.equal(retrySeconds("Thu, 01 Jan 1970 00:01:00 GMT", 1000), 59);
  for (const value of [null, "-1", "garbage", "1.5"])
    assert.equal(retrySeconds(value), undefined);
});

test("a model's date-only work suggestion cannot create a freelancer task", () => {
  for (const text of [
    "Launch on 15 February.",
    "Launch on 15 February 2027.",
  ]) {
    const items = checkRequirements(
      text,
      prepare(text, [
        {
          kind: "work",
          topic: "Launch",
          statement: text,
          quotes: [text],
          priority: "timing",
          question: null,
        },
      ]),
    );
    assert.equal(
      items.some((i) => i.kind === "work"),
      false,
    );
    assert.equal(
      items.find((i) => i.requirement === "Launch or delivery")?.kind,
      text.includes("2027") ? "constraint" : "unclear",
    );
  }
});
