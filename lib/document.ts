import { generated, local } from "./language";
import { literal, handoff } from "./handoff";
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
    (r) => r.item.status === "approved" && !r.deferred,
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
  const title = d[key + "title"]?.trim() || handoff(base, name).title;
  const brand = d[key + "brand"]?.trim() || "BriefReady";
  const pending = base.pending.filter((i) => !base.questionItems.includes(i));
  const ref = (id: string) =>
    internal
      ? id.slice(0, 8)
      : "Deliverable " + (work.findIndex((r) => r.id === id) + 1);
  const measures = (field: "metric" | "criterion") => {
    const groups = new Map<string, string[]>();
    for (const r of work) {
      const value =
        (field === "criterion"
          ? r.m.agreed
            ? "Agreed"
            : "Proposed"
          : "To validate") +
        " — " +
        r[field];
      // Only deduplicate identical defaults. Preserve explicitly authored tests separately.
      const key =
        r.m[field] !== undefined || (field === "criterion" && r.m.agreed)
          ? ref(r.id) + " · " + value
          : value;
      const ids = groups.get(key) ?? [];
      ids.push(ref(r.id));
      groups.set(key, ids);
    }
    return list(
      [...groups].map(([text, ids]) =>
        text.startsWith(ids[0] + " · ")
          ? text
          : (!internal && ids.length === work.length && ids.length > 1
              ? "All deliverables"
              : ids.join(", ")) +
            " · " +
            text,
      ),
    );
  };
  const lang = state.language;
  const count = (n: number, noun: string) =>
    n + " " + noun + (n === 1 ? "" : "s");
  const proposed = work.filter((r) => r.m.assumption !== "Rejected");
  // Construct client content only from the listed fields. Never spread an entire review or its history into output.
  const sections: [string, string][] = [
    [
      "Executive summary",
      lang && lang !== "en"
        ? [
            local("Project deliverables", lang) + " · " + base.tasks.length,
            local("Outstanding questions", lang) +
              " · " +
              base.questions.length,
            local("Pending decisions", lang) + " · " + pending.length,
          ].join("\n")
        : [
            count(base.tasks.length, "reviewed deliverable"),
            count(base.questions.length, "outstanding question"),
            count(pending.length, "other pending decision"),
          ].join(" · "),
    ],
    ["Project overview", ""],
    ["Business objectives", ""],
    ["Target audience", ""],
    ["Project scope", section("Agreed work")],
    ["Functional requirements", category("Functional")],
    ["Non-functional requirements", category("Non-functional")],
    ["Technical requirements", category("Technical")],
    [
      "Project deliverables",
      base.taskItems
        .map((i) => "[ ] " + ref(i.id) + " · " + i.statement)
        .join("\n"),
    ],
    ["Acceptance criteria", measures("criterion")],
    ["Success metrics", measures("metric")],
    [
      "Dependencies",
      [
        section("Client to provide"),
        ...work.flatMap((r) =>
          r.links.map(
            (id) =>
              ref(r.id) +
              " requires " +
              (rows.find((x) => x.id === id)?.deferred
                ? "a deferred prerequisite (review before sign-off)"
                : (approved.find(
                    (x) => x.id === id && x.item.kind !== "exclusion",
                  )?.item.statement ?? "an input pending confirmation")),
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
    ["Out-of-scope items", section("Exclusions")],
    ["Outstanding questions", base.questionText],
    [
      "Pending decisions",
      pending.length
        ? lang && lang !== "en"
          ? local("Pending decisions", lang) + " · " + pending.length
          : count(pending.length, "additional item") +
            " awaiting review. Only approved work is in scope."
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
  const blocks = sections.map(([heading, raw]) => {
    const body = generated(raw, lang);
    const id = key + heading;
    return {
      id,
      heading: local(heading, lang),
      body: d[id] ?? body,
      hidden:
        !(d[id] ?? body).trim() ||
        d[id + ".hide"] === "yes" ||
        (d[id + ".hide"] !== "no" &&
          d[id] === undefined &&
          [
            "Project scope",
            "Functional requirements",
            "Non-functional requirements",
            "Technical requirements",
          ].includes(heading) &&
          !internal &&
          d[key + "Project deliverables.hide"] !== "yes" &&
          d[key + "Project deliverables"] === undefined),
      generated: body,
    };
  });
  return { title, brand, internal, blocks, key, lang };
}
export type BriefDocument = ReturnType<typeof buildDocument>;
export function markdown(doc: BriefDocument) {
  return (
    "# " +
    literal(doc.title) +
    "\n\n" +
    literal(doc.brand) +
    " · " +
    (doc.internal
      ? "Private internal review"
      : local("Client brief", doc.lang)) +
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
