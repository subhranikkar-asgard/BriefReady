import type { State, Item, Kind } from "./contract";
import { affectedWork, assess } from "./analysis";
import { deriveBrief } from "./review";

const pickup =
  /\b(?:pick[ -]?up only|only (?:offer )?pick[ -]?up|no deliver(?:y|ies)|collection only)\b/i;
const tracking =
  /\b(?:delivery tracking|track (?:my |the )?(?:order|deliver)|delivery status)\b/i;
export function reviewChange(
  s: State,
  item: Item,
  kind: Kind,
  statement: string,
) {
  const baseline = s.items.filter((i) => i.status === "approved");
  const deliveryBoundary =
    kind === "work" && tracking.test(statement)
      ? baseline.find((i) => pickup.test(i.statement))
      : undefined;
  const paymentBoundary =
    /online payment|pay online/i.test(statement) &&
    (kind === "work" || kind === "exclusion")
      ? baseline.find(
          (other) =>
            other.kind === (kind === "work" ? "exclusion" : "work") &&
            /pay online|online payment/i.test(other.statement),
        )
      : undefined;
  const boundary = deliveryBoundary ?? paymentBoundary;
  const approved = item.status === "approved";
  const same =
    approved &&
    item.kind === kind &&
    item.statement.trim().toLowerCase() === statement.trim().toLowerCase();
  const category = same
    ? "Clarification"
    : kind === "work" && (!approved || item.kind !== "work" || boundary)
      ? "Addition"
      : approved && item.kind === "work" && kind !== "work"
        ? "Removal"
        : approved
          ? "Change"
          : "Clarification";
  const ids = new Set([item.id, ...(boundary ? [boundary.id] : [])]);
  for (const id of Array.from(ids))
    for (const dep of affectedWork(s, id)) ids.add(dep.id);
  const affected = assess(s).rows.filter((r) => ids.has(r.id));
  const risks = affected.flatMap((r) => (r.concern ? [r.concern] : []));
  if (deliveryBoundary)
    risks.unshift(
      "Delivery tracking conflicts with pickup-only scope. Confirm fulfillment, tracking data and delivery ownership.",
    );
  else if (paymentBoundary)
    risks.unshift(
      "The reply conflicts with an approved payment decision. Confirm the replacement with the client.",
    );
  else if (category !== "Clarification")
    risks.push(
      "Recheck effort, delivery dates and acceptance tests with the client.",
    );
  return {
    category,
    baseline: deriveBrief(s).tasks.length,
    affected: affected.map((r) => r.item.statement),
    risks: Array.from(new Set(risks)),
    requiresReview:
      !!baseline.length && (approved || kind === "work" || !!boundary),
    otherBoundary: boundary && boundary.id !== item.id ? boundary : undefined,
  };
}
