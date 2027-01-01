import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  LayoutGrid,
  ListChecks,
  List,
  Sparkles,
  Clock3,
  LockKeyhole,
  Paperclip,
} from "lucide-react";
import { Copy, Modal } from "./Controls";
import { attach } from "./Agreement";
import { records, saveRecord, identity } from "../lib/agreementStore";
import { maxBytes, type Agreement, attachmentSchema } from "../lib/agreement";
import { levels, type State, type Extras } from "../lib/contract";
import { plannerResponse, type Job, type Execution } from "../lib/executionSchema";
import {
  plan,
  logTask,
  revise,
  locked,
  submission,
  submit,
  verifyReturn,
  type Row,
} from "../lib/execution";
type Props = {
  state: State;
  title: string;
  live: boolean;
  storage: string;
  update: (patch: Extras) => void;
  back: (id?: string) => void;
};
function download(a: Agreement) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(a)], { type: "application/json" }),
  );
  link.download =
    "Task-" + a.header.id.slice(0, 8) + "-v" + a.entries.length + ".briefready";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function Meter({ n, total }: { n: number; total: number }) {
  const percent = total ? Math.round((100 * n) / total) : 0;
  return (
    <div
      className="tk-meter"
      role="progressbar"
      aria-label="Work completed"
      aria-valuenow={percent}
    >
      <svg viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="34" />
        <circle
          cx="40"
          cy="40"
          r="34"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - percent}
        />
      </svg>
      <b>{percent}%</b>
    </div>
  );
}
export function TaskChecklist({
  state,
  title,
  live,
  update,
  back,
  storage,
}: Props) {
  const p = useMemo(() => plan(state), [state]);
  const { data, rows, done, changes, inputs, actionable } = p;
  const [open, show] = useState(false),
    [hours, setHours] = useState(""),
    [rate, setRate] = useState(""),
    [currency, setCurrency] = useState("INR"),
    [board, view] = useState(false),
    [selected, select] = useState(""),
    [step, write] = useState(""),
    [note, explain] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [suggestions, suggest] = useState<string[]>([]),
    [pick, recommend] = useState<{ id: string; text: string }>(),
    [filter, filterBy] = useState("All");
  const row = rows.find((x) => x.id === selected),
    job = row?.job ?? {};
  const total = rows.length,
    blocked = rows.filter((x) => x.blocked && !x.done).length;
  const copy = rows.map((x) => (x.done ? "☑ " : "☐ ") + x.statement).join("\n");
  const next = actionable.find((x) => x.id === pick?.id) ?? actionable[0];
  const frozen = !!changes.length;
  const estimate =
    Number(hours) > 0 &&
    Number(rate) > 0 &&
    Number.isFinite(Number(hours) * Number(rate))
      ? "Estimate · " +
        hours +
        " hours × " +
        currency +
        " " +
        rate +
        " per hour = " +
        new Intl.NumberFormat("en", { style: "currency", currency }).format(
          Number(hours) * Number(rate),
        )
      : "";
  const milestones = rows.filter((x) => Number(x.job.fee) > 0);
  const save = (change: Partial<Execution>) => {
    update({ execution: { ...data, ...change } });
    recommend(undefined);
    fail("");
  };
  function patch(x: Row, change: Partial<Job>, event?: string) {
    if (frozen) return;
    const value = logTask(x.job, change, event);
    save({ jobs: { ...data.jobs, [x.id]: value } });
  }
  function edit(change: Partial<Job>, event?: string) {
    if (row) patch(row, change, event);
  }
  function go(id = "") {
    select(id);
    show(true);
    suggest([]);
    fail("");
    write("");
    requestAnimationFrame(() =>
      document.querySelector("dialog:has(.tk)")?.scrollTo(0, 0),
    );
  }
  function progress(x: Row, stage: NonNullable<Job["stage"]>) {
    if (locked(x.job) || x.blocked || frozen) return;
    if (stage === "Completed" && x.job.steps?.some((s) => !s.done)) {
      go(x.id);
      fail("Check the remaining subtasks first.");
      return;
    }
    patch(x, { stage }, stage);
  }
  function check(x: Row) {
    return (
      <button
        role="checkbox"
        aria-checked={x.done}
        aria-label={"Complete " + x.statement}
        disabled={locked(x.job) || frozen || x.blocked}
        className="tk-check"
        onClick={() => progress(x, x.done ? "In progress" : "Completed")}
      >
        {x.done ? "☑" : "☐"}
      </button>
    );
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "Couldn’t complete this action. Check the file, connection and browser storage.",
      );
    } finally {
      wait(false);
    }
  }
  function ai(purpose: "steps" | "next") {
    const options = actionable.slice(0, 12);
    const text =
      purpose === "steps" && row
        ? JSON.stringify({ work: row.statement, test: row.criterion })
        : JSON.stringify(
            options.map((x, i) => ({
              number: i + 1,
              work: x.statement.slice(0, 300),
              due: x.due,
              priority: x.level,
              status: x.stage,
              unblocks: rows.filter((r) => r.r.links.includes(x.id)).length,
            })),
          );
    void run(async () => {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose, text, language: state.language }),
        signal: AbortSignal.timeout(19000),
      });
      if (!res.ok)
        throw Error(
          res.status === 429
            ? "Gemini is busy. Retry in a minute."
            : "Gemini unavailable. Use the local plan or add steps manually.",
        );
      const result = plannerResponse.parse(await res.json()).suggestions;
      if (purpose === "steps") suggest([...new Set(result)]);
      else {
        const match = result[0].match(/^(\d+)[.)]\s*(.+)/s);
        const choice = match && options[Number(match[1]) - 1];
        if (!choice)
          throw Error(
            "No matching recommendation. The local plan is still available.",
          );
        recommend({ id: choice.id, text: match[2] });
      }
    });
  }
  function add(text: string) {
    if (!row || !text.trim()) return;
    edit(
      {
        steps: [...(job.steps ?? []), { text: text.trim(), done: false }],
        stage: "In progress",
      },
      "Added step · " + text.trim(),
    );
    suggest(suggestions.filter((s) => s !== text));
    write("");
  }
  function updateLinks(id: string, on: boolean) {
    if (!row) return;
    const links = on
      ? [...row.r.links, id]
      : row.r.links.filter((x) => x !== id);
    update({
      execution: data,
      details: {
        ...state.details,
        [row.id]: { ...row.r.m, links, riskReviewed: false },
      },
    });
    recommend(undefined);
  }
  async function file(f: File) {
    const image = attachmentSchema.parse(await attach(f));
    if (
      Object.values(data.jobs)
        .flatMap((j) => j.files ?? [])
        .reduce((sum, x) => sum + x.data.length, 0) +
        image.data.length >
      4000000
    )
      throw Error("Project proof limit reached (3 MB). Use a delivery link.");
    edit({ files: [...(job.files ?? []), image] }, "Attached " + image.name);
  }
  async function send() {
    if (!row) return;
    const existing = job.packet
      ? (await records()).find((x) => x.header.id === job.packet)
      : undefined;
    const a = await submit(row, title, await identity(), existing);
    await saveRecord(a);
    edit(
      {
        stage: "Submitted",
        packet: a.header.id,
        signature: a.entries.at(-1)!.signature,
      },
      "Signed by " +
        a.header.Freelancer +
        " · submitted to " +
        a.header.Client +
        " · " +
        a.header.id,
    );
    download(a);
  }
  async function receive(f: File) {
    if (f.size > maxBytes) throw Error("Choose a signed file under 12 MB.");
    const { a, last, decision } = await verifyReturn(job, await f.text());
    await saveRecord(a);
    edit(
      {
        stage:
          decision.action === "Approve" ? "Client approved" : "In progress",
      },
      a.header.Client +
        " · " +
        last.at +
        " · " +
        (decision.action === "Approve"
          ? "Approved"
          : "Revision requested · " + decision.note),
    );
  }
  const privateView = row && !locked(job) && !frozen;
  const todo = row && privateView && !row.done;
  const shown = rows.filter(
    (x) =>
      filter === "All" ||
      (filter === "Blocked"
        ? x.blocked && !x.done
        : filter === "Overdue"
          ? x.overdue
          : filter === "Open"
            ? !x.done
            : x.done),
  );
  const card = (x: Row) => (
    <div
      key={x.id}
      draggable={board && !locked(x.job) && !x.blocked}
      onDragStart={(e) =>
        e.dataTransfer.setData("application/x-briefready-task", x.id)
      }
      className={"tk-card" + (x.done ? " tk-done" : "")}
    >
      {check(x)}
      <button className="tk-open" onClick={() => go(x.id)}>
        <strong>{x.statement}</strong>
        <small>
          {x.blocked ? "Blocked · " : ""}
          {x.level || "Unranked"} · {x.stage}
          {x.due && (
            <span className={x.overdue ? "tk-late" : ""}>
              {" "}
              · {x.overdue ? "Overdue " : "Due "}
              {x.due}
            </span>
          )}
          {!!x.job.steps?.length &&
            " · " +
              x.job.steps.filter((s) => s.done).length +
              "/" +
              x.job.steps.length +
              " steps"}
        </small>
        {x.blocked && <small>{x.waiting[0]}</small>}
      </button>
      <ArrowUpRight size={16} />
    </div>
  );
  return (
    <section className="card task-card">
      <div className="eyebrow">
        <ListChecks />
        For you
      </div>
      <h2>Freelancer checklist</h2>
      {!!total && (
        <div className="tk-summary">
          <Meter n={done} total={total} />
          <div>
            <strong>
              {done} of {total} complete
            </strong>
            <small>
              {blocked} blocked · {rows.filter((x) => x.overdue).length} overdue
            </small>
          </div>
        </div>
      )}
      {frozen && (
        <p role="status">
          Scope changed. Review the changes before continuing.
        </p>
      )}
      <div className="output task-lines">
        {total
          ? rows.map((x) => (
              <div className="tk-line" key={x.id}>
                {check(x)}{" "}
                <button className="tk-name" onClick={() => go(x.id)}>
                  {x.statement}
                </button>
              </div>
            ))
          : "Approve requested work to create tasks. Client commitments and exclusions stay in the brief."}
      </div>
      <div className="buttons">
        <Copy value={copy} name="tasks" />
        {(!!total || frozen || state.execution) && (
          <button className="primary" onClick={() => go()}>
            Open task workspace <ArrowUpRight />
          </button>
        )}
      </div>
      {open && (
        <Modal
          title="Task workspace"
          close={() => {
            if (!busy) {
              show(false);
              select("");
            }
          }}
        >
          <div className="tk">
            {storage && (
              <p role="alert">
                {storage} Close the workspace to resolve this before sharing.
              </p>
            )}
            <fieldset disabled={busy}>
              {frozen ? (
                <div className="tk-panel">
                  <h3>Review scope changes</h3>
                  <p>
                    Work is paused. Check effort, cost and delivery dates with
                    the client before adopting the new scope. Changed tasks
                    restart. Previous signed files stay in Agreements.
                  </p>
                  {changes.map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
                  {p.impacted.map((x) => (
                    <p key={x.id}>Recheck dependent work · {x.statement}</p>
                  ))}
                  <div className="tk-pair">
                    <label>
                      Extra hours (estimate)
                      <input
                        type="number"
                        min="0"
                        value={hours}
                        onChange={(e) => setHours(e.target.value)}
                      />
                    </label>
                    <label>
                      Hourly rate
                      <input
                        type="number"
                        min="0"
                        value={rate}
                        onChange={(e) => setRate(e.target.value)}
                      />
                    </label>
                    <label>
                      Estimate currency
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                      >
                        {["INR", "USD", "EUR", "GBP", "CAD", "AUD", "AED"].map(
                          (c) => (
                            <option key={c}>{c}</option>
                          ),
                        )}
                      </select>
                    </label>
                  </div>
                  <p>
                    {estimate ||
                      "Optional estimate. Enter hours and rate to calculate additional labour costs."}
                  </p>
                  <label>
                    Client approval reference and agreed impact (required)
                    <textarea
                      value={note}
                      maxLength={2000}
                      onChange={(e) => explain(e.target.value)}
                      placeholder="Record who approved, when and any agreed changes to fee or dates."
                    />
                  </label>
                  <div className="tk-actions">
                    <button
                      className="primary"
                      disabled={!note.trim()}
                      onClick={() => {
                        if (
                          confirm(
                            "Adopt this revised scope? Changed tasks will restart.",
                          )
                        ) {
                          save(
                            revise(
                              p,
                              [estimate, note.trim()]
                                .filter(Boolean)
                                .join("\n"),
                            ),
                          );
                          setHours("");
                          setRate("");
                          explain("");
                          go();
                        }
                      }}
                    >
                      Confirm revised scope
                    </button>
                    <button
                      onClick={() => {
                        show(false);
                        back();
                      }}
                    >
                      Return to Review
                    </button>
                  </div>
                </div>
              ) : !row ? (
                <>
                  <div className="tk-summary">
                    <Meter n={done} total={total} />
                    <div>
                      <h3>{title}</h3>
                      <small>
                        {done} complete ·{" "}
                        {
                          rows.filter(
                            (x) => x.stage === "In progress" && !x.blocked,
                          ).length
                        }{" "}
                        in progress · {blocked} blocked ·{" "}
                        {rows.filter((x) => x.overdue).length} overdue
                      </small>
                    </div>
                  </div>
                  {!!milestones.length && (
                    <details className="tk-panel">
                      <summary>
                        Payment milestones ·{" "}
                        {
                          milestones.filter(
                            (x) => x.stage === "Payment confirmed",
                          ).length
                        }
                        /{milestones.length} paid
                      </summary>
                      {milestones.map((x) => (
                        <div className="tk-actions" key={x.id}>
                          <button className="tk-name" onClick={() => go(x.id)}>
                            {x.job.milestone || x.statement} ↗
                          </button>
                          <small>
                            {x.job.currency ?? "INR"} {x.job.fee} ·{" "}
                            {x.stage === "Payment confirmed"
                              ? "Paid"
                              : x.stage === "Client approved"
                                ? "Due"
                                : x.stage === "Submitted"
                                  ? "Awaiting approval"
                                  : "Planned"}
                          </small>
                        </div>
                      ))}
                    </details>
                  )}
                  {!state.execution && (
                    <div className="tk-actions">
                      <button onClick={() => save({})}>
                        Lock scope for tracking
                      </button>
                      <small>
                        Or start a task to save this scope automatically.
                      </small>
                    </div>
                  )}
                  <section className="tk-next">
                    <div className="eyebrow">
                      <Sparkles /> {pick ? "Gemini suggestion" : "Up next"}
                    </div>
                    {next ? (
                      <>
                        <button className="tk-name" onClick={() => go(next.id)}>
                          {next.statement} ↗
                        </button>
                        <small>
                          {pick?.text ??
                            (next.overdue
                              ? "Overdue. Review the deadline first."
                              : "Ready to start. Ranked by deadline, priority and progress.")}
                        </small>
                        {live && (
                          <>
                            <button onClick={() => ai("next")}>
                              Ask Gemini what’s next
                            </button>
                            <small>
                              Sends up to 12 available task names, dates,
                              priorities, status and dependency counts.
                            </small>
                          </>
                        )}
                      </>
                    ) : (
                      <strong>
                        {blocked
                          ? "Resolve blocked inputs below."
                          : "No remaining work. Review submissions and payments."}
                      </strong>
                    )}
                  </section>
                  {!!inputs.length && (
                    <details className="tk-panel" open={blocked > 0}>
                      <summary>
                        Client inputs ·{" "}
                        {
                          inputs.filter((i) => data.received.includes(i.id))
                            .length
                        }
                        /{inputs.length} received
                      </summary>
                      {inputs.map((i) => (
                        <label key={i.id}>
                          <input
                            type="checkbox"
                            checked={data.received.includes(i.id)}
                            onChange={(e) =>
                              save({
                                received: e.target.checked
                                  ? [...data.received, i.id]
                                  : data.received.filter((id) => id !== i.id),
                              })
                            }
                          />{" "}
                          {i.item.statement}
                        </label>
                      ))}
                    </details>
                  )}
                  <div className="tk-actions">
                    <button aria-pressed={!board} onClick={() => view(false)}>
                      <List />
                      List
                    </button>
                    <button aria-pressed={board} onClick={() => view(true)}>
                      <LayoutGrid />
                      Board
                    </button>
                    <select
                      aria-label="Filter tasks"
                      value={filter}
                      onChange={(e) => filterBy(e.target.value)}
                    >
                      {["All", "Open", "Blocked", "Overdue", "Completed"].map(
                        (t) => (
                          <option key={t}>{t}</option>
                        ),
                      )}
                    </select>
                  </div>
                  {!shown.length ? (
                    <p>No tasks match this view.</p>
                  ) : board ? (
                    <div className="tk-board">
                      {["To do", "In progress", "Blocked", "Done"].map(
                        (lane, n) => {
                          const items = shown.filter(
                            (x) =>
                              (x.done
                                ? 3
                                : x.blocked
                                  ? 2
                                  : x.stage === "In progress"
                                    ? 1
                                    : 0) === n,
                          );
                          return (
                            <section
                              key={lane}
                              onDragOver={(e) => {
                                if (
                                  n !== 2 &&
                                  e.dataTransfer.types.includes(
                                    "application/x-briefready-task",
                                  )
                                )
                                  e.preventDefault();
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const moved = rows.find(
                                  (r) =>
                                    r.id ===
                                    e.dataTransfer.getData(
                                      "application/x-briefready-task",
                                    ),
                                );
                                if (moved && n !== 2)
                                  progress(
                                    moved,
                                    n === 0
                                      ? "Pending"
                                      : n === 1
                                        ? "In progress"
                                        : "Completed",
                                  );
                              }}
                            >
                              <strong>
                                {lane} · {items.length}
                              </strong>
                              {items.map(card)}
                            </section>
                          );
                        },
                      )}
                    </div>
                  ) : (
                    shown.map(card)
                  )}
                  {data.revisions.length > 0 && (
                    <details className="tk-panel">
                      <summary>Scope history</summary>
                      {data.revisions.map((e, i) => (
                        <p key={i}>
                          {new Date(e.at).toLocaleString()} · {e.text}
                        </p>
                      ))}
                    </details>
                  )}
                </>
              ) : (
                <>
                  <button onClick={() => go()}>
                    <ArrowLeft />
                    All tasks
                  </button>
                  <section className="tk-next">
                    <div className="eyebrow">
                      {row.stage} · {row.level || "Unranked"}
                    </div>
                    <h3>{row.statement}</h3>
                    <small>
                      {row.r.m.agreed ? "Agreed" : "Proposed"} acceptance test ·{" "}
                      {row.criterion}
                    </small>
                    {row.waiting.map((w, i) => (
                      <p key={i}>
                        <LockKeyhole size={15} /> {w}
                      </p>
                    ))}
                    <div className="tk-actions">
                      {todo && row.stage === "Pending" && (
                        <button
                          disabled={row.blocked}
                          onClick={() => progress(row, "In progress")}
                        >
                          Start task
                        </button>
                      )}
                      {privateView && (
                        <button
                          className="primary"
                          disabled={row.blocked}
                          onClick={() =>
                            progress(
                              row,
                              row.done ? "In progress" : "Completed",
                            )
                          }
                        >
                          {row.done ? "Reopen task" : "Mark complete"}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          show(false);
                          back(row.id);
                        }}
                      >
                        View source
                      </button>
                    </div>
                  </section>
                  <div className="tk-pair">
                    <label>
                      <Clock3 size={14} /> Deadline
                      <input
                        type="date"
                        disabled={!privateView}
                        value={row.due}
                        onChange={(e) => edit({ due: e.target.value })}
                      />
                      {row.overdue && (
                        <small className="tk-late">Overdue</small>
                      )}
                    </label>
                    <label>
                      Priority
                      <select
                        value={row.level || ""}
                        disabled={!privateView}
                        onChange={(e) => {
                          update({
                            execution: data,
                            details: {
                              ...state.details,
                              [row.id]: {
                                ...row.r.m,
                                level: e.target
                                  .value as (typeof levels)[number],
                              },
                            },
                          });
                          recommend(undefined);
                        }}
                      >
                        <option disabled value="">
                          Set priority
                        </option>
                        {levels.slice(0, 3).map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <details className="tk-panel" open={row.blocked}>
                    <summary>Dependencies · {row.r.links.length}</summary>
                    <small>
                      Choose work to finish or client inputs to receive first.
                      Mark inputs received under All tasks.
                    </small>
                    {[...rows.map((t) => t.r), ...inputs]
                      .filter((r) => r.id !== row.id)
                      .map((r) => (
                        <label key={r.id}>
                          <input
                            disabled={!todo}
                            type="checkbox"
                            checked={row.r.links.includes(r.id)}
                            onChange={(e) =>
                              updateLinks(r.id, e.target.checked)
                            }
                          />{" "}
                          {r.item.statement}
                        </label>
                      ))}
                    <button
                      onClick={() => {
                        show(false);
                        back(row.id);
                      }}
                    >
                      Manage in Review
                    </button>
                  </details>
                  <section className="tk-panel">
                    <h3>
                      Subtasks ·{" "}
                      {(job.steps ?? []).filter((x) => x.done).length}/
                      {job.steps?.length ?? 0}
                    </h3>
                    {job.steps?.map((s, i) => (
                      <div key={i} className="tk-actions">
                        <label>
                          <input
                            disabled={!todo || row.blocked}
                            type="checkbox"
                            checked={s.done}
                            onChange={(e) =>
                              edit({
                                stage: "In progress",
                                steps: job.steps!.map((a, j) =>
                                  j === i
                                    ? { ...s, done: e.target.checked }
                                    : a,
                                ),
                              })
                            }
                          />{" "}
                          {s.text}
                        </label>
                        {todo && (
                          <button
                            aria-label={"Remove " + s.text}
                            onClick={() => {
                              if (confirm("Remove this step?"))
                                edit({
                                  steps: job.steps!.filter((_, j) => i !== j),
                                });
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    {todo && (
                      <>
                        <form
                          className="tk-actions"
                          onSubmit={(e) => {
                            e.preventDefault();
                            add(step);
                          }}
                        >
                          <input
                            aria-label="New subtask"
                            placeholder="Add a step…"
                            maxLength={400}
                            value={step}
                            onChange={(e) => write(e.target.value)}
                          />
                          <button disabled={!step.trim()}>Add step</button>
                        </form>
                        {live ? (
                          <>
                            <button onClick={() => ai("steps")}>
                              <Sparkles />
                              Suggest subtasks
                            </button>
                            <small>
                              Sends this deliverable and acceptance test to
                              Gemini. Suggestions stay private.
                            </small>
                          </>
                        ) : (
                          <small>
                            Manual planning · configure Gemini on the server for
                            AI suggestions.
                          </small>
                        )}
                        {suggestions.map((s, i) => (
                          <div className="tk-actions" key={i}>
                            {s}
                            <button onClick={() => add(s)}>Add</button>
                            <button
                              onClick={() => {
                                write(s);
                                suggest(suggestions.filter((x) => x !== s));
                              }}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() =>
                                suggest(suggestions.filter((x) => x !== s))
                              }
                            >
                              Dismiss
                            </button>
                          </div>
                        ))}
                      </>
                    )}
                  </section>
                  <section className="tk-panel">
                    <h3>Delivery & milestone</h3>
                    <small>
                      Only this deliverable, its acceptance test, proof, names,
                      date and milestone terms go in the client file. Leave the
                      fee empty for a review without payment.
                    </small>
                    <fieldset disabled={!privateView}>
                      <div className="tk-pair">
                        <label>
                          Freelancer
                          <input
                            maxLength={100}
                            disabled={!!job.packet}
                            value={job.owner ?? ""}
                            onChange={(e) => edit({ owner: e.target.value })}
                          />
                        </label>
                        <label>
                          Client name
                          <input
                            maxLength={100}
                            disabled={!!job.packet}
                            value={job.client ?? ""}
                            onChange={(e) => edit({ client: e.target.value })}
                          />
                        </label>
                        <label>
                          Milestone terms
                          <input
                            value={job.milestone ?? ""}
                            maxLength={1000}
                            placeholder="e.g. Homepage handoff"
                            onChange={(e) =>
                              edit({ milestone: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          Currency
                          <select
                            disabled={!!job.packet}
                            value={job.currency ?? "INR"}
                            onChange={(e) =>
                              edit({
                                currency: e.target.value as Job["currency"],
                              })
                            }
                          >
                            {[
                              "INR",
                              "USD",
                              "EUR",
                              "GBP",
                              "CAD",
                              "AUD",
                              "AED",
                            ].map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Milestone amount
                          <input
                            inputMode="decimal"
                            value={job.fee ?? ""}
                            maxLength={12}
                            placeholder="0.00"
                            onChange={(e) => edit({ fee: e.target.value })}
                          />
                        </label>
                        <label>
                          Delivery link
                          <input
                            type="url"
                            placeholder="https://"
                            maxLength={2000}
                            value={job.link ?? ""}
                            onChange={(e) => edit({ link: e.target.value })}
                          />
                        </label>
                      </div>
                      <label>
                        Delivery note
                        <textarea
                          value={job.proof ?? ""}
                          maxLength={4000}
                          onChange={(e) => edit({ proof: e.target.value })}
                        />
                      </label>
                      {(job.files?.length ?? 0) < 5 && (
                        <label>
                          <Paperclip size={14} /> Attach proof · JPG, PNG, TXT
                          or PDF
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.pdf,.txt,.png"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              if (f) void run(() => file(f));
                            }}
                          />
                        </label>
                      )}
                    </fieldset>
                    {job.files?.map((f, i) => (
                      <div key={i} className="tk-actions">
                        <a href={f.data} download={f.name}>
                          {f.name}
                        </a>
                        {privateView && (
                          <button
                            onClick={() => {
                              if (confirm("Remove this file?"))
                                edit({
                                  files: job.files?.filter((_, j) => i !== j),
                                });
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                    <details>
                      <summary>Client preview</summary>
                      <p>{submission(row)}</p>
                      <p>
                        {job.owner} → {job.client} · {row.due || "On review"} ·{" "}
                        {job.currency ?? "INR"} {job.fee || "0"} ·{" "}
                        {job.milestone}
                      </p>
                      {job.files?.map((f, i) => (
                        <p key={i}>{f.name}</p>
                      ))}
                    </details>
                    {todo && (
                      <small>
                        Mark the task complete before submitting for approval.
                      </small>
                    )}
                    {row.stage === "Completed" && (
                      <button
                        className="primary"
                        disabled={row.blocked}
                        onClick={() => {
                          if (
                            confirm(
                              "Sign this deliverable and its terms with your browser key? Share the downloaded file privately.",
                            )
                          )
                            void run(send);
                        }}
                      >
                        Sign & download for client
                      </button>
                    )}
                    {row.stage === "Submitted" && (
                      <>
                        <p>
                          Send the .briefready file privately. The client opens
                          Agreements → Open file in their own browser, signs an
                          approval or edit request, then returns the latest
                          file. Verify their identity separately.
                        </p>
                        <button
                          onClick={() =>
                            void run(async () => {
                              const a = (await records()).find(
                                (a) => a.header.id === job.packet,
                              );
                              if (!a)
                                throw Error(
                                  "Use the original signing browser.",
                                );
                              download(a);
                            })
                          }
                        >
                          Download again
                        </button>
                        <label>
                          Import client response
                          <input
                            type="file"
                            accept=".briefready,.json"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              if (f) void run(() => receive(f));
                            }}
                          />
                        </label>
                      </>
                    )}
                    {row.stage === "Client approved" && Number(job.fee) > 0 && (
                      <>
                        <p>
                          Record payment only after receipt. No money moves
                          through BriefReady.
                        </p>
                        <button
                          className="primary"
                          onClick={() => {
                            const ref = prompt(
                              "Confirm receipt of " +
                                (job.currency ?? "INR") +
                                " " +
                                job.fee +
                                ". Enter a payment reference or note:",
                            )?.trim();
                            if (ref)
                              edit(
                                { stage: "Payment confirmed" },
                                "Payment confirmed manually · " + ref,
                              );
                          }}
                        >
                          Confirm payment received
                        </button>
                      </>
                    )}
                  </section>
                  <details className="tk-panel" open={!!job.packet}>
                    <summary>Activity & approval history</summary>
                    {job.changes
                      ?.slice()
                      .reverse()
                      .map((e, i) => (
                        <p key={i}>
                          {new Date(e.at).toLocaleString()} · {e.text}
                        </p>
                      ))}
                    <small>
                      Signed records are stored separately in Agreements.
                    </small>
                  </details>
                </>
              )}
            </fieldset>
            {busy && <p role="status">Working…</p>}
            {error && (
              <p className="tk-late" role="alert">
                {error}
              </p>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
