// Run with node --import tsx tests/extraction.mjs
import { prepare, checkRequirements } from "../lib/verify.ts";
import { deriveBrief, initial } from "../lib/review.ts";

// Expected suggestion kinds and essential questions, labelled before running.
// B = budget, D = launch/delivery, S = additional scope.
const cases = [
  ["Build a website.", "work", "BDS"],
  ["No booking system.", "exclusion", "BDS"],
  ["We will send the photos.", "dependency", "BDS"],
  ["Launch on 3 May. Launch on 8 May.", "conflict", "BDS"],
  ["Launch on 15 February 2027.", "constraint", "BS"],
  ["My budget is ₹25,000.", "constraint", "DS"],
  ["Launch on 15 February.", "unclear", "BDS"],
  ["Maybe add ordering later.", "unclear", "BDS"],
  ["No additional requirements.", "exclusion", "BD"],
  ["Budget TBD.", "unclear", "BDS"],
  ["Budget is $500. Budget is $800.", "unclear", "BDS"],
  [
    "Build a shop. Budget is €500. Launch on 2027-03-01. No additional requirements.",
    "work constraint constraint exclusion",
    "",
  ],
];
let falseApprovals = 0,
  missed = 0,
  mismatch = 0,
  errors = 0;
for (const [text, expected, gaps] of cases) {
  const items = checkRequirements(text, prepare(text));
  const result = deriveBrief({
    ...initial,
    items,
    sources: { original: text },
  });
  const kinds = items
    .filter((i) => i.kind !== "missing")
    .map((i) => i.kind)
    .join(" ");
  const actual = ["Budget", "Launch or delivery", "Additional requirements"]
    .map((label, index) =>
      result.questionItems.some((i) => i.requirement === label)
        ? "BDS"[index]
        : "",
    )
    .join("");
  falseApprovals += result.tasks.length;
  missed += [...gaps].filter((g) => !actual.includes(g)).length;
  mismatch += items
    .flatMap((i) => i.evidence)
    .filter((e) => text.slice(e.start, e.end) !== e.quote).length;
  if (kinds !== expected || actual !== gaps) errors++;
  console.log([text, expected, kinds, gaps || "—", actual || "—"].join(" | "));
}
console.log({ falseApprovals, missed, mismatch, errors });
