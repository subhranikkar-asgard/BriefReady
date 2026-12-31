import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  applyDecision,
  deriveBrief,
  reduceReview,
} from "../lib/review";
import { prepare } from "../lib/verify";
import { handoff } from "../lib/handoff";
import { approvalDecision } from "../lib/answers";

const text =
  "Build a school portal. The school office will provide the term dates.";
const items = prepare(text);
const approval = items.find((i) => i.kind === "missing")!;
const base = { ...initial, items, sources: { original: text } };
const change = {
  target: approval.id,
  revision: 0,
  kind: "dependency" as const,
  id: "answer1",
  reply: "my director",
  statement: "my director",
};
test("the school approver has a role in every shared format without a new task", () => {
  const state = applyDecision(base, change);
  const result = deriveBrief(state);
  const { email, markdown } = handoff(result, "");
  for (const output of [result.brief, email, markdown]) {
    assert.match(output, /The client’s director gives final approval\./);
    assert.doesNotMatch(output, /• my director|Who gives final approval\?/);
  }
  assert.deepEqual(result.tasks, []);
  assert.equal(result.answers[0].question, approval.question);
  assert.equal(result.answers[0].reply, "my director");
  assert.ok(result.sections.some(([title]) => title === "Final approval"));
  assert.equal(result.questions.length, 0);
});
test("authority variants, custom decisions, and a new reply preserve the right context", () => {
  assert.equal(
    approvalDecision(
      { ...approval, question: "Who will give the final authority?" },
      "My director.",
    ),
    "The client’s director gives final approval.",
  );
  assert.equal(
    approvalDecision(
      { ...approval, question: "Who will provide the term dates?" },
      "My director",
    ),
    undefined,
  );
  const first = applyDecision(base, change);
  const next = applyDecision(first, {
    ...change,
    id: "answer2",
    target: "answer1",
    reply: "Asha Sen",
    statement: "Asha Sen signs off on the portal.",
  });
  const result = deriveBrief(next);
  assert.deepEqual(
    result.answers.map((a) => a.reply),
    ["Asha Sen"],
  );
  assert.match(result.brief, /Asha Sen signs off on the portal\./);
  assert.doesNotMatch(result.brief, /director/i);
  const edited = reduceReview(next, { type: "save", item: next.items.at(-1)! });
  assert.equal(deriveBrief(edited).answers.length, 0);
});
test("unfamiliar questions keep the original question with an otherwise ambiguous short reply", () => {
  const item = {
    ...approval,
    question: "Which office handles term dates?",
    topic: "Term dates",
  };
  const state = applyDecision(
    { ...base, items: [item] },
    { ...change, reply: "East campus", statement: "East campus" },
  );
  const result = deriveBrief(state);
  assert.match(result.brief, /Which office handles term dates\?.*East campus/);
  assert.doesNotMatch(result.brief, /Final approval/);
  assert.equal(result.answers.length, 1);
});
