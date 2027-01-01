import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  library,
  commit,
  Conflict,
  migrate,
  removeProject,
} from "../lib/projects";
import { assess, compare, similar } from "../lib/analysis";
import { buildDocument, markdown } from "../lib/document";
import { prepare, checkRequirements, make } from "../lib/verify";
import { output, type State } from "../lib/contract";
import {
  applyDecision,
  deriveBrief,
  reduceReview,
  initial,
  safe,
} from "../lib/review";
import { sessionReducer, emptySession } from "../lib/session";
import { replySuggestion } from "../lib/answers";
import Dexie from "dexie";
test("analysis register links evidence to categories, open measures, risk and decision state", () => {
  const state = load(
    "Build a checkout website. Checkout response time must be fast. I’ll send the photos. Launch ASAP.",
  );
  const rows = assess(state).rows;
  const checkout = rows.find((r) => r.item.statement.startsWith("Build"))!;
  assert.equal(checkout.category, "Functional");
  assert.equal(checkout.suggested?.kind, "dependency");
  assert.match(checkout.criterion, /Demonstrate/);
  assert.match(checkout.confidence, /verified source/);
  assert.match(checkout.concern, /payment/i);
  const performance = rows.find((r) =>
    r.item.statement.startsWith("Checkout"),
  )!;
  assert.equal(performance.category, "Non-functional");
  assert.match(performance.metric, /threshold/);
  assert.match(performance.criterion, /Measure/);
  assert.ok(
    rows.some(
      (r) => r.concern.includes("Feasibility") && r.item.evidence.length > 0,
    ),
  );
  const question = rows.find((r) => r.item.requirement === "Budget")!;
  assert.ok(question.blocking && question.why);
  assert.equal(
    assess({
      ...state,
      details: { [question.id]: { blocking: false } },
    }).rows.find((r) => r.id === question.id)?.blocking,
    false,
  );
});
test("long document traces work, labels proposed tests and keeps internal edits private", () => {
  const start = load("Make a menu. No login.");
  const state = start.items.reduce(
    (s, item) =>
      reduceReview(s, {
        type: "approve",
        id: item.id,
        revision: item.revision,
      }),
    start,
  );
  const id = deriveBrief(state).taskItems[0].id;
  const withEdits = {
    ...state,
    document: {
      "internal.Business objectives": "PRIVATE internal text",
      "client.Business objectives": "Local customers",
    },
    details: { [id]: { notes: "PRIVATE note" } },
  };
  const draft = markdown(buildDocument(withEdits, "Cafe"));
  assert.match(draft, /Proposed/);
  assert.match(draft, /Unconfirmed/);
  assert.match(draft, /Local customers/);
  assert.ok(!draft.includes(id.slice(0, 8)));
  assert.match(draft, /Deliverable 1/);
  assert.ok(
    markdown(buildDocument(withEdits, "Cafe", true)).includes(id.slice(0, 8)),
  );
  assert.match(draft, /\[ \] Confirm delivery/);
  assert.doesNotMatch(draft, /PRIVATE/);
  assert.match(
    markdown(buildDocument(withEdits, "Cafe", true)),
    /PRIVATE internal text/,
  );
  const agreed = markdown(
    buildDocument(
      {
        ...state,
        details: { [id]: { agreed: true, assumption: "Confirmed" } },
      },
      "Cafe",
    ),
  );
  assert.match(agreed, /Agreed — Open the menu/);
  assert.match(agreed, /Confirmed —/);
  assert.match(agreed, /No login/);
});
test("bulk actions affect only listed IDs, and role changes retain earlier evidence", () => {
  const state = load("Make a menu. Show hours. No online ordering.");
  const [menu, hours, no] = state.items;
  const batch = sessionReducer(
    { state, undo: [] },
    {
      type: "batch",
      actions: [
        { type: "approve", id: menu.id, revision: 0 },
        { type: "approve", id: no.id, revision: 0 },
      ],
    },
  );
  assert.equal(
    batch.state.items.find((i) => i.id === hours.id)?.status,
    "pending",
  );
  const revised = applyDecision(
    { ...batch.state, details: { [menu.id]: { links: [no.id] } } },
    {
      id: "replacement",
      target: no.id,
      revision: 1,
      kind: "work",
      reply: "Include online ordering at launch.",
      statement: "Include online ordering at launch.",
    },
  );
  assert.equal(revised.items[2].status, "superseded");
  assert.deepEqual(revised.details?.[menu.id]?.links, ["replacement"]);
  assert.doesNotMatch(deriveBrief(revised).brief, /No online ordering/);
  assert.match(revised.sources.original, /No online ordering/);
  assert.equal(batch.state.events?.length, 2);
  assert.ok(batch.state.events?.every((e) => e.at && e.source));
});
const restaurant =
  "Build a restaurant site under ₹40,000. No online payments. Every booking needs a prepaid deposit online. We need it soon.";
