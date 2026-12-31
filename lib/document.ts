import { literal } from "./handoff";
import type { State } from "./contract";
import { deriveBrief } from "./review";
import { assess } from "./analysis";
export function buildDocument(state: State, name: string, internal = false) {
  const d = state.document ?? {};
  const key = internal ? "internal." : "client.";
  const base = deriveBrief(state);
  const { rows } = assess(state);
  const work = base.taskItems
    .map((i) => rows.find((r) => r.id === i.id)!)
    .filter(Boolean);
  const approved = rows.filter(
    (r) => r.item.status === "approved" && r.m.level !== "Won't Have",
  );
  const list = (arr: string[]) => arr.map((x) => "• " + x).join("\n");
  const category = (type: string) =>
    list(
      work
        .filter((r) => r.category === type)
        .map((r) => base.taskItems.find((i) => i.id === r.id)!.statement),
    );
  const section = (title: string) =>
    list([...(base.sections.find(([t]) => t === title)?.[1] ?? [])]);
  const title = d[key + "title"]?.trim() || name || "Project brief";
  const brand = d[key + "brand"]?.trim() || "BriefReady";
  const pending = base.pending.filter((i) => !base.questionItems.includes(i));
  const goal = base.tasks[0] || "Project goal awaiting approval.";
  const proposed = work.filter((r) => r.m.assumption !== "Rejected");
  // Construct client content only from the listed fields. Never spread an entire review or its history into output.
  const sections: [string, string][] = [
    [
      "Executive summary",
      goal +
        " " +
        base.tasks.length +
        " reviewed deliverable(s). " +
        base.questions.length +
        " open question(s).",
    ],
    ["Project overview", goal],
    ["Business objectives", "To confirm with the client."],
    ["Target audience", "To confirm with the client."],
    ["Project scope", section("Agreed work")],
    ["Functional requirements", category("Functional")],
    ["Non-functional requirements", category("Non-functional")],
    ["Technical requirements", category("Technical")],
    [
      "Project deliverables",
      base.taskItems
        .map((i) => "[ ] " + i.statement + "  ·  " + i.id.slice(0, 8))
        .join("\n"),
    ],
    [
      "Acceptance criteria",
      list(
        work.map(
          (r) =>
            r.id.slice(0, 8) +
            " · " +
            (r.m.agreed ? "Agreed" : "Proposed") +
            " — " +
            r.criterion,
        ),
      ),
    ],
    [
      "Success metrics",
      list(work.map((r) => r.id.slice(0, 8) + " · To validate — " + r.metric)),
    ],
    [
      "Dependencies",
      [
        section("Client to provide"),
        ...work.flatMap((r) =>
          r.links.map(
            (id) =>
              r.id.slice(0, 8) +
              " requires " +
              (approved.find((x) => x.id === id)?.item.statement ??
                "an input pending confirmation"),
          ),
        ),
      ]
        .filter(Boolean)
        .join("\n"),
    ],
    [
      "Assumptions",
      list([
        ...new Set(
          proposed.map(
            (r) =>
              (r.m.assumption === "Confirmed" ? "Confirmed" : "Unconfirmed") +
              " — " +
              (internal || !r.suggested
                ? r.assumption
                : "Delivery depends on a client-supplied input."),
          ),
        ),
      ]),
    ],
    ["Constraints", section("Constraints")],
    [
      "Risk assessment",
      internal
        ? list(
            rows
              .filter((r) => r.concern)
              .map((r) => r.item.statement + " — " + r.concern),
          )
        : list([
            ...new Set(approved.filter((r) => r.concern).map((r) => r.concern)),
          ]),
    ],
    [
      "Out-of-scope items",
      [
        section("Exclusions"),
        ...rows
          .filter((r) => r.m.level === "Won't Have" && r.item.kind === "work")
          .map((r) => "Deferred · " + r.item.statement),
      ]
        .filter(Boolean)
        .join("\n"),
    ],
    ["Outstanding questions", base.questionText],
    [
      "Pending decisions",
      pending.length
        ? pending.length +
          " additional items awaiting review. They are excluded from commitments."
        : "",
    ],
    [
      "Client approval and sign-off",
      [
        section("Final approval"),
        "[ ] Check scope and exclusions",
        "[ ] Confirm delivery and payment terms",
        "[ ] Agree on tests and resolve outstanding questions",
        "[ ] Record written approval separately",
      ]
        .filter(Boolean)
        .join("\n"),
    ],
  ];
  if (internal) {
    sections.push(
      [
        "Internal evidence and notes",
        rows
          .map((r) =>
            [
              r.id + " · " + r.item.statement,
              r.item.quotes.join(" / "),
              r.confidence,
              r.m.notes,
              r.why,
            ]
              .filter(Boolean)
              .join("\n"),
          )
          .join("\n\n"),
      ],
      [
        "Change history",
        state.events
          ?.map(
            (e) =>
              new Date(e.at).toISOString() +
              " · " +
              e.action +
              " · " +
              e.source,
          )
          .join("\n") ?? "",
      ],
    );
  }
  const blocks = sections.map(([heading, body]) => {
    const id = key + heading;
    return {
      id,
      heading,
      body: d[id] ?? (body || "None recorded."),
      hidden: d[id + ".hide"] === "yes",
      generated: body,
    };
  });
  return { title, brand, internal, blocks, key };
}
export type BriefDocument = ReturnType<typeof buildDocument>;
export function markdown(doc: BriefDocument) {
  return (
    "# " +
    literal(doc.title) +
    "\n\n" +
    literal(doc.brand) +
    " · " +
    (doc.internal ? "Private internal review" : "Client brief") +
    "\n\n" +
    doc.blocks
      .filter((b) => !b.hidden)
      .map(
        (b) =>
          "## " +
          literal(b.heading) +
          "\n\n" +
          b.body
            .split("\n")
            .map((line) =>
              line.startsWith("[ ] ")
                ? "[ ] " + literal(line.slice(4))
                : literal(line),
            )
            .join("\n"),
      )
      .join("\n\n")
  );
}
