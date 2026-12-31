import test from "node:test";
import assert from "node:assert/strict";
import { prepare, checkRequirements } from "../lib/verify";
import { initial, deriveBrief, safe } from "../lib/review";

// Frozen synthetic labels. Each sentence is a separate expected fact.
// B = missing budget, D = missing delivery date, S = missing scope boundary.
const cases = [
  ["Build a canoe rental directory.", "work", "BDS"],
  [
    "Create a clinic appointment app. No social login.",
    "work exclusion",
    "BDS",
  ],
  [
    "Design a bilingual museum brochure. Budget is €860.",
    "work constraint",
    "DS",
  ],
  ["Make a stock dashboard. Launch on 7 July 2028.", "work constraint", "BS"],
  [
    "Build a chess club portal. No additional features.",
    "work exclusion",
    "BD",
  ],
  [
    "Create a pet adoption website. We will send the photos.",
    "work dependency",
    "BDS",
  ],
  ["Show the ferry timetable. Budget is ₹37,500.", "work constraint", "DS"],
  [
    "Design a coffee label. No additional requirements.",
    "work exclusion",
    "BD",
  ],
  ["Create a cycling app. Launch on 2028-04-19.", "work constraint", "BS"],
  ["Build a campsite map. No online reservations.", "work exclusion", "BDS"],
  [
    "Build a volunteer roster. Budget is $730. Launch on 12 May 2028.",
    "work constraint constraint",
    "S",
  ],
  ["Create a sailing school website. No payments.", "work exclusion", "BDS"],
  [
    "Design a graduation poster. I will provide the photographs.",
    "work dependency",
    "BDS",
  ],
  [
    "Build a stationery shop. Budget is ₹18,700. No additional features.",
    "work constraint exclusion",
    "D",
  ],
  [
    "Show library opening times. No additional requirements.",
    "work exclusion",
    "BD",
  ],
  [
    "Create a conference agenda. Launch on 2 October 2028.",
    "work constraint",
    "BS",
  ],
  ["Build a freight tracker. No customer login.", "work exclusion", "BDS"],
  ["Make a meal planner. Budget is £920.", "work constraint", "DS"],
  [
    "Design an orchestra logo. No additional requirements.",
    "work exclusion",
    "BD",
  ],
  [
    "Create a recycling guide. We will supply the content.",
    "work dependency",
    "BDS",
  ],
  [
    "Build a homework portal. Launch on 19 June 2028. No additional features.",
    "work constraint exclusion",
    "B",
  ],
  ["Create a textile catalogue. Budget is €640.", "work constraint", "DS"],
  ["Build a visitor counter. No analytics.", "work exclusion", "BDS"],
  ["Make a weather dashboard. Launch on 2028-09-03.", "work constraint", "BS"],
  [
    "Design a theatre programme. No additional features.",
    "work exclusion",
    "BD",
  ],
  [
    "Build a hostel directory. I will provide the copy.",
    "work dependency",
    "BDS",
  ],
  ["Create a parking app. Budget is ₹61,000.", "work constraint", "DS"],
  ["Build a charity site. No donations.", "work exclusion", "BDS"],
  ["Show the bus routes. Launch on 8 August 2028.", "work constraint", "BS"],
  [
    "Build a flower shop. Budget is $910. Launch on 9 May 2028. No additional requirements.",
    "work constraint constraint exclusion",
    "",
  ],
];
test("30 synthetic local requests: evidence-backed facts and essential blockers", () => {
  let expected = 0,
    supported = 0,
    proposed = 0,
    missed = 0,
    blockers = 0,
    invented = 0;
  for (const [text, kinds, gaps] of cases) {
    const items = checkRequirements(text, prepare(text));
    const state = { ...initial, items, sources: { original: text } };
    const result = deriveBrief(state);
    assert.equal(result.tasks.length, 0);
    const facts = text.split(/(?<=\.) /);
    const labels = kinds.split(" ");
    assert.equal(labels.length, facts.length);
    expected += facts.length;
    blockers += gaps.length;
    for (const [j, label] of [
      "Budget",
      "Launch or delivery",
      "Additional requirements",
    ].entries()) {
      if (
        gaps.includes("BDS"[j]) &&
        !result.questionItems.some((i) => i.requirement === label)
      )
        missed++;
    }
    const seen = new Set();
    for (const item of items.filter((i) => !i.question && safe(i, state))) {
      proposed++;
      const idx = facts.findIndex(
        (f, index) =>
          (labels[index] === "dependency"
            ? f.replace(/^(I|We) will /, "Please ")
            : f) === item.statement && item.evidence.some((e) => e.quote === f),
      );
      if (idx < 0) invented++;
      else if (labels[idx] === item.kind) seen.add(idx);
    }
    supported += seen.size;
  }
  console.log({ expected, supported, proposed, invented, blockers, missed });
  assert.equal(supported, expected);
  assert.equal(missed, 0);
  assert.equal(invented, 0);
});
