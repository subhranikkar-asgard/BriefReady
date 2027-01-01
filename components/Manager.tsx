import { referenceAt } from "../lib/intake";
import { Share } from "./Share";
import { Copy } from "./Controls";
import { useMemo, useState, useDeferredValue, type Dispatch } from "react";
import { GripVertical, ArrowUp, ArrowDown, ChevronRight } from "lucide-react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { assess, affectedWork, impact } from "../lib/analysis";
import {
  type Annotation,
  type State,
  type Item,
  levels,
  labels,
} from "../lib/contract";
import { deriveBrief, safe } from "../lib/review";
import { sessionReducer } from "../lib/session";
type Send = Dispatch<Parameters<typeof sessionReducer>[1]>;
function SortQuestion({
  children,
  item,
  value,
  index,
  count,
  move,
  edit,
  open,
}: {
  children: React.ReactNode;
  item: Item;
  value: string;
  index: number;
  count: number;
  move: (a: number, b: number) => void;
  edit: (value: string) => void;
  open: () => void;
}) {
  const { setNodeRef, attributes, listeners, transition, transform } =
    useSortable({ id: item.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transition, transform: CSS.Transform.toString(transform) }}
      className="box"
    >
      <div className="cluster">
        <button
          style={{ touchAction: "none" }}
          {...attributes}
          {...listeners}
          aria-label="Drag question"
        >
          <GripVertical />
        </button>
        <button
          aria-label="Move up"
          disabled={!index}
          onClick={() => move(index, index - 1)}
        >
          <ArrowUp />
        </button>
        <button
          aria-label="Move down"
          disabled={index === count - 1}
          onClick={() => move(index, index + 1)}
        >
          <ArrowDown />
        </button>
        <button onClick={open}>Review & reply</button>
      </div>
      <label>
        Question {index + 1}
        <textarea
          maxLength={500}
          value={value}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      {children}
      {!value.trim() && <small>Empty edits use the original question.</small>}
    </div>
  );
}
function RequirementGroup({
  initiallyOpen,
  children,
}: {
  initiallyOpen: boolean;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(initiallyOpen);
  return (
    <details
      open={expanded}
      onToggle={(e) => setExpanded(e.currentTarget.open)}
    >
      {children}
    </details>
  );
}
export function Manager({
  tab,
  state,
  send,
  open,
}: {
  tab: string;
  state: State;
  send: Send;
  open: (id: string) => void;
}) {
  const { rows, blockers, score, rules } = useMemo(
    () => assess(state),
    [state],
  );
  const [query, search] = useState(""),
    [filter, pick] = useState("All"),
    [selected, choose] = useState(""),
    [group, setGroup] = useState("Category");
  const q = useDeferredValue(query.trim().toLowerCase());
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const risk = tab === "Risks";
  const [allRisks, showAllRisks] = useState(false);
  const results = rows.filter(
    (r) =>
      (!risk ||
        allRisks ||
        r.concern ||
        r.links.length ||
        r.item.kind === "dependency" ||
        r.m.assumption ||
        r.suggested) &&
      (filter === "All" ||
        r.item.status === filter ||
        r.item.kind === filter ||
        r.m.level === filter) &&
      [
        r.item.statement,
        r.item.question,
        r.m.followUp,
        r.m.notes,
        r.item.topic,
        r.id,
        r.category,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );
  const update = (id: string, patch: Annotation) =>
    send({
      type: "annotate",
      patch: {
        details: {
          ...state.details,
          [id]: { ...state.details?.[id], ...patch },
        },
      },
    });
  const label = (id: string) =>
    rows.find((r) => r.id === id)?.item.statement ?? "Removed input";
  const list = deriveBrief(state);
  const [questionFilter, filterQuestions] = useState("All");
  const [marked, mark] = useState<string[]>([]);
  if (tab === "Readiness")
    return (
      <div className="studio-body">
        <div className="score-banner">
          <div
            className="score-meter"
            style={{
              background:
                "conic-gradient(var(--accent) " + score + "%, #ac6e7626 0)",
            }}
          >
            <b>{score}</b>
          </div>
          <div>
            <h3>Project readiness</h3>
            <p>
              Readiness checks scope, acceptance, dependencies and risks beyond
              reviewed decisions. Each passed check adds 12.5 points, rounded
              once. Without active work the score stays at zero.
            </p>
            <small>
              {state.mode ?? "Review"} · {rows.length} items · {blockers.length}{" "}
              blockers
            </small>
          </div>
        </div>
        <div className="rules">
          {rules.map(([name, ok, action]) => (
            <div className="box" key={name}>
              <b>
                {ok ? "✓ " : "○ "}
                {name}
              </b>
              <small>{ok ? "Check passed" : action}</small>
            </div>
          ))}
        </div>
        <h3>Blocking items</h3>
        {blockers.map((r) => (
          <button className="link-action" key={r.id} onClick={() => open(r.id)}>
            {r.m.followUp?.trim() || r.item.question || r.item.statement}
          </button>
        ))}
        <h3>Discovery prompts</h3>
        {[
          ["audience|users|customers", "Who is the primary audience?"],
          ["goal|objective|outcome", "What business result defines success?"],
          [
            "hosting|integration|platform|api",
            "Which platforms or integrations are required?",
          ],
        ]
          .filter(
            ([pattern]) =>
              !new RegExp(pattern, "i").test(
                Object.values(state.sources).join(" "),
              ),
          )
          .map(([, question]) => (
            <div className="box" key={question}>
              Suggested · {question}{" "}
              {!state.items.some((i) => i.question === question) && (
                <button
                  onClick={() =>
                    send({
                      type: "save",
                      item: {
                        id: crypto.randomUUID(),
                        revision: 0,
                        kind: "missing",
                        topic: "Discovery",
                        priority: "other",
                        question,
                        statement: question,
                        quotes: [],
                        evidence: [],
                        flags: ["Needs client input."],
                        status: "pending",
                      },
                    })
                  }
                >
                  Add to questions
                </button>
              )}
            </div>
          ))}
      </div>
    );
  if (tab === "Questions") {
    const all = list.questionItems.map((i) => i.id);
    const visible = list.questionItems.filter(
      (i) =>
        questionFilter === "All" ||
        blockers.some((r) => r.id === i.id) === (questionFilter === "Blocking"),
    );
    const ids = visible.map((i) => i.id);
    const outgoing = visible
      .filter((i) => marked.includes(i.id))
      .map((i) => "• " + list.questions[all.indexOf(i.id)])
      .join("\n");
    const move = (a: number, b: number) => {
      if (a < 0 || b < 0 || a >= ids.length || b >= ids.length || a === b)
        return;
      const reordered = arrayMove(ids, a, b);
      send({
        type: "annotate",
        patch: {
          order: all.map((id) =>
            ids.includes(id) ? reordered[ids.indexOf(id)] : id,
          ),
        },
      });
    };
    return (
      <div className="studio-body">
        <h3>Follow-up questions</h3>
        <p>
          Drag or use the arrows to set outgoing order. For partial answers,
          record a private note and refine the open question before applying a
          decision.
        </p>
        <div className="cluster">
          <select
            aria-label="Filter questions"
            value={questionFilter}
            onChange={(e) => filterQuestions(e.target.value)}
          >
            <option>All</option>
            <option>Blocking</option>
            <option>Non-blocking</option>
          </select>
          <button
            disabled={!ids.length}
            onClick={() =>
              mark(ids.every((id) => marked.includes(id)) ? [] : ids)
            }
          >
            {ids.length && ids.every((id) => marked.includes(id))
              ? "Clear selection"
              : "Select visible"}
          </button>
          <Copy value={outgoing} name="selected questions" />
          <Share kind="questions" text={outgoing} />
        </div>
        <small>Only selected questions in this view will be shared.</small>
        {!ids.length && <p>No questions match this view.</p>}
        <DndContext
          sensors={sensors}
          onDragEnd={({ active, over }) => {
            if (over && over.id !== active.id)
              move(
                ids.indexOf(String(active.id)),
                ids.indexOf(String(over.id)),
              );
          }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            {visible.map((item, index) => (
              <SortQuestion
                key={item.id}
                {...{ item, index, move }}
                count={ids.length}
                value={
                  state.details?.[item.id]?.followUp ??
                  list.questions[all.indexOf(item.id)]
                }
                edit={(followUp) => update(item.id, { followUp })}
                open={() => open(item.id)}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={marked.includes(item.id)}
                    onChange={(e) =>
                      mark(
                        e.target.checked
                          ? [...marked, item.id]
                          : marked.filter((id) => id !== item.id),
                      )
                    }
                  />{" "}
                  Select question {index + 1}
                </label>
                <small>
                  {blockers.some((r) => r.id === item.id)
                    ? "Blocking"
                    : "Non-blocking"}{" "}
                  · {rows.find((r) => r.id === item.id)?.why}
                </small>
                <details>
                  <summary>Requirement and source</summary>
                  <p>
                    {item.topic} · {item.statement}
                  </p>
                  {item.evidence.length ? (
                    item.evidence.map((span, i) => (
                      <blockquote key={i}>
                        {referenceAt(state.references, span)} {span.quote}
                      </blockquote>
                    ))
                  ) : (
                    <p>Missing detail. No source quote supplied.</p>
                  )}
                </details>
              </SortQuestion>
            ))}
          </SortableContext>
        </DndContext>
      </div>
    );
  }
  if (tab === "Dependencies") {
    const focus = rows.find((r) => r.id === selected) ?? rows[0];
    const affected = focus ? affectedWork(state, focus.id) : [];
    const choice = (row: (typeof rows)[number]) => {
      const matches = rows.filter(
        (r) => r.item.statement === row.item.statement,
      );
      return matches.length === 1
        ? row.item.statement
        : row.item.statement +
            " · " +
            labels[row.item.kind] +
            " · " +
            (matches.indexOf(row) + 1);
    };
    return (
      <div className="studio-body">
        <h3>Dependency map</h3>
        <p>
          Choose a deliverable, then select the inputs it needs. Follow an arrow
          to inspect a prerequisite.
        </p>
        {focus && (
          <>
            <select
              aria-label="Dependency focus"
              value={focus.id}
              onChange={(e) => choose(e.target.value)}
            >
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  {choice(r)}
                </option>
              ))}
            </select>
            <div className="graph">
              <strong>{focus.item.statement}</strong>
              <ChevronRight />
              <div>
                {focus.links.length
                  ? focus.links.map((id) => (
                      <button key={id} onClick={() => choose(id)}>
                        {label(id)}
                      </button>
                    ))
                  : "No linked inputs"}
              </div>
            </div>
            <section className="box" aria-live="polite">
              <strong>Work affected by a change · {affected.length}</strong>
              {affected.length ? (
                <ul>
                  {affected.map((item) => (
                    <li key={item.id}>
                      <button
                        className="link-action"
                        onClick={() => choose(item.id)}
                      >
                        {item.statement}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No downstream work linked.</p>
              )}
            </section>
            {focus.cycle && (
              <p role="alert">
                Dependency cycle detected. Remove a link to continue.
              </p>
            )}
            {focus.suggested && focus.m.assumption !== "Rejected" && (
              <div className="box">
                Suggested prerequisite · {focus.suggested.statement}
                <p>
                  Client input may be needed before this work can be accepted.
                </p>
                <div className="cluster">
                  <button
                    onClick={() =>
                      update(focus.id, {
                        links: [...focus.links, focus.suggested!.id],
                        assumption: "Confirmed",
                      })
                    }
                  >
                    Link input
                  </button>
                  <button
                    onClick={() => update(focus.id, { assumption: "Rejected" })}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
            {rows
              .filter((r) => r !== focus)
              .map((r) => (
                <label key={r.id}>
                  <input
                    type="checkbox"
                    checked={focus.links.includes(r.id)}
                    onChange={(e) =>
                      update(focus.id, {
                        links: e.target.checked
                          ? [...focus.links, r.id]
                          : focus.links.filter((id) => id !== r.id),
                      })
                    }
                  />{" "}
                  {choice(r)}
                </label>
              ))}
            {focus.links
              .filter((id) => !rows.some((r) => r.id === id))
              .map((id) => (
                <button
                  key={id}
                  onClick={() =>
                    update(focus.id, {
                      links: focus.links.filter((x) => x !== id),
                    })
                  }
                >
                  Unlink removed input
                </button>
              ))}
          </>
        )}
        <h3>Linked work</h3>
        <p>Each row points from the dependent item to the inputs it needs.</p>
        {rows
          .filter((r) => r.links.length)
          .map((r) => (
            <button
              className="link-action"
              key={r.id}
              onClick={() => choose(r.id)}
            >
              {r.item.statement} → {r.links.map(label).join(", ")}{" "}
              {r.cycle ? " · Cycle" : ""}
            </button>
          ))}
      </div>
    );
  }

  function bulk(type: "approve" | "reject") {
    const items = results.filter(
      (r) =>
        r.item.status === "pending" &&
        (type === "reject" || safe(r.item, state)),
    );
    if (
      items.length &&
      confirm(
        type +
          " " +
          items.length +
          " visible eligible items? Check the source evidence first.",
      )
    )
      send({
        type: "batch",
        actions: items.map(({ item }) => ({
          type,
          id: item.id,
          revision: item.revision,
        })),
      });
  }
  const grouping = (r: (typeof rows)[number]) =>
    group === "Category"
      ? r.category
      : group === "Status"
        ? r.item.status
        : labels[r.item.kind];
  return (
    <div className="studio-body">
      <h3>{risk ? "Risks & assumptions" : "Requirements manager"}</h3>
      <div className="cluster">
        <input
          type="search"
          placeholder="Search requirements"
          aria-label="Search requirements"
          onChange={(e) => search(e.target.value)}
          value={query}
        />
        <select
          aria-label="Filter requirements"
          value={filter}
          onChange={(e) => pick(e.target.value)}
        >
          {[
            "All",
            "approved",
            "pending",
            ...Object.keys(labels),
            ...levels,
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Group by"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option>Category</option>
          <option>Status</option>
          <option>Type</option>
        </select>
        <button
          onClick={() => {
            search("");
            pick("All");
          }}
        >
          Clear filters
        </button>
      </div>
      {risk && (
        <label>
          <input
            type="checkbox"
            checked={allRisks}
            onChange={(e) => showAllRisks(e.target.checked)}
          />{" "}
          Show all requirements
        </label>
      )}
      {!risk && (
        <div className="cluster">
          <button
            disabled={
              !results.some(
                (r) => r.item.status === "pending" && safe(r.item, state),
              )
            }
            onClick={() => bulk("approve")}
          >
            Approve visible
          </button>
          <button
            disabled={!results.some((r) => r.item.status === "pending")}
            onClick={() => bulk("reject")}
          >
            Reject visible
          </button>
        </div>
      )}
      {!results.length && (
        <p>
          {risk && !allRisks
            ? "No matching risks or dependencies. Show all requirements to review other assumptions."
            : "No matching requirements. Clear filters or add an item in Review."}
        </p>
      )}
      {[...new Set(results.map(grouping))].map((g) => (
        <RequirementGroup
          key={JSON.stringify([group, g, filter, !!q, allRisks])}
          initiallyOpen={
            risk ||
            !!q ||
            filter !== "All" ||
            results.some(
              (r) =>
                grouping(r) === g &&
                (r.item.status === "pending" || blockers.includes(r)),
            )
          }
        >
          <summary>
            {g} · {results.filter((r) => grouping(r) === g).length}
          </summary>
          {results
            .filter((r) => grouping(r) === g)
            .map((r) => {
              const { id, item, m } = r;
              const change = (v: Annotation) => update(id, v);
              return (
                <div className="box" key={id}>
                  <small>
                    {labels[item.kind]} · {item.status} ·{" "}
                    {item.evidence.length
                      ? "Source linked"
                      : "Inferred suggestion"}
                  </small>
                  <b>{m.followUp?.trim() || item.question || item.statement}</b>
                  <details>
                    <summary>Evidence & rationale</summary>
                    {item.evidence.map((s, i) => (
                      <blockquote key={i}>{s.quote}</blockquote>
                    ))}
                    <p>{r.confidence}</p>
                  </details>
                  {r.question && <p>{r.why}</p>}
                  {r.duplicate && (
                    <p>Possible duplicate · {r.duplicate.statement}</p>
                  )}
                  {r.concern && (
                    <>
                      <p className="attention">{r.concern}</p>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!m.riskReviewed}
                          onChange={(e) =>
                            change({ riskReviewed: e.target.checked })
                          }
                        />{" "}
                        Mitigation reviewed
                      </label>
                    </>
                  )}
                  {risk ? (
                    <>
                      <p>Assumption · {r.assumption}</p>
                      <select
                        aria-label="Assumption status"
                        value={m.assumption ?? "Proposed"}
                        onChange={(e) =>
                          change({
                            assumption: e.target
                              .value as Annotation["assumption"],
                          })
                        }
                      >
                        <option>Proposed</option>
                        <option>Confirmed</option>
                        <option>Rejected</option>
                      </select>
                    </>
                  ) : (
                    <>
                      <div className="cluster">
                        <select
                          aria-label="MoSCoW priority"
                          value={m.level ?? ""}
                          onChange={(e) =>
                            change({
                              level: e.target.value as Annotation["level"],
                            })
                          }
                        >
                          <option value="" disabled>
                            Set priority
                          </option>
                          {levels.map((level) => (
                            <option key={level}>{level}</option>
                          ))}
                        </select>
                        {item.status === "pending" && (
                          <label>
                            <input
                              type="checkbox"
                              checked={r.blocking}
                              onChange={(e) =>
                                change({ blocking: e.target.checked })
                              }
                            />{" "}
                            Blocking
                          </label>
                        )}
                      </div>
                      {item.kind === "work" && (
                        <details>
                          <summary>Acceptance & success measures</summary>
                          <label>
                            Proposed acceptance test
                            <textarea
                              maxLength={1500}
                              value={r.criterion}
                              onChange={(e) =>
                                change({
                                  criterion: e.target.value,
                                  agreed: false,
                                })
                              }
                            />
                          </label>
                          <label>
                            <input
                              type="checkbox"
                              disabled={!r.criterion.trim()}
                              checked={!!m.agreed}
                              onChange={(e) =>
                                change({ agreed: e.target.checked })
                              }
                            />{" "}
                            Client agreed to this test
                          </label>
                          <label>
                            Success measure or open question
                            <textarea
                              maxLength={1000}
                              value={r.metric}
                              onChange={(e) =>
                                change({ metric: e.target.value })
                              }
                            />
                          </label>
                        </details>
                      )}
                      <details>
                        <summary>Impact & traceability</summary>
                        <p>{impact(state, item)}</p>
                        <small>
                          {r.id} ·{" "}
                          {r.created &&
                            "Created " + new Date(r.created).toLocaleString()}
                          {r.updated &&
                            " · Last decision " +
                              new Date(r.updated).toLocaleString()}
                        </small>
                      </details>
                    </>
                  )}
                  <label>
                    Private note
                    <textarea
                      placeholder="Internal only"
                      maxLength={4000}
                      value={m.notes ?? ""}
                      onChange={(e) => change({ notes: e.target.value })}
                    />
                  </label>
                  {m.partial && <p>Partial client reply · {m.partial}</p>}
                  <button onClick={() => open(id)}>
                    Open in review <ChevronRight />
                  </button>
                </div>
              );
            })}
        </RequirementGroup>
      ))}
    </div>
  );
}
