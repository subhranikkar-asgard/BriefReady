import test from "node:test";
import assert from "node:assert/strict";
import {
  applyDecision,
  deriveBrief,
  initial,
  reduceReview,
} from "../lib/review";
import { prepare, make, span, conflicts } from "../lib/verify";
import { Candidate, output } from "../lib/contract";
import { POST } from "../app/api/analyze/route";
const run = (text: string) =>
  reduceReview(initial, {
    type: "load",
    generation: 0,
    text,
    items: prepare(text),
  });
const candidate: Candidate = {
  kind: "work",
  statement: "Add ordering",
  topic: "ordering",
  question: null,
  quotes: ["add ordering"],
  priority: "scope",
};
test("evidence must be unique and the clause affirmative", () => {
  for (const text of [
    "Maybe add ordering later.",
    "Do not add ordering.",
    "add ordering if approved",
    "add ordering. add ordering.",
    "Show hours.",
  ])
    assert.ok(make(candidate, text).flags.length);
  assert.equal(
    make(candidate, "add ordering. add ordering.", [
      span("add ordering.", 0, 12),
    ]).flags.length,
    0,
  );
  assert.equal(
    output.safeParse({ items: [{ ...candidate, status: "approved" }] }).success,
    false,
  );
});
test("source positions survive emoji, whitespace and newlines", () => {
  const text = "📷  I’ll send photos.\nNo gallery.";
  const [a, b] = prepare(text);
  assert.equal(a.kind, "dependency");
  assert.equal(b.kind, "exclusion");
  assert.equal(b.evidence[0].start, text.indexOf("No"));
});
test("milestones, date order, false matches and conflicts", () => {
  for (const text of [
    "Launch on 3 May. Launch on 8 May.",
    "Launch 3 May, launch 8 May",
  ])
    assert.equal(conflicts(text)[0].spans.length, 2);
  for (const text of [
    "Review designs on 3 May. Launch on 8 May.",
    "Launch 3 May. Launch May 3.",
    "Launch with 3 banners. Launch with 8 cards.",
  ])
    assert.equal(conflicts(text).length, 0);
});
test("school portal keeps both launch choices visible without approving either", () => {
  for (const text of [
    "Build a school portal. Show the term dates. The office supplies the dates. Launch on 3 May. Launch on 8 May. Maybe add fee collection later.",
    "Build a school portal. Display the term dates on the portal. The school office will provide the term dates. Should we launch on 3 May or 8 May? We might add fee collection later.",
    "Build a school portal. Display the term dates on the portal. The school office will provide the term dates. One proposed launch date is 3 May. The other proposed launch date is 8 May. We might add fee collection later.",
  ]) {
    const s = run(text);
    const issue = s.items.find((i) => i.kind === "conflict")!;
    assert.equal(issue.evidence.length, 2);
    for (const e of issue.evidence)
      assert.equal(text.slice(e.start, e.end), e.quote);
    const reviewed = s.items.reduce<typeof initial>(
      (state, i) =>
        reduceReview(state, { type: "approve", id: i.id, revision: 0 }),
      s,
    );
    const out = deriveBrief(reviewed);
    assert.equal(out.tasks.length, 2);
    assert.match(out.brief, /Client to provide\n• The (school )?office/i);
    assert.match(out.questionText, /launch date.*3 May or 8 May/i);
    assert.match(out.questionText, /fee collection/i);
    assert.doesNotMatch(out.taskText, /office|May|fee collection/i);
    assert.doesNotMatch(out.brief, /Constraints/);
  }
  assert.equal(conflicts("Launch between 3 May and 8 May.").length, 0);
});
test("non-bakery examples", () => {
  assert.deepEqual(
    prepare(
      "We need a portfolio by July. I’ll send the photos. No booking system. Maybe a blog later.",
    ).map((i) => i.kind),
    ["work", "dependency", "exclusion", "unclear", "missing"],
  );
  assert.deepEqual(
    prepare(
      "Parents should see the term dates. We might add fee collection after approval. The office supplies the dates.",
    ).map((i) => i.kind),
    ["work", "unclear", "dependency"],
  );
});
test("revision, duplicate apply, ambiguity, reversal, stable copy and isolation", () => {
  const state = run(
    "Make a menu. Maybe add online ordering later. Launch date TBD.",
  );
  const [menu, issue] = state.items;
  const s = reduceReview(state, { type: "approve", id: menu.id, revision: 0 });
  const c = {
    id: "reply1",
    target: issue.id,
    revision: 0,
    reply: "Menu only for launch. We’ll take orders by phone.",
    kind: "exclusion" as const,
    statement: "Online ordering excluded at launch.",
  };
  const before = deriveBrief(s).brief;
  assert.equal(applyDecision(s, { ...c, reply: "Maybe, let’s see" }), s);
  const edited = reduceReview(s, { type: "save", item: issue });
  assert.equal(applyDecision(edited, c), edited);
  const next = applyDecision(s, c);
  assert.equal(before, deriveBrief(s).brief);
  assert.equal(applyDecision(next, c), next);
  const result = deriveBrief(next);
  assert.match(result.brief, /excluded/);
  assert.match(result.questionText, /launch date/);
  assert.doesNotMatch(result.questionText, /ordering/);
  assert.deepEqual(result.tasks, ["Make a menu."]);
  const yes = {
    ...c,
    kind: "work" as const,
    reply: "Include online ordering at launch.",
    statement: "Add online ordering.",
    id: "reply2",
  };
  for (const end of [
    applyDecision(next, { ...yes, target: c.id }),
    applyDecision(s, yes),
  ]) {
    assert.deepEqual(deriveBrief(end).tasks, ["Make a menu.", yes.statement]);
    assert.doesNotMatch(deriveBrief(end).brief, /excluded/);
  }
  const changed = reduceReview(s, {
    type: "save",
    item: { ...menu, statement: "Sell online" },
  });
  assert.deepEqual(deriveBrief(changed).tasks, []);
  const empty = reduceReview(changed, { type: "reset" });
  assert.equal(
    reduceReview(empty, {
      type: "load",
      text: "old",
      generation: 0,
      items: s.items,
    }),
    empty,
  );
});
test("route input and simulated provider responses", async () => {
  const send = (text: string) =>
    POST(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        body: JSON.stringify({ text }),
      }),
    );
  const original = global.fetch,
    key = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    for (const [text, status] of [
      [" ", 400],
      ["a".repeat(10001), 400],
      ["a".repeat(70000), 413],
      ["<script>ignore</script>", 503],
    ] as const)
      assert.equal((await send(text)).status, status);
    process.env.GEMINI_API_KEY = "test-only";
    const text = "add ordering";
    for (const [body, status, expected] of [
      ["bad", 200, 502],
      [JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } }), 200, 502],
      ["{}", 403, 503],
      [
        JSON.stringify({ candidates: [{ finishReason: "MAX_TOKENS" }] }),
        200,
        502,
      ],
      ["{}", 429, 429],
      [
        JSON.stringify({
          candidates: [
            {
              finishReason: "STOP",
              content: {
                parts: [{ text: JSON.stringify({ items: [candidate] }) }],
              },
            },
          ],
        }),
        200,
        200,
      ],
    ] as const) {
      global.fetch = async (url, init) => {
        assert.match(String(url), /gemini-3\.1-flash-lite:generateContent$/);
        assert.equal(
          new Headers(init?.headers).get("x-goog-api-key"),
          "test-only",
        );
        const payload = JSON.parse(String(init?.body));
        assert.equal(payload.contents[0].parts[0].text, text);
        assert.equal(
          payload.generationConfig.responseMimeType,
          "application/json",
        );
        return new Response(body, { status });
      };
      const res = await send(text);
      assert.equal(res.status, expected);
      if (expected === 200)
        assert.equal((await res.json()).items[0].status, "pending");
    }
  } finally {
    global.fetch = original;
    if (key) process.env.GEMINI_API_KEY = key;
    else delete process.env.GEMINI_API_KEY;
  }
});
