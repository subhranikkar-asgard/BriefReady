import { reviewChange } from "../lib/scope";
import { referenceAt } from "../lib/intake";
import { Dispatch, useRef, useState, useEffect } from "react";
import { assess, impact as describeImpact } from "../lib/analysis";
import {
  ArrowRight,
  Plus,
  Check,
  ChevronDown,
  Undo2,
  MessageSquareReply,
  Pencil,
  Quote,
  MessageSquareText,
  MessageCircleQuestion,
  BadgeCheck,
} from "lucide-react";
import {
  State,
  Kind,
  Item,
  labels,
  labelsKeys,
  priorities,
  requirements,
  dispositions,
  Span,
  unresolved,
  Candidate,
} from "../lib/contract";
import {
  Action,
  applyDecision,
  deriveBrief,
  safe,
  checklistChanges,
  timeline,
  scopeChange,
} from "../lib/review";
import {
  bareReply,
  replySuggestion,
  scopeOptions,
  suggestion,
  dateDecision,
  approvalDecision,
  asksForApprover,
  contextualLine,
} from "../lib/answers";
import {
  checkRequirements,
  make,
  span,
  tentativeSubject,
  suggestedEvidence,
} from "../lib/verify";
import { Copy, Modal, HistoryButton, Progress } from "./Controls";
type Props = { state: State; dispatch: Dispatch<Action> };
function Editor({
  state,
  item,
  save,
  close,
}: {
  state: State;
  item?: Item;
  save: (i: Item) => void;
  close: () => void;
}) {
  const source = item?.evidence[0]?.sourceId || "original",
    text = state.sources[source];
  const [kind, choose] = useState<Kind>(item?.kind || "work"),
    [evidence, set] = useState(item?.evidence || []),
    [value, write] = useState(
      (item &&
        unresolved(item.kind) &&
        state.details?.[item.id]?.followUp?.trim()) ||
        item?.question ||
        item?.statement ||
        "",
    ),
    [priority, rank] = useState<Candidate["priority"]>(
      item?.priority || "scope",
    );
  const ref = useRef<HTMLTextAreaElement>(null);
  const spans = kind === "missing" ? [] : evidence;
  const match =
    item &&
    source === "original" &&
    !spans.length &&
    kind !== "missing" &&
    kind !== "conflict"
      ? suggestedEvidence(text, item)
      : undefined;
  const ok =
    value.trim() &&
    (kind === "missing" ||
      (kind === "conflict" ? spans.length === 2 : spans.length >= 1));
  return (
    <Modal title={item ? "Edit item" : "Add item"} close={close}>
      <label>
        Type
        <select
          value={kind}
          onChange={(e) => {
            choose(e.target.value as Kind);
            rank(
              e.target.value === "constraint" || e.target.value === "conflict"
                ? "timing"
                : e.target.value === "dependency"
                  ? "dependency"
                  : "scope",
            );
          }}
        >
          {labelsKeys().map((k) => (
            <option key={k} value={k}>
              {labels[k]}
            </option>
          ))}
        </select>
      </label>
      {kind !== "missing" && (
        <>
          <label>
            Select{" "}
            {kind === "conflict" ? "two separate quotes" : "a supporting quote"}{" "}
            below
            <textarea readOnly ref={ref} value={text} />
          </label>
          <button
            onClick={() => {
              const t = ref.current!,
                s = span(text, t.selectionStart, t.selectionEnd, source);
              if (!s.quote.trim()) {
                t.focus();
                return;
              }
              if (kind === "conflict" && spans.length === 1) {
                if (s.start >= spans[0].end || s.end <= spans[0].start)
                  set([...spans, s]);
              } else set([s]);
              if (!value || value === spans[0]?.quote)
                write(
                  kind === "conflict" ? "Which date should we use?" : s.quote,
                );
            }}
          >
            <Quote />
            Use selection
          </button>
          {match && (
            <div className="match">
              <h3>Possible source</h3>
              <p>Check the full sentence before using it.</p>
              <blockquote>{match.quote}</blockquote>
              <button onClick={() => set([match])}>
                <Check />
                Use this quote
              </button>
            </div>
          )}
          {spans.map((e) => (
            <blockquote key={e.start}>{e.quote}</blockquote>
          ))}
        </>
      )}
      <label>
        {unresolved(kind) ? "Question for the client" : "Statement"}
        <textarea value={value} onChange={(e) => write(e.target.value)} />
      </label>
      {unresolved(kind) && (
        <label>
          Priority
          <select
            value={priority}
            onChange={(e) => rank(e.target.value as Candidate["priority"])}
          >
            {priorities.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      )}
      <div className="buttons">
        <button onClick={close}>Cancel</button>
        <button
          disabled={!ok}
          className="primary"
          onClick={() =>
            save({
              ...make(
                {
                  kind,
                  topic: item?.topic || value,
                  statement: value.trim(),
                  question: unresolved(kind) ? value.trim() : null,
                  priority,
                  quotes: spans.map((s) => s.quote),
                },
                text,
                spans,
                item?.id,
                item?.previous ? timeline(state, item)[0] : undefined,
              ),
              previous: item?.previous,
            })
          }
        >
          Save for review
        </button>
      </div>
    </Modal>
  );
}
function Reply({
  saveBaseline,
  decline,
  state,
  item,
  partial,
  apply,
  close,
}: {
  state: State;
  item: Item;
  partial: (value: string) => void;
  saveBaseline: (label: string) => Promise<void>;
  decline: (reply: string) => void;
  apply: (a: Action, id: string) => void;
  close: () => void;
}) {
  const [reply, setReply] = useState(state.details?.[item.id]?.partial ?? "");
  const [customKind, choose] = useState<Kind>();
  const [edited, edit] = useState<string | null>(null);
  const [preview, show] = useState(false);
  const [id] = useState(() => crypto.randomUUID());
  const input = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const original = timeline(state, item)[0];
  const options = scopeOptions(
    item.previous && item.status === "approved" ? original : item,
  );
  const revisiting = !!original.question && original !== item;
  const answer = suggestion(options, reply);
  const date = dateDecision(original, reply);
  const context = replySuggestion(original, reply);
  const approver = asksForApprover(original);
  const kind =
    answer?.kind ??
    customKind ??
    context?.kind ??
    (approver ? "dependency" : date ? "constraint" : "unclear");
  const subject = item.evidence
    .map((e) => tentativeSubject(e.quote))
    .find(Boolean);
  const fullReply = reply.trim();
  const exclusion =
    kind === "exclusion" &&
    item.kind === "unclear" &&
    subject &&
    /\bonly\b/i.test(fullReply);
  const suggested =
    answer?.statement ??
    (context?.kind === kind ? context.statement : undefined) ??
    (kind === "dependency" ? approvalDecision(original, reply) : undefined) ??
    (kind === "constraint" ? date : undefined) ??
    (bareReply(fullReply)
      ? ""
      : exclusion
        ? subject.charAt(0).toUpperCase() +
          subject.slice(1) +
          " excluded" +
          (/\blaunch\b/i.test(fullReply) ? " at launch" : "") +
          ". " +
          fullReply
        : fullReply);
  const statement = edited ?? suggested;
  const change = {
    target: item.id,
    revision: item.revision,
    kind,
    reply,
    statement,
    id,
  };
  const next = applyDecision(state, change);
  const report = preview ? reviewChange(state, item, kind, statement) : null;
  const [saving, wait] = useState(false),
    [failure, failed] = useState("");
  async function confirmReply() {
    if (!preview) {
      switchView(true);
      return;
    }
    if (saving || !report || report.otherBoundary) return;
    if (report.requiresReview) {
      wait(true);
      try {
        await saveBaseline("Before reply · " + report.category);
      } catch {
        wait(false);
        failed(
          "Could not preserve the baseline. Resolve storage or tab conflicts before applying this change.",
        );
        return;
      }
    }
    apply({ type: "apply", change }, id);
  }
  const impact = scopeChange(item, kind);
  const diff = preview ? checklistChanges(state, next) : null;
  function updateReply(text: string) {
    if (answer || suggestion(options, text) || !text.trim()) choose(undefined);
    setReply(text);
    edit(null);
  }
  function switchView(open: boolean) {
    show(open);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.closest("dialog")?.scrollTo(0, 0);
    });
  }
  const issue =
    context?.issue ??
    (!fullReply
      ? ""
      : bareReply(reply) && !answer && !context
        ? "A short reply can’t settle this question. Ask for a specific answer."
        : kind === "unclear"
          ? ""
          : bareReply(statement)
            ? "Write a decision that describes the outcome."
            : next === state
              ? "Check the decision against the reply. Vague or conflicting answers stay open."
              : "");
  return (
    <Modal
      title={preview ? "Confirm change" : "Client reply"}
      close={() => {
        if (!saving) close();
      }}
    >
      <div className="reply-form">
        <h3 ref={heading} tabIndex={-1}>
          {state.details?.[original.id]?.followUp?.trim() ||
            (revisiting ? original.question : item.question || item.statement)}
        </h3>
        {(revisiting || item.status === "approved") && (
          <p className="previous-answer">
            <b>Current decision</b> {item.statement}
          </p>
        )}
        {preview && diff ? (
          <>
            {item.status === "approved" &&
              item.statement.trim() !== statement.trim() && (
                <p role="alert" className="attention">
                  This reply changes an approved decision. Check the original
                  and the new terms before applying it.
                </p>
              )}
            {impact && (
              <div className="impact" role="status">
                <strong>{impact}</strong>
                <p>
                  {kind === "work"
                    ? "Previously excluded work will enter your checklist. Confirm the budget and timeline with your client."
                    : "This removes an approved task from the checklist."}
                </p>
              </div>
            )}
            {report && (
              <section className="impact" aria-label="Scope comparison">
                <strong>
                  {report.category} · {report.baseline} approved tasks before
                  this reply
                </strong>
                <p>Affected requirements and dependents</p>
                <ul>
                  {report.affected.map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
                {report.risks.map((r) => (
                  <p key={r}>{r}</p>
                ))}
                {report.otherBoundary ? (
                  <p role="alert">
                    Resolve “{report.otherBoundary.statement}” first. Add the
                    reply on that decision to revise the restriction.
                  </p>
                ) : (
                  report.requiresReview && (
                    <p>
                      Apply change records your approval and preserves the
                      current version. Additional feature suggestions still
                      require individual review.
                    </p>
                  )
                )}
              </section>
            )}
            <h4>Exact client reply</h4>
            <blockquote>{reply}</blockquote>
            <h4>
              After ·{" "}
              {approver && kind === "dependency"
                ? "Final approval"
                : labels[kind]}
            </h4>
            <p className="decision-result">
              {context?.features
                ? "Pending review — " + context.features.join(" ")
                : contextualLine(original, reply, statement.trim())}
            </p>
            {context?.policy && (
              <>
                <h4>Deposit policy</h4>
                <p>{context.policy}</p>
              </>
            )}
            <div className="checklist-preview">
              <p>{describeImpact(state, item)}</p>
              {item.kind === "conflict" && (
                <p>Replaces the disputed terms · {item.quotes.join(" / ")}</p>
              )}
              <h4>Freelancer checklist</h4>
              {!diff.added.length && !diff.removed.length && (
                <p>No checklist change</p>
              )}
              {diff.removed.map((line, i) => (
                <p key={i}>
                  <b>Removed</b> {line}
                </p>
              ))}
              {diff.added.map((line, i) => (
                <p key={i}>
                  <b>Added</b> {line}
                </p>
              ))}
            </div>
            <h4>Still open</h4>
            <p className="whitespace-pre-wrap">
              {deriveBrief(next).questionText || "No remaining questions."}
            </p>
          </>
        ) : (
          <>
            {options.length > 0 && (
              <>
                <p>
                  Choose the answer the client gave or enter their exact words.
                </p>
                <div
                  className="reply-options"
                  role="group"
                  aria-label="Client answer"
                >
                  {options.map((o) => (
                    <button
                      key={o.reply}
                      aria-pressed={answer?.reply === o.reply}
                      onClick={() => {
                        if (answer?.reply !== o.reply) updateReply(o.reply);
                      }}
                    >
                      <b>{o.reply}</b>
                      <span>{o.statement}</span>
                      {answer?.reply === o.reply && <Check aria-hidden />}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      if (answer) updateReply("");
                      input.current?.focus();
                    }}
                  >
                    <Pencil aria-hidden />
                    Custom reply
                  </button>
                </div>
              </>
            )}
            <label>
              Exact client reply
              <textarea
                ref={input}
                rows={2}
                value={reply}
                placeholder={
                  approver
                    ? "Name or role, e.g. my director"
                    : item.priority === "timing"
                      ? "Enter the confirmed date or paste their reply…"
                      : "Paste their answer…"
                }
                onChange={(e) => updateReply(e.target.value)}
              />
            </label>
            {item.question && reply.trim() && reply.length <= 4000 && (
              <button
                onClick={() => {
                  partial(reply);
                  close();
                }}
              >
                Save partial reply · keep open
              </button>
            )}
            {!answer &&
              !context?.features &&
              (!options.length || fullReply) && (
                <label>
                  What changes?
                  <select
                    value={kind}
                    onChange={(e) => {
                      choose(e.target.value as Kind);
                      edit(null);
                    }}
                  >
                    <option value="unclear">Still unclear</option>
                    {labelsKeys()
                      .filter((k) => !unresolved(k))
                      .map((k) => (
                        <option key={k} value={k}>
                          {approver && k === "dependency"
                            ? "Final approval"
                            : labels[k]}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            {context?.features && (
              <p>
                Review each suggestion after applying the reply.{" "}
                {context.features.join(" ")}
              </p>
            )}
            {kind !== "unclear" && !context?.features && (
              <label>
                Decision for the brief
                <textarea
                  rows={2}
                  value={statement}
                  required
                  placeholder="Describe the agreed outcome…"
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
            )}
            {issue && (
              <p className="danger" role="status">
                {issue}
              </p>
            )}
          </>
        )}
        {failure && <p role="alert">{failure}</p>}
        <div className="buttons">
          <button disabled={saving} onClick={close}>
            Cancel
          </button>
          {preview && (
            <button disabled={saving} onClick={() => switchView(false)}>
              Edit
            </button>
          )}
          {preview && report?.requiresReview && (
            <button disabled={saving} onClick={() => decline(reply)}>
              Decline change
            </button>
          )}
          <button
            className="primary"
            disabled={next === state || saving || !!report?.otherBoundary}
            onClick={confirmReply}
          >
            {saving
              ? "Saving version…"
              : preview
                ? "Apply change"
                : "Preview change"}
            <ArrowRight />
          </button>
        </div>
      </div>
    </Modal>
  );
}
export default function Review({
  saveBaseline,
  state,
  dispatch,
  partial,
  draft,
  startId,
  undo,
  canUndo,
}: Props & {
  partial: (id: string, value: string) => void;
  saveBaseline: (label: string) => Promise<void>;
  draft: () => void;
  startId?: string;
  undo: () => string | undefined;
  canUndo: boolean;
}) {
  const { pending, questions, questionItems, questionText } =
    deriveBrief(state);
  const approved = state.items.filter((i) => i.status === "approved");
  const { blockers, score } = assess(state);
  const conflict = pending.find((i) => i.kind === "conflict");
  const [id, pick] = useState(
      startId || conflict?.id || pending[0]?.id || approved[0]?.id,
    ),
    [index, highlight] = useState(0),
    [mode, open] = useState(""),
    [more, expand] = useState(false);
  const selected = state.items.find((i) => i.id === id);
  const current = selected?.evidence[index],
    text = state.sources.original;
  const mark = useRef<HTMLElement>(null);
  const sourcePanel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const mobile = matchMedia("(max-width: 800px)");
    const sync = () => {
      if (sourcePanel.current) sourcePanel.current.open = !mobile.matches;
    };
    sync();
    mobile.addEventListener("change", sync);
    return () => mobile.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (innerWidth > 800 && mark.current) {
      const p = mark.current.parentElement!;
      p.scrollTop = mark.current.offsetTop - p.clientHeight / 3;
    }
  }, [current]);
  function reveal(id: string) {
    select(id);
    requestAnimationFrame(() => {
      const card =
        document.querySelector<HTMLButtonElement>(".selected .summary");
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: "center" });
    });
  }
  useEffect(() => {
    if (startId)
      requestAnimationFrame(() =>
        document
          .querySelector(".selected")
          ?.scrollIntoView({ block: "center" }),
      );
  }, [startId]);
  function select(id: string) {
    pick(id);
    highlight(0);
  }
  function addCheck(label: (typeof requirements)[number]) {
    const suggestion = checkRequirements(
      text,
      state.items.filter(
        (i) => i.status === "pending" || i.status === "approved",
      ),
    ).find((i) => i.requirement === label);
    if (!suggestion) return;
    if (!state.items.some((i) => i.id === suggestion.id))
      dispatch({ type: "save", item: suggestion });
    reveal(suggestion.id);
  }
  function card(i: Item) {
    const active = i === selected,
      prior = state.items.find((p) => p.id === i.previous);
    return (
      <article
        key={i.id}
        data-status={i.status}
        className={active ? "selected" : ""}
      >
        <button
          className="summary"
          aria-expanded={active}
          onClick={() => select(i.id)}
          onFocus={() => select(i.id)}
        >
          <span>
            <small>
              {i.status === "approved" ? "✓ Approved · " : ""}
              {labels[i.kind]}
            </small>
            {state.details?.[i.id]?.followUp?.trim() ||
              i.question ||
              i.statement}
            {state.details?.[i.id]?.partial && i.status === "pending" && (
              <small>Partial reply · awaiting clarification</small>
            )}
          </span>
          <ChevronDown />
        </button>
        {active && (
          <div className="detail enter">
            {prior && (
              <>
                <p>
                  Replaced “{prior.question || prior.statement}” with a client
                  reply.
                </p>
                {prior.evidence.map((e) => (
                  <blockquote key={e.start}>
                    Original evidence · {e.quote}
                  </blockquote>
                ))}
                <strong>Client reply</strong>
              </>
            )}
            <div className={i.kind === "conflict" ? "conflict-pair" : ""}>
              {i.evidence.map((e, j) => (
                <button
                  key={j}
                  className="evidence"
                  onClick={() => {
                    highlight(j);
                    if (e.sourceId !== "original" || !sourcePanel.current)
                      return;
                    sourcePanel.current.open = true;
                    requestAnimationFrame(() => {
                      mark.current?.focus({ preventScroll: true });
                      mark.current?.scrollIntoView({ block: "center" });
                    });
                  }}
                >
                  <Quote />
                  {referenceAt(state.references, e) && (
                    <small>{referenceAt(state.references, e)} · </small>
                  )}
                  {e.quote}
                </button>
              ))}
            </div>
            {i.flags.length > 0 && (
              <p className="danger">
                {!i.evidence.length && i.kind !== "missing"
                  ? "Source not verified. Choose Edit to check the original wording."
                  : i.flags.join(" ")}
              </p>
            )}
            <div className="buttons">
              {i.status === "pending" && (
                <>
                  {safe(i, state) && (
                    <button
                      className="primary"
                      onClick={() => {
                        dispatch({
                          type: "approve",
                          id: i.id,
                          revision: i.revision,
                        });
                        select(pending.find((x) => x !== i)?.id || i.id);
                      }}
                    >
                      <Check />
                      Approve
                    </button>
                  )}
                  <button
                    onClick={() => {
                      dispatch({
                        type: "reject",
                        id: i.id,
                        revision: i.revision,
                      });
                      select(pending.find((x) => x !== i)?.id || "");
                    }}
                  >
                    Reject
                  </button>
                </>
              )}
              <button onClick={() => open("edit")}>
                <Pencil />
                Edit
              </button>
              <button
                className={
                  i.flags.length && (i.evidence.length || i.kind === "missing")
                    ? "primary"
                    : ""
                }
                onClick={() => open("reply")}
              >
                <MessageSquareReply />
                Add reply
              </button>
            </div>
          </div>
        )}
      </article>
    );
  }
  const prioritiesPanel = (
    <section className="card next-decision" aria-label="Decision priorities">
      <div className="decision-metrics">
        <strong>
          {state.mode ?? "Review"} · Readiness {score}/100
        </strong>
        <details>
          <summary>
            {blockers.length} {blockers.length === 1 ? "blocker" : "blockers"}
          </summary>
          {blockers.length ? (
            blockers.map(({ item }) => (
              <button
                className="link-action"
                key={item.id}
                onClick={() => reveal(item.id)}
              >
                {state.details?.[item.id]?.followUp?.trim() ||
                  item.question ||
                  item.statement}
              </button>
            ))
          ) : (
            <p>No blocking decisions remain.</p>
          )}
        </details>
      </div>
      {conflict && (
        <>
          <h2>
            {state.details?.[conflict.id]?.followUp?.trim() ||
              conflict.question}
          </h2>
          <div className="contrast-quotes">
            {conflict.quotes.map((q, i) => (
              <blockquote key={i}>“{q}”</blockquote>
            ))}
          </div>
          <button
            className="primary"
            onClick={() => {
              select(conflict.id);
              open("reply");
            }}
          >
            Resolve conflict <ArrowRight />
          </button>
        </>
      )}
    </section>
  );
  return (
    <main className="workspace reviewing enter">
      <div className="row heading">
        <h1 tabIndex={-1}>
          Review <em>scope.</em>
        </h1>
        <button className="primary" onClick={draft}>
          View brief
          <ArrowRight />
        </button>
      </div>
      {conflict && prioritiesPanel}
      <div className="card review-strip">
        <Progress state={state} />
        <div className="buttons">
          <HistoryButton state={state} />
          <button
            disabled={!canUndo}
            onClick={() => {
              const target = undo();
              if (target) reveal(target);
              else select("");
            }}
          >
            <Undo2 />
            Undo
          </button>
        </div>
      </div>
      {!conflict && prioritiesPanel}
      <div className="gridReview">
        <div className="left">
          <details className="card request-source" ref={sourcePanel}>
            <summary>
              <MessageSquareText aria-hidden /> Client request
            </summary>
            <div className="source">
              {current?.sourceId === "original" ? (
                <>
                  {text.slice(0, current.start)}
                  <mark tabIndex={-1} ref={mark}>
                    {current.quote}
                  </mark>
                  {text.slice(current.end)}
                </>
              ) : (
                text
              )}
            </div>
            {selected && (
              <button
                onClick={() => {
                  if (innerWidth <= 800 && sourcePanel.current)
                    sourcePanel.current.open = false;
                  reveal(selected.id);
                }}
              >
                Return to decision
              </button>
            )}
          </details>
          <details className="card requirements">
            <summary>Project essentials · Budget, launch and scope</summary>
            {requirements.map((label) => {
              const item = state.items.find(
                (i) =>
                  i.requirement === label &&
                  i.status !== "superseded" &&
                  (i.status !== "rejected" || i.disposition),
              );

              const active = item && item.status !== "rejected";
              return (
                <div key={label}>
                  <strong>{label}</strong>
                  {active ? (
                    <button
                      className="question-link"
                      onClick={() => reveal(item.id)}
                    >
                      {item.status === "approved"
                        ? "Approved"
                        : item.question
                          ? "Open question"
                          : "Review source"}{" "}
                      <ArrowRight />
                    </button>
                  ) : item?.disposition ? (
                    <span>{item.disposition}</span>
                  ) : (
                    <button onClick={() => addCheck(label)}>
                      Review {label.toLowerCase()}
                    </button>
                  )}
                  {item && (item.status === "pending" || item.disposition) && (
                    <select
                      aria-label={label + " status"}
                      value={item.disposition ?? ""}
                      onChange={(e) =>
                        dispatch({
                          type: "disposition",
                          id: item.id,
                          revision: item.revision,
                          value: dispositions.find((v) => v === e.target.value),
                        })
                      }
                    >
                      <option value="">Pending review</option>
                      {dispositions.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
          </details>
          {!!questions.length && (
            <section className="card questions">
              <h2>
                <MessageCircleQuestion aria-hidden />
                Open questions · {questions.length}
              </h2>
              {questions.slice(0, more ? undefined : 3).map((q, j) => (
                <button
                  className="question-link"
                  key={j}
                  onClick={() => reveal(questionItems[j].id)}
                >
                  {q}
                  <ArrowRight />
                </button>
              ))}
              <div className="buttons">
                {questions.length > 3 && (
                  <button onClick={() => expand(!more)}>
                    {more ? "Show less" : "Show all"}
                  </button>
                )}
                <Copy value={questionText} name="questions" />
              </div>
            </section>
          )}
        </div>
        <section className="card">
          <div className="row">
            <h2>Needs your decision · {pending.length}</h2>
            <button onClick={() => open("add")}>
              <Plus />
              Add item
            </button>
          </div>
          <p>Check each quote against the client’s intent before approving.</p>
          {pending.map(card)}
          {!pending.length && (
            <p>
              {approved.length
                ? "All decisions reviewed."
                : "Add an item to select a quote and label it."}
            </p>
          )}
          {!!approved.length && (
            <h2 className="mt-6">
              <BadgeCheck aria-hidden />
              Approved · {approved.length}
            </h2>
          )}
          {approved.map(card)}
        </section>
      </div>
      {mode === "reply" && selected ? (
        <Reply
          saveBaseline={saveBaseline}
          decline={(reply) => {
            dispatch({ type: "decline", id: selected.id, reply });
            open("");
          }}
          state={state}
          item={selected}
          partial={(value) => partial(selected.id, value)}
          close={() => open("")}
          apply={(a, id) => {
            dispatch(a);
            open("");
            select(id);
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLButtonElement>(".selected .summary")
                ?.focus(),
            );
          }}
        />
      ) : (
        mode && (
          <Editor
            state={state}
            item={mode === "edit" ? selected : undefined}
            close={() => open("")}
            save={(item) => {
              dispatch({ type: "save", item });
              select(item.id);
              open("");
            }}
          />
        )
      )}
    </main>
  );
}