const load = (text: string): State => ({
  ...initial,
  sources: { original: text },
  items: checkRequirements(text, prepare(text)),
});
test("restaurant preserves the cap and both quotes, resolves payment separately", () => {
  const s = load(restaurant);
  const issue = s.items.find((i) => i.kind === "conflict")!;
  assert.deepEqual(issue.quotes, [
    "No online payments.",
    "Every booking needs a prepaid deposit online.",
  ]);
  const budget = s.items.find((i) => i.requirement === "Budget")!;
  assert.equal(budget.kind, "constraint");
  assert.ok(safe(budget, s));
  assert.match(budget.statement, /under ₹40,000/);
  const reply = "Take deposits at the restaurant. No online payments.";
  const suggested = replySuggestion(issue, reply)!;
  const next = applyDecision(s, {
    id: "answer",
    target: issue.id,
    revision: 0,
    reply,
    statement: suggested.statement,
    kind: suggested.kind,
  });
  assert.equal(next.items.at(-1)?.status, "approved");
  assert.match(deriveBrief(next).brief, /Exclusions\n• No online payments/);
  assert.match(deriveBrief(next).questionText, /launch/);
  assert.doesNotMatch(deriveBrief(next).questionText, /budget|prepaid/);
  assert.equal(deriveBrief(next).tasks.length, 0);
});
test("preserve decimal and regional money with both extractors", () => {
  for (const amount of [
    "₹1.5 lakh",
    "$499.99",
    "₹1,50,000",
    "€2,500.75",
    "₹2.5 crore",
  ]) {
    const text = "Budget is " + amount + ".";
    for (const items of [
      prepare(text),
      prepare(text, [
        {
          statement: text,
          kind: "constraint",
          priority: "scope",
          topic: "Budget",
          question: null,
          quotes: [text],
        },
      ]),
    ]) {
      const rows = checkRequirements(text, items);
      assert.equal(
        rows.find((i) => i.requirement === "Budget")?.statement,
        text,
      );
      assert.equal(rows.filter((i) => i.kind === "work").length, 0);
    }
  }
});
test("two-sided access conflict, vague performance, duplicates, conditions and fabricated quotes", () => {
  assert.equal(load("No login. Accounts required.").items[0].kind, "conflict");
  assert.match(
    deriveBrief(load("Build a fast checkout.")).questionText,
    /response time/,
  );
  assert.match(
    deriveBrief(load("Add delivery if the courier signs by Friday."))
      .questionText,
    /courier/,
  );
  assert.ok(similar("Show photos", "Display images"));
  assert.ok(!similar("Show 20 photos", "Show 30 photos"));
  assert.ok(!similar("Show photos by May", "Show photos by July"));
  const candidate = {
    statement: "Add Stripe",
    topic: "Work",
    kind: "work" as const,
    question: null,
    quotes: ["Show hours."],
    priority: "scope" as const,
  };
  assert.ok(make(candidate, "Show hours.").flags.length);
  assert.ok(
    make({ ...candidate, statement: "Enable drone delivery." }, "Show hours.")
      .flags.length,
  );
  assert.ok(make(candidate, "Build an app.").flags.length);
  assert.equal(
    output.safeParse({ items: [{ ...candidate, quotes: [] }] }).success,
    false,
  );
  assert.equal(
    output.safeParse({ items: [{ ...candidate, kind: "invented" }] }).success,
    false,
  );
  assert.ok(output.safeParse({ items: [] }).success);
});
test("cycles, readiness, version compare, order, privacy and redo", () => {
  const s = load("Make a menu. Show hours.");
  const [a, b] = s.items;
  assert.equal(assess(initial).score, 0);
  const annotated: State = {
    ...s,
    details: {
      [a.id]: { notes: "PRIVATEz99", links: [b.id] },
      [b.id]: { links: [a.id] },
    },
  };
  assert.equal(assess(annotated).rows.filter((r) => r.cycle).length, 2);
  const session = sessionReducer(
    { ...emptySession, state: annotated },
    { type: "approve", id: a.id, revision: 0 },
  );
  assert.equal(compare(s, session.state)[0].change, "Changed");
  assert.equal(compare(initial, s)[0].change, "Added");
  assert.equal(compare(s, initial)[0].change, "Removed");
  assert.doesNotMatch(
    markdown(buildDocument(session.state, "Test")),
    /PRIVATEz99/,
  );
  assert.match(
    markdown(buildDocument(session.state, "Test", true)),
    /PRIVATEz99/,
  );
  const deferred = {
    ...session.state,
    details: { [a.id]: { level: "Won't Have" as const } },
  };
  assert.deepEqual(deriveBrief(deferred).tasks, []);
  assert.match(markdown(buildDocument(deferred, "Test")), /Deferred/);
  const undone = sessionReducer(session, { type: "undo" });
  assert.equal(
    sessionReducer(undone, { type: "redo" }).state.items[0].status,
    "approved",
  );
  const other = sessionReducer(undone, {
    type: "annotate",
    patch: {
      order: deriveBrief(s)
        .questionItems.map((i) => i.id)
        .reverse(),
    },
  });
  assert.equal(sessionReducer(other, { type: "redo" }), other);
  assert.deepEqual(
    deriveBrief(other.state).questions,
    deriveBrief(s).questions.reverse(),
  );
});
test("Dexie upgrades v1 and retains unknown records, stale writes fail and copies survive deletion", async () => {
  const old = new Dexie("BriefReadyProjects");
  old.version(1).stores({ projects: "id,updated" });
  const state = load("Build a site. No login.");
  const v1 = {
    id: "legacy",
    schema: 1,
    state,
    name: "Test",
    updated: 3,
    rev: 1,
  };
  await old
    .table("projects")
    .bulkPut([v1, { id: "future", updated: 4, schema: 12 }]);
  old.close();
  const p = (await library.projects.get("legacy"))!;
  assert.equal(p.schema, 2);
  assert.deepEqual(p.data.state, state);
  assert.equal((await library.projects.get("future"))?.schema, 12);
  assert.throws(() => migrate({ schema: 99 }));
  assert.throws(() => migrate({ ...p, data: { ...p.data, text: "mismatch" } }));
  const next = await commit({
    ...p,
    versions: [{ at: 9, label: "One", data: p.data }],
  });
  await assert.rejects(commit(p), Conflict);
  const copy = await commit({ ...blank(next.data), versions: next.versions });
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(copy))).data, p.data);
  await removeProject(next);
  assert.ok(await library.projects.get(copy.id));
  assert.deepEqual(
    (await library.projects.get(copy.id))?.versions[0].data,
    p.data,
  );
  await library.delete();
});

