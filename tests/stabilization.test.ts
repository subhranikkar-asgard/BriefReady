import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  reduceReview,
  deriveBrief,
  reviewProgress,
} from "../lib/review";
import { buildDocument, markdown } from "../lib/document";
import { assess } from "../lib/analysis";
import { prepare } from "../lib/verify";
import { handoff } from "../lib/handoff";
import type { State } from "../lib/contract";
function fixture() {
  const text =
    "Build a restaurant website. Add a menu page. Show location. No online payments.";
  const items = prepare(text);
  return items.reduce(
    (s: State, i) =>
      reduceReview(s, {
        type: i.question ? "reject" : "approve",
        id: i.id,
        revision: i.revision,
      }),
    { ...initial, sources: { original: text }, items },
  );
}
test("client title, optional blocks, grouped measures and readable work references", () => {
  const s = fixture();
  const doc = buildDocument(s, ""),
    out = markdown(doc);
  assert.equal(doc.title, handoff(deriveBrief(s), "").title);
  assert.doesNotMatch(
    out,
    /None recorded|To confirm with the client|## Project overview/,
  );
  assert.ok(!out.includes(s.items[0].id.slice(0, 8)));
  assert.equal(out.match(/What proportion/g)?.length, 1);
  const edited = {
    ...s,
    document: {
      "client.title": "Custom",
      "client.Target audience": "Families",
      "internal.title": "Internal",
    },
  };
  assert.equal(buildDocument(edited, "Renamed").title, "Custom");
  assert.match(markdown(buildDocument(edited, "Renamed")), /Families/);
  assert.equal(buildDocument(edited, "Renamed", true).title, "Internal");
  assert.equal(buildDocument(s, "Renamed").title, "Renamed");
});
test("deferred is explicit in both handoffs and pending work never becomes deferred", () => {
  const s = fixture(),
    menu = s.items[1];
  const updated: State = {
    ...s,
    details: { [menu.id]: { level: "Won't Have" } },
  };
  const result = deriveBrief(updated);
  assert.doesNotMatch(result.taskText, /menu page/);
  for (const output of [
    result.brief,
    handoff(result, "").email,
    handoff(result, "").markdown,
    markdown(buildDocument(updated, "")),
  ]) {
    assert.match(output, /Deferred.*menu page/i);
    assert.match(output, /No online payments/);
  }
  const pending = reduceReview(updated, { type: "save", item: menu });
  assert.doesNotMatch(markdown(buildDocument(pending, "")), /menu page/i);
});
test("an approved item clears its stale blocking override, review progress differs from readiness", () => {
  const s = fixture();
  assert.equal(reviewProgress(s).percent, 100);
  const a = assess({ ...s, details: { [s.items[0].id]: { blocking: true } } });
  assert.ok(!a.blockers.length);
  assert.ok(a.score < 100);
});
