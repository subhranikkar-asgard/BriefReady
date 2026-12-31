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

test("gym app, urgent bakery and fully scoped gym site in both extraction paths", () => {
  const inputs = [
    "Create a mobile app for a gym where members can log their workouts.",
    "Build a bakery website ASAP.",
    "Build a gym website with a contact page. The total budget is ₹25,000. Launch on 15 February 2027. No additional features are required.",
  ];
  for (const text of inputs) {
    const model = [
      "What is your budget?",
      "What is the exact completion date for ASAP?",
      "When should we launch?",
      "Any other features?",
    ].map((question) => ({
      kind: "missing" as const,
      topic: question,
      statement: question,
      question,
      quotes: [],
      priority: "scope" as const,
    }));
    for (const items of [prepare(text), prepare(text, model)]) {
      const checked = checkRequirements(text, items);
      const essential = checked.filter((i) => i.requirement);
      assert.equal(essential.length, 3);
      const questions = deriveBrief({
        ...initial,
        items: checked,
        sources: { original: text },
      }).questions.filter((q) => !/approval/i.test(q));
      assert.equal(
        questions.length,
        text === inputs[2] ? 0 : 3,
        questions.join(" "),
      );
      if (text === inputs[2]) {
        assert.ok(
          !checked.some(
            (i) => i.kind === "work" && /budget/i.test(i.statement),
          ),
        );
        assert.ok(essential.every((i) => i.evidence.length && !i.flags.length));
      }
    }
  }
});
test("prices, uncertain dates, impossible dates and full provider output", () => {
  for (const text of [
    "Menu price is ₹500.",
    "Launch on 31 February 2027.",
    "Deadline undecided.",
    "Launch date TBD.",
  ]) {
    const result = deriveBrief(analyse(text));
    assert.equal(result.questionItems.filter((i) => i.requirement).length, 3);
    assert.equal(
      result.questions.filter((q) => /launch|deadline|delivery/i.test(q))
        .length,
      1,
    );
  }
  const text = "Create an app.";
  const items = Array.from({ length: 24 }, () => prepare(text)[0]);
  assert.equal(
    checkRequirements(text, items).filter((i) => i.requirement).length,
    3,
  );
});

import { replySuggestion, dateDecision } from "../lib/answers";
import { applyDecision } from "../lib/review";

test("contextual replies suggest decisions and preserve the source", () => {
  const state = analyse("Build a modern website. Add a menu.");
  const budget = state.items.find((i) => i.requirement === "Budget")!;
  const scope = state.items.find(
    (i) => i.requirement === "Additional requirements",
  )!;
  const menu = state.items.find((i) => i.topic === "Menu prices")!;
  const style = state.items.find((i) => i.topic === "Visual style")!;
  for (const amount of ["₹25,000", "₹20,000–₹30,000"]) {
    assert.equal(
      replySuggestion(budget, amount)?.statement,
      "Project budget is " + amount + ".",
    );
  }
  assert.equal(
    replySuggestion(menu, "I will")?.statement,
    "The client will provide the menu prices.",
  );
  assert.equal(
    replySuggestion(style, "Cream colours and large photographs")?.kind,
    "constraint",
  );
  assert.match(replySuggestion(scope, "Yes")?.issue ?? "", /specify/i);
  const change = {
    target: scope.id,
    revision: 0,
    id: "answer",
    reply: "No",
    statement: replySuggestion(scope, "No")!.statement,
    kind: "constraint" as const,
  };
  const next = applyDecision(state, change);
  assert.match(
    deriveBrief(next).brief,
    /No additional requirements identified at this stage/,
  );
  assert.equal(next.sources.answer, "No");
  assert.doesNotMatch(
    deriveBrief(next).questionText,
    /additional requirements/,
  );
  const split = applyDecision(state, {
    ...change,
    reply: "Add dark mode and Google login",
    kind: "work",
    statement: "Add dark mode and Google login",
  });
  const proposed = split.items.filter((i) => i.previous === scope.id);
  assert.deepEqual(
    proposed.map((i) => i.statement),
    ["Add dark mode.", "Add Google login."],
  );
  assert.ok(
    proposed.every(
      (i) =>
        i.status === "pending" &&
        i.evidence[0].quote === "Add dark mode and Google login",
    ),
  );
  assert.deepEqual(deriveBrief(split).tasks, []);
  for (const reply of ["25000", "Not decided yet"])
    assert.equal(
      applyDecision(state, {
        ...change,
        target: budget.id,
        reply,
        statement: reply,
      }),
      state,
    );
});
test("invalid dates and vague dates cannot settle a deadline", () => {
  const state = analyse("Build a gym app.");
  const date = state.items.find((i) => i.requirement === "Launch or delivery")!;
  assert.equal(
    dateDecision(date, "15 February 2027"),
    "Launch on 15 February 2027.",
  );
  for (const reply of [
    "31 February 2027",
    "2027-02-29",
    "soon",
    "Not decided yet",
    "15 February",
  ]) {
    assert.equal(dateDecision(date, reply), undefined);
    assert.equal(
      applyDecision(state, {
        target: date.id,
        id: "bad",
        revision: 0,
        reply,
        statement: reply,
        kind: "constraint",
      }),
      state,
    );
  }
});

test("specific scope answers suppress generic follow-ups and preserve work", () => {
  const state = analyse(
    "Build a shop. Additional requirements: dark mode and Google login.",
  );
  assert.doesNotMatch(
    deriveBrief(state).questionText,
    /additional requirements/i,
  );
  assert.equal(
    state.items.filter((i) => i.statement.includes("dark mode")).length,
    1,
  );
  const closed = analyse("Build a shop. The scope is complete.");
  assert.equal(
    closed.items.filter((i) => i.statement.includes("scope is complete"))
      .length,
    1,
  );
});
test("two different launch years remain one visible conflict", () => {
  const state = analyse(
    "Launch on 15 February 2027. Launch on 15 February 2028.",
  );
  const questions = deriveBrief(state).questions.filter((q) =>
    /launch/i.test(q),
  );
  assert.equal(questions.length, 1);
  assert.match(questions[0], /2027.*2028/);
});

test("reuse a Gemini question about features beyond the stated app scope", () => {
  const text =
    "Create a mobile app for a gym where members can log their workouts.";
  const question =
    "Are there any specific features or design preferences needed beyond basic workout logging?";
  const checked = checkRequirements(
    text,
    prepare(text, [
      {
        kind: "missing",
        priority: "scope",
        topic: "Features",
        statement: "Extra features",
        question,
        quotes: [],
      },
    ]),
  );
  assert.equal(
    checked.find((i) => i.requirement === "Additional requirements")?.question,
    question,
  );
  assert.equal(
    checked.filter((i) => i.question?.includes("features")).length,
    1,
  );
});
