import test from "node:test";
import assert from "node:assert/strict";
import { prepare, checkRequirements } from "../lib/verify";
import { initial, deriveBrief, applyDecision } from "../lib/review";

const variants = [
  "What's launching date?",
  "What's your launching date?",
  "What is the date for launch?",
  "When would you like the website to go live?",
  "Do you have a preferred go-live date?",
  "What is the target launch date?",
  "What is the desired timeframe for launching the site?",
];
function simulate(text: string, questions: string[]) {
  const candidates = questions.map((question) => ({
    question,
    topic: "Timeline",
    statement: question,
    quotes: [],
    kind: "missing" as const,
    priority: "timing" as const,
  }));
  return {
    ...initial,
    sources: { original: text },
    items: checkRequirements(text, prepare(text, candidates)),
  };
}
test("Gemini launch variants reuse one question across the three example types", () => {
  for (const text of [
    "Build a modern bakery website ASAP.",
    "Create a photography portfolio.",
    "Build a school portal. Launch on 3 May. Launch on 8 May.",
  ]) {
    const state = simulate(text, variants);
    const timing = state.items.filter((i) => i.priority === "timing");
    assert.equal(timing.length, 1, text + " " + timing.map((i) => i.question));
    assert.equal(timing[0].requirement, "Launch or delivery");
    if (text.includes("May"))
      assert.match(timing[0].question!, /3 May or 8 May/);
    else assert.equal(timing[0].question, variants[0]);
  }
});
test("a supplied or subsequently confirmed date clears all launch questions", () => {
  const dated = simulate(
    "Build a website. Launch on 15 February 2027.",
    variants,
  );
  assert.doesNotMatch(deriveBrief(dated).questionText, /launch|go.live/i);
  const s = simulate("Create a portfolio.", variants);
  const target = s.items.find((i) => i.requirement === "Launch or delivery")!;
  const done = applyDecision(s, {
    id: "confirmed",
    target: target.id,
    revision: 0,
    reply: "Launch on 15 February 2027.",
    statement: "Launch on 15 February 2027.",
    kind: "constraint",
  });
  assert.match(deriveBrief(done).brief, /15 February 2027/);
  assert.doesNotMatch(deriveBrief(done).questionText, /launch|go.live/i);
});
test("do not consume review, asset, or scope questions as a launch date", () => {
  const other = [
    "When is the design review deadline?",
    "Should we offer delivery at launch?",
    "When are the photos due?",
  ];
  const state = simulate("Create a website.", [...other, ...variants]);
  const result = deriveBrief(state);
  for (const q of other) assert.ok(result.questions.includes(q), q);
  assert.ok(result.questions.includes(variants[0]));
});
