import type { State, Item } from "./contract";
import { deriveBrief, safe } from "./review";

function tokens(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/sign[\s-]?in|log in/g, "login")
      .replace(/purchas\w*|buy\b/g, "order")
      .replace(/display|list\b|view\b/g, "show")
      .replace(/\bsite\b/g, "website")
      .replace(/reservation/g, "booking")
      .replace(/users?|visitors?|customers?/g, "client")
      .replace(/photographs?|images?/g, "photo")
      .replace(/e-mail/g, "email")
      .match(/[a-z0-9₹$€£.]+/g)
      ?.map((w) => w.replace(/\.$/, "").replace(/s$/, ""))
      .filter(
        (w) =>
          w &&
          !/^(can|should|must|add|a|the|to|for|an|build|make|create|please|include|with|allow|enable|we|want|need|let|client|and|of|our|be|able|provide)$/.test(
            w,
          ),
      ) ?? []
  );
}
export function similar(x: string, y: string) {
  if (x.trim().toLowerCase() === y.trim().toLowerCase()) return true;
  const fixed = (s: string) =>
    s
      .toLowerCase()
      .match(
        /\d+(?:[.,]\d+)*|\b(?:jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*|mon\w*|tue\w*|wed\w*|thu\w*|fri\w*|sat\w*|sun\w*|no|exclude|without|not|later|one|two|three|four|five|six|seven|eight|nine|ten)\b|[₹€$£]/g,
      )
      ?.join("|");
  if (fixed(x) !== fixed(y)) return false;
  const a = new Set(tokens(x)),
    b = new Set(tokens(y));
  return (
    a.size > 0 &&
    [...a].filter((k) => b.has(k)).length / Math.max(a.size, b.size) >= 0.72
  );
}
export function assess(state: State) {
  const active = state.items.filter(
    (i) => !["superseded", "rejected"].includes(i.status),
  );
  const questions = deriveBrief(state).questionItems;
  const links = (item: Item) => state.details?.[item.id]?.links ?? [];
  // Keep deferred rows available for editing, but never count them as
  // delivered inputs or require their own checks for this release.
  const deferred = new Set(
    active
      .filter(
        (i) =>
          i.status === "approved" &&
          i.kind === "work" &&
          state.details?.[i.id]?.level === "Won't Have",
      )
      .map((i) => i.id),
  );
  const graph = new Map(
    active.filter((i) => !deferred.has(i.id)).map((i) => [i.id, links(i)]),
  );
  const byId = new Map(active.map((i) => [i.id, i]));
  const cyclic = (id: string) => {
    const seen = new Set<string>();
    const path = (node: string): boolean => {
      if (seen.has(node)) return false;
      seen.add(node);
      return graph.get(node)?.some((n) => n === id || path(n)) ?? false;
    };
    return path(id);
  };
  const rows = active.map((item, index) => {
    const { id, statement: text } = item;
    const m = state.details?.[id] ?? {};
    const conflict = item.kind === "conflict";
    const supported = !!safe(item, state);
    const question = questions.includes(item);
    const why = conflict
      ? "The quoted terms cannot both apply. Resolve this before committing."
      : /style reference|visual style/i.test(item.question ?? "")
        ? "References turn subjective design language into a reviewable target."
        : /who gives final approval/i.test(item.question ?? "")
          ? "Identify the person who can accept delivery and approve changes."
          : item.requirement === "Additional requirements"
            ? "Check for omitted work before agreeing on a price."
            : item.requirement === "Budget"
              ? "Determine which options are affordable."
              : item.priority === "timing"
                ? "Affects the delivery plan."
                : item.priority === "dependency"
                  ? "Confirm who supplies the input before work begins."
                  : item.priority === "scope"
                    ? "Defines what the team must deliver."
                    : "Clarifies acceptance and ownership.";
    const category =
      /সেকেন্ড|सेकंड|सेकेंड|\b(load|latency|response time|speed|fast|accessibility|uptime|secure|performance|seconds?|ms|availability|privacy)\b/i.test(
        text,
      )
        ? "Non-functional"
        : /\b(api|database|server|integration|hosting|framework)\b/i.test(text)
          ? "Technical"
          : "Functional";
    const duplicate = active
      .slice(0, index)
      .find(
        (other) =>
          !deferred.has(other.id) &&
          other.kind === item.kind &&
          similar(other.question || other.statement, item.question || text),
      );
    const prerequisites = links(item);
    const suggested =
      item.kind === "work"
        ? active.find(
            (t) =>
              t.kind === "dependency" &&
              !prerequisites.includes(t.id) &&
              (tokens(t.statement).some((k) => tokens(text).includes(k)) ||
                /website|portal|site|portfolio/i.test(text)),
          )
        : undefined;
    const cycle = cyclic(id);
    const unresolved = prerequisites.filter(
      (n) =>
        deferred.has(n) ||
        byId.get(n)?.status !== "approved" ||
        byId.get(n)?.kind === "exclusion",
    );
    const concern = cycle
      ? "Circular prerequisite. Remove a link before scheduling."
      : unresolved.some((n) => deferred.has(n))
        ? "Deferred prerequisite. Restore the input to scope or revise the dependency."
        : unresolved.length
          ? "Unresolved dependency. Confirm the upstream deliverable."
          : conflict
            ? "Contradictory terms. Get one written decision."
            : duplicate
              ? "Possible overlap. Compare the original wording before estimating twice."
              : item.kind !== "exclusion" &&
                  /পেমেন্ট|भुगतान|पेमेंट|payment|deposit|checkout|card|bank/i.test(
                    text,
                  )
                ? "Payment handling needs validation. Confirm provider and refund rules."
                : /asap|urgent|soon|immediately|\b100%|real.time|unlimited/i.test(
                      item.quotes.join(" "),
                    )
                  ? "Feasibility uncertain. Confirm capacity and a realistic target."
                  : item.kind === "dependency"
                    ? "External input may delay delivery. Confirm ownership and due date."
                    : item.kind === "unclear"
                      ? "Ambiguous scope. Agree on one testable outcome."
                      : "";
    const criterion = /response time|load|fast|latency/i.test(text)
      ? "Measure response time under agreed load and compare with the client’s threshold."
      : /menu|prices/i.test(text)
        ? "Open the menu and compare every listed item and price with the supplied catalogue."
        : /booking|reservation/i.test(text)
          ? "Submit a valid booking and verify one matching reservation is recorded."
          : /login|sign in/i.test(text)
            ? "Try valid and invalid credentials and verify access matches the agreed rules."
            : "Demonstrate “" +
              text +
              "” end to end and record the observed result against the agreed scope.";
    const assumption =
      suggested || prerequisites.length
        ? "Delivery depends on a client-supplied input."
        : "The client will supply a representative example for acceptance testing.";
    const blocking =
      item.status === "pending" &&
      (m.blocking ??
        (conflict ||
          item.priority === "timing" ||
          item.priority === "scope" ||
          item.kind === "work" ||
          (!!item.flags.length && !question)));
    const created = state.events?.find((e) => e.id === id)?.at ?? state.created;
    return {
      id,
      item,
      deferred: deferred.has(id),
      category,
      question,
      blocking,
      why,
      duplicate,
      suggested,
      links: prerequisites,
      unresolved,
      cycle,
      concern,
      criterion: m.criterion ?? criterion,
      metric:
        m.metric ??
        (category === "Non-functional"
          ? "What numeric threshold, test load and measurement window apply?"
          : "What proportion of test cases must pass for acceptance?"),
      assumption,
      confidence: supported
        ? "Supported by verified source text. Check meaning before approval."
        : !item.evidence.length
          ? "No verified passage. Client input needed."
          : "Evidence available, but clarification is required.",
      m,
      created,
      updated: state.events?.filter((e) => e.id === id).at(-1)?.at ?? created,
    };
  });
  const work = rows.filter(
    (r) => r.item.kind === "work" && r.m.level !== "Won't Have",
  );
  const inScope = rows.filter((r) => !r.deferred);
  const blockers = inScope.filter(
    (r) => r.blocking || r.cycle || r.unresolved.length,
  );
  const rules: [string, boolean, string][] = [
    [
      "Completeness",
      !!work.length &&
        ["Budget", "Launch or delivery", "Additional requirements"].every((k) =>
          state.items.some(
            (i) =>
              i.requirement === k &&
              (i.status === "approved" || i.disposition === "Not applicable"),
          ),
        ),
      "Review work and the three essentials.",
    ],
    [
      "Clarity",
      !inScope.some((r) => r.item.kind === "unclear" || r.duplicate),
      "Resolve vague wording or duplicates.",
    ],
    [
      "Contradictions",
      !rows.some((r) => r.item.kind === "conflict"),
      "Resolve conflicting evidence.",
    ],
    [
      "Blocking decisions",
      !blockers.length,
      "Answer or reclassify blocking questions.",
    ],
    [
      "Acceptance tests",
      !!work.length && work.every((r) => r.m.agreed && r.criterion.trim()),
      "Confirm tests with the client.",
    ],
    [
      "Dependencies",
      !inScope.some(
        (r) =>
          r.unresolved.length ||
          r.cycle ||
          (r.item.kind === "dependency" &&
            !r.m.riskReviewed &&
            r.item.status === "pending"),
      ),
      "Confirm inputs and remove cycles.",
    ],
    [
      "Risks",
      inScope.every((r) => !r.concern || r.m.riskReviewed),
      "Review risks and mitigations.",
    ],
    [
      "Scope",
      work.some((r) => r.item.status === "approved") &&
        rows.every((r) => r.item.status === "approved"),
      "Approve, reject or answer remaining items.",
    ],
  ];
  return {
    rows,
    blockers,
    rules,
    score: work.length
      ? Math.round((rules.filter((r) => r[1]).length * 100) / 8)
      : 0,
  };
}
export function compare(a: State, b: State) {
  const current = (s: State) =>
    s.items.filter((i) => i.status !== "superseded");
  const left = current(a),
    right = current(b);
  return [...new Set([...left, ...right].map((i) => i.id))].flatMap((id) => {
    const before = left.find((i) => i.id === id),
      after = right.find((i) => i.id === id);
    const view = (s: State, i?: Item) =>
      i
        ? [
            i.question || i.statement,
            i.status,
            ...Object.entries(s.details?.[id] ?? {})
              .filter(([, v]) => v !== undefined)
              .map(([field, value]) => {
                const names: Record<string, string> = {
                  level: "Priority",
                  notes: "Private note",
                  links: "Requires",
                  agreed: "Test confirmed",
                  criterion: "Acceptance test",
                  partial: "Partial reply",
                  followUp: "Question",
                  metric: "Success measure",
                  riskReviewed: "Risk reviewed",
                  blocking: "Blocking",
                  assumption: "Assumption",
                };
                const detail = Array.isArray(value)
                  ? value
                      .map(
                        (key) =>
                          s.items.find((item) => item.id === key)?.statement ||
                          "Removed input",
                      )
                      .join(", ") || "None"
                  : typeof value === "boolean"
                    ? value
                      ? "Yes"
                      : "No"
                    : value;
                return (names[field] ?? field) + " — " + detail;
              }),
            i.quotes.join(" / "),
          ].join(" · ")
        : "";
    const from = view(a, before),
      to = view(b, after);
    return from === to
      ? []
      : [
          {
            id,
            from,
            to,
            change: !before ? "Added" : !after ? "Removed" : "Changed",
          },
        ];
  });
}
// Walk reverse edges once per affected requirement, even when a graph contains cycles.
export function affectedWork(state: State, id: string) {
  const reverse = new Map<string, Item[]>();
  for (const i of state.items) {
    if (i.status === "superseded" || i.status === "rejected") continue;
    for (const input of state.details?.[i.id]?.links ?? [])
      reverse.set(input, [...(reverse.get(input) ?? []), i]);
  }
  const found: Item[] = [],
    seen = new Set([id]);
  for (const input of seen)
    for (const i of reverse.get(input) ?? [])
      if (!seen.has(i.id)) {
        seen.add(i.id);
        found.push(i);
      }
  return found;
}
export function impact(state: State, item: Item) {
  const others = affectedWork(state, item.id);
  return (
    (others.length
      ? "Recheck dependent work — " +
        others.map((i) => i.statement).join(", ") +
        ". "
      : "No linked deliverables. ") +
    (item.priority === "timing"
      ? "Revisit scheduling. "
      : "Recheck complexity, feasibility and acceptance tests. ") +
    "Cost and timing need effort, rates and capacity before estimation."
  );
}
