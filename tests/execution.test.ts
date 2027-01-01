import test from "node:test";
import { plannerResponse } from "../lib/executionSchema";
import assert from "node:assert/strict";
import { plan, revise, submit, verifyReturn } from "../lib/execution";
import { blank, migrate } from "../lib/projects";
import { prepare } from "../lib/verify";
import { initial, reduceReview } from "../lib/review";
import type { State } from "../lib/contract";
import { makeKey, sign } from "../lib/agreement";
import { POST } from "../app/api/analyze/route";
const text = "Build a website. Add a catalog. I will send the photos.";
const items = prepare(text);
const state = items.reduce<State>(
  (s, i) =>
    i.question
      ? s
      : reduceReview(s, { type: "approve", id: i.id, revision: 0 }),
  { ...initial, items, sources: { original: text } },
);
test("Execution uses reviewed work, outstanding inputs, deadlines and priority", () => {
  const {
    rows: [a, b],
    inputs: [input],
    data,
  } = plan(state);
  const value: State = {
    ...state,
    details: { [b.id]: { links: [a.id, input.id], level: "Must Have" } },
    execution: { ...data, jobs: { [b.id]: { due: "2025-01-01" } } },
  };
  const p = plan(value, "2026-01-01");
  assert.equal(p.rows[1].waiting.length, 2);
  assert.equal(p.rows[1].overdue, true);
  assert.equal(p.actionable[0].id, a.id);
  const ready = plan({
    ...value,
    execution: {
      ...value.execution!,
      received: [input.id],
      jobs: { [a.id]: { stage: "Completed" } },
    },
  });
  assert.equal(ready.actionable[0].id, b.id);
  assert.equal(ready.done, 1);
  assert.deepEqual(
    migrate(
      JSON.parse(JSON.stringify(blank({ text, state: value, name: "test" }))),
    ).data.state.execution,
    value.execution,
  );
});
test("Scope baseline catches changes and removes stale completion", () => {
  const {
    rows: [a, b],
    data,
  } = plan(state);
  const p = plan({
    ...state,
    execution: { ...data, jobs: { [a.id]: { stage: "Completed" } } },
    details: {
      [a.id]: { criterion: "Updated acceptance" },
      [b.id]: { links: [a.id] },
    },
  });
  assert.equal(p.changes.length, 1);
  assert.equal(p.impacted[0].id, b.id);
  const revised = revise(p, "Client signed");
  assert.equal(revised.jobs[a.id], undefined);
  assert.equal(revised.revisions.length, 1);
});
test("Only a client response to the exact submission can confirm delivery", async () => {
  const [row] = plan(state).rows;
  const key = await makeKey(),
    client = await makeKey();
  const job = {
    owner: "Arjun",
    client: "Meera",
    stage: "Completed" as const,
    proof: "Ready",
    fee: "5000",
    steps: [{ text: "Private step", done: true }],
  };
  const a = await submit({ ...row, job }, "Catalog", key);
  const sent = {
    ...job,
    stage: "Submitted" as const,
    packet: a.header.id,
    signature: a.entries[0].signature,
  };
  assert.ok(!JSON.stringify(a).includes("Private step"));
  await assert.rejects(verifyReturn(sent, JSON.stringify(a)));
  const ok = await sign(a, "Client", { action: "Approve" }, client);
  assert.equal(
    (await verifyReturn(sent, JSON.stringify(ok))).decision.action,
    "Approve",
  );
  await assert.rejects(
    verifyReturn({ ...sent, packet: crypto.randomUUID() }, JSON.stringify(ok)),
  );
  await assert.rejects(
    verifyReturn(sent, JSON.stringify(ok).replace("Ready", "Changed")),
  );
});
test("Planner validates Gemini data, missing credentials and malformed output", async () => {
  const key = process.env.GEMINI_API_KEY,
    original = global.fetch;
  const call = (purpose: string) =>
    POST(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        body: JSON.stringify({ purpose, text: "Build a website." }),
      }),
    );
  try {
    delete process.env.GEMINI_API_KEY;
    assert.equal((await call("steps")).status, 503);
    process.env.GEMINI_API_KEY = "test-only";
    for (const purpose of ["steps", "next"]) {
      for (const suggestions of [["1. Review layout"], []]) {
        global.fetch = async (_, opts) => {
          const payload = JSON.parse(String(opts?.body));
          assert.ok(
            payload.generationConfig.responseSchema.properties.suggestions,
          );
          return Response.json({
            candidates: [
              {
                finishReason: "STOP",
                content: { parts: [{ text: JSON.stringify({ suggestions }) }] },
              },
            ],
          });
        };
        const response = await call(purpose);
        assert.equal(response.status, suggestions.length ? 200 : 502);
        if (response.ok)
          assert.deepEqual(plannerResponse.parse(await response.json()).suggestions, suggestions);
      }
    }
    assert.equal((await call("invalid")).status, 400);
  } finally {
    global.fetch = original;
    if (key) process.env.GEMINI_API_KEY = key;
    else delete process.env.GEMINI_API_KEY;
  }
});
