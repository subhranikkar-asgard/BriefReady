import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  applyDecision,
  checklistChanges,
  deriveBrief,
  reduceReview,
  Change,
} from "../lib/review";
import { prepare, make } from "../lib/verify";
import { Item } from "../lib/contract";
import { scopeOptions } from "../lib/answers";

const text =
  "Build a modern bakery website ASAP. Add a menu page. I’ll send the photos. Maybe add online ordering later.";
const items = prepare(text);
const state = reduceReview(
  { ...initial, items, sources: { original: text } },
  { type: "approve", id: items[0].id, revision: 0 },
);
const subject = items.find((i) => i.question?.includes("online ordering"))!;
const answer: Change = {
  target: subject.id,
  revision: 0,
  reply: "Yes",
  statement: "Implement online ordering at launch.",
  kind: "work",
  id: "answer",
};
test("raw acknowledgements never become tasks, confirmation text or edited decisions", () => {
  for (const word of [
    "Yes",
    " yes! ",
    "NO.",
    "Later",
    "OK",
    "yep",
    "Sure",
    "Yes please",
    "Implement",
    "👍",
    "",
  ]) {
    assert.equal(applyDecision(state, { ...answer, statement: word }), state);
  }
  const next = applyDecision(state, answer);
  const approved = next.items.at(-1)!;
  const edited = reduceReview(next, {
    type: "save",
    item: { ...approved, statement: "Yes" },
  });
  const retry = reduceReview(edited, {
    type: "approve",
    revision: 1,
    id: approved.id,
  });
  assert.doesNotMatch(deriveBrief(retry).brief, /\bYes\b/i);
});
test("quick choices require an affirmative scope question with supporting evidence", () => {
  for (const question of [
    "Should we launch on Friday?",
    "Would you like us to send photos?",
    "Should we exclude ordering?",
    "Should we include ordering or booking?",
    "Should we include it at launch?",
    "Should we include booking if the budget allows?",
  ]) {
    assert.deepEqual(scopeOptions({ ...subject, question }), []);
  }
  assert.deepEqual(scopeOptions({ ...subject, evidence: [] }), []);
  const [blog] = prepare("Maybe a blog later.");
  assert.equal(scopeOptions(blog)[0].statement, "Implement a blog at launch.");
  const [modelItem] = prepare(text, [
    {
      kind: "unclear",
      topic: "ordering",
      statement: "Online ordering",
      question: "Should online ordering be included at launch?",
      priority: "scope",
      quotes: ["online ordering"],
    },
  ]);
  assert.equal(scopeOptions(modelItem)[0].statement, answer.statement);
});
test("checklist preview accounts for a replacement, unchanged wording and reversal", () => {
  const yes = applyDecision(state, answer);
  const followup = { ...answer, id: "next", target: answer.id };
  const previous = [answer.statement];
  const updated = "Implement online ordering with pickup.";
  const change = (reply: string, kind: Change["kind"]) =>
    checklistChanges(
      yes,
      applyDecision(yes, { ...followup, reply, statement: reply, kind }),
    );
  assert.deepEqual(change(answer.statement, "work"), {
    added: [],
    removed: [],
  });
  assert.deepEqual(change(updated, "work"), {
    added: [updated],
    removed: previous,
  });
  assert.deepEqual(change("No online ordering at launch.", "exclusion"), {
    added: [],
    removed: previous,
  });
});
test("short answers must match the open question and supported outcome", () => {
  for (const reply of [
    "No",
    "Later",
    "Maybe later",
    "Yes?",
    "OK",
    "Sure",
    "Yes or no",
  ])
    assert.equal(applyDecision(state, { ...answer, reply }), state);
  for (const target of items.filter((i) => i !== subject))
    assert.equal(
      applyDecision(state, {
        ...answer,
        target: target.id,
        revision: target.revision,
      }),
      state,
    );
  const bad = make(
    {
      kind: "unclear",
      statement: "Choose scope",
      topic: "ordering",
      question: "Should we include ordering or booking at launch?",
      quotes: subject.quotes,
      priority: "scope",
    },
    text,
  );
  assert.deepEqual(
    applyDecision({ ...state, items: [bad] }, { ...answer, target: bad.id })
      .items,
    [bad],
  );
});
test("Yes, No and Later preserve evidence and affect only the intended section", () => {
  for (const [reply, kind, statement] of [
    ["  yEs! ", "work", answer.statement],
    ["No", "exclusion", "Exclude online ordering from launch."],
    ["Later", "exclusion", "Defer online ordering to a future phase."],
  ] as const) {
    const change = { ...answer, reply, kind, statement };
    const next = applyDecision(state, change);
    assert.equal(next.sources.answer, reply);
    const approved = next.items.at(-1) as Item;
    assert.equal(approved.previous, subject.id);
    assert.equal(approved.evidence[0].quote, reply);
    const result = deriveBrief(next);
    assert.ok(result.brief.includes(statement));
    assert.equal(result.tasks.includes(statement), kind === "work");
    assert.equal(result.tasks[0], "Build a bakery website.");
    assert.match(result.questionText, /launch date/);
    assert.doesNotMatch(result.questionText, /online ordering/);
    assert.equal(applyDecision(next, change), next);
  }
});