const gateRequest =
  "Build a restaurant website with a digital menu and table reservations. Keep the budget under ₹40,000. No online payments. Every booking needs a prepaid deposit online. We want it launched soon.";
test("restaurant work is distinct from budget and launch in both extraction paths", () => {
  for (const [text, n] of [
    [gateRequest, 1],
    ["Build a booking form for under ₹10,000", 1],
    ["Build a monthly budget tracker", 1],
    ["Deploy the website soon", 1],
    ["Launch by 15 March 2027", 0],
  ] as const) {
    const mocked = text
      .match(/[^.]+\.?/g)!
      .map((q) => ({
        kind: "work" as const,
        topic: "Site",
        statement: q.trim(),
        quotes: [q.trim()],
        question: null,
        priority: "scope" as const,
      }));
    for (const model of [undefined, mocked]) {
      const items = checkRequirements(text, prepare(text, model));
      const state = { ...initial, items, sources: { original: text } };
      assert.equal(items.filter((i) => i.kind === "work").length, n, text);
      assert.equal(
        items.filter(
          (i) => i.requirement === "Launch or delivery" && i.question,
        ).length,
        text.startsWith("Launch by") ? 0 : 1,
      );
      if (text.includes("₹"))
        assert.equal(
          items.filter(
            (i) => i.kind === "constraint" && i.requirement === "Budget",
          ).length,
          1,
        );
      if (text !== gateRequest) continue;
      assert.equal(
        items.filter((i) => i.statement.includes("40,000")).length,
        1,
      );
      for (const i of items) if (safe(i, state)) i.status = "approved";
      assert.deepEqual(deriveBrief(state).tasks, [text.split(".")[0] + "."]);
      const doc = buildDocument(state, "Restaurant");
      assert.doesNotMatch(
        doc.blocks.find((b) => b.heading === "Acceptance criteria")!.body,
        /40,000|launched soon/,
      );
    }
  }
});
test("restaurant payment exclusion and location are separately confirmed and reversible", () => {
  const s = load(gateRequest);
  const issue = s.items.find((i) => i.kind === "conflict")!;
  const reply = "Take deposits at the restaurant. No online payments.";
  const change = {
    id: "pay",
    target: issue.id,
    revision: 0,
    reply,
    ...replySuggestion(issue, reply)!,
  };
  const next = applyDecision(s, change);
  const result = deriveBrief(next);
  assert.deepEqual(result.sections.find(([h]) => h === "Exclusions")?.[1], [
    "No online payments.",
  ]);
  assert.deepEqual(result.sections.find(([h]) => h === "Constraints")?.[1], [
    "Deposits are taken at the restaurant.",
  ]);
  assert.equal(result.answers[0].reply, reply);
  assert.deepEqual(
    result.questionItems,
    deriveBrief(s).questionItems.filter((i) => i !== issue),
  );
  assert.equal(applyDecision(next, change), next);
  assert.equal(applyDecision(s, { ...change, kind: "work" }), s);
  assert.equal(result.tasks.length, 0);
  assert.match(
    markdown(buildDocument(next, "Test")),
    /Deposits are taken at the restaurant/,
  );
});
