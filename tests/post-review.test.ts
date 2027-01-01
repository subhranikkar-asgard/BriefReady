import assert from "node:assert/strict";
import test from "node:test";
import type { State } from "../lib/contract";
import { assess } from "../lib/analysis";
import { buildDocument, markdown } from "../lib/document";
import { initial, reduceReview, deriveBrief } from "../lib/review";
import { prepare, checkRequirements } from "../lib/verify";
import { sessionReducer } from "../lib/session";

function project() {
  const text = "Build a website. Add a catalog. Add a cart.";
  const items = checkRequirements(text, prepare(text));
  let s: State = { ...initial, items, sources: { original: text } };
  for (const i of items) {
    s = i.requirement
      ? reduceReview(s, {
          type: "disposition",
          id: i.id,
          revision: i.revision,
          value: "Not applicable",
        })
      : reduceReview(s, {
          type: i.question ? "reject" : "approve",
          id: i.id,
          revision: i.revision,
        });
  }
  const work = deriveBrief(s).taskItems;
  assert.equal(work.length, 3);
  return { s, work };
}
test("BR-03: approved but deferred prerequisites keep sign-off in draft until resolved", () => {
  const {
    s,
    work: [site, catalog, cart],
  } = project();
  const ready: State = {
    ...s,
    details: {
      [site.id]: { agreed: true },
      [cart.id]: { agreed: true, links: [catalog.id] },
      [catalog.id]: { agreed: true },
    },
  };
  assert.equal(assess(ready).score, 100);
  const deferred: State = {
    ...ready,
    details: { ...ready.details, [catalog.id]: { level: "Won't Have" } },
  };
  const result = assess(deferred);
  assert.ok(result.score < 100);
  assert.deepEqual(
    result.blockers.map((r) => r.id),
    [cart.id],
  );
  assert.match(markdown(buildDocument(deferred, "")), /deferred prerequisite/i);
  assert.ok(!deriveBrief(deferred).tasks.includes(catalog.statement));
});
test("UX-19: deferred work does not block unrelated deliverables through its own old links", () => {
  const {
    s,
    work: [site, catalog, cart],
  } = project();
  const deferred: State = {
    ...s,
    details: {
      [site.id]: { agreed: true },
      [cart.id]: { agreed: true },
      [catalog.id]: { level: "Won't Have", links: [catalog.id] },
    },
  };
  assert.equal(assess(deferred).blockers.length, 0);
  assert.equal(assess(deferred).score, 100);
});
test("UX-06: identical defaults group in both modes without losing traceability or custom metrics", () => {
  const { s, work } = project();
  const custom: State = {
    ...s,
    details: { [work[0].id]: { metric: "Track unique visitors." } },
  };
  for (const internal of [true, false]) {
    const metrics = buildDocument(custom, "", internal).blocks.find(
      (b) => b.heading === "Success metrics",
    )!.body;
    assert.equal(metrics.match(/What proportion/g)?.length, 1);
    assert.match(metrics, /Track unique visitors/);
    if (internal)
      for (const item of work) assert.ok(metrics.includes(item.id.slice(0, 8)));
  }
});
test("BR-04/05: resetting an empty optional section hides the placeholder, keeping intentional text across undo", () => {
  const { s } = project();
  const key = "client.Target audience";
  const edited = {
    ...s,
    document: { [key]: "Families", [key + ".hide"]: "no" },
  };
  const cleared = sessionReducer(
    { state: edited, undo: [] },
    { type: "annotate", patch: { document: { [key + ".hide"]: "no" } } },
  );
  assert.doesNotMatch(
    markdown(buildDocument(cleared.state, "")),
    /None recorded|Target audience/,
  );
  const undo = sessionReducer(cleared, { type: "undo" });
  assert.match(markdown(buildDocument(undo.state, "")), /Families/);
  assert.doesNotMatch(
    markdown(buildDocument(undo.state, "", true)),
    /Families/,
  );
});
