import { Dispatch, useRef, useState, useEffect } from "react";
import {
  ArrowRight,
  Plus,
  Check,
  ChevronDown,
  X,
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
  Span,
  unresolved,
  Candidate,
} from "../lib/contract";
import { Action, applyDecision, deriveBrief, safe } from "../lib/review";
import { make, span, tentativeSubject } from "../lib/verify";
import { Copy } from "./Draft";
type Props = { state: State; dispatch: Dispatch<Action> };
function Modal({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const opener = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (opener instanceof HTMLButtonElement && opener.isConnected)
        opener.focus();
    };
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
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
    [value, write] = useState(item?.question || item?.statement || ""),
    [priority, rank] = useState<Candidate["priority"]>(
      item?.priority || "scope",
    );
  const ref = useRef<HTMLTextAreaElement>(null);
  const spans = kind === "missing" ? [] : evidence;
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
  state,
  item,
  apply,
  close,
}: {
  state: State;
  item: Item;
  apply: (a: Action, id: string) => void;
  close: () => void;
}) {
  const [reply, set] = useState(""),
    [kind, choose] = useState<Kind>("unclear"),
    [value, edit] = useState(""),
    [preview, show] = useState(false),
    [id] = useState(() => crypto.randomUUID());
  const subject = item.evidence
    .map((e) => tentativeSubject(e.quote))
    .find(Boolean);
  const change = {
    target: item.id,
    revision: item.revision,
    kind,
    reply,
    statement:
      value ||
      (kind === "exclusion" &&
      /\bonly\b/i.test(reply) &&
      item.kind === "unclear" &&
      subject
        ? subject.charAt(0).toUpperCase() +
          subject.slice(1) +
          " excluded" +
          (/\blaunch\b/i.test(reply) ? " at launch" : "") +
          ". " +
          reply
        : reply),
    id,
  };
  const next = applyDecision(state, change);
  return (
    <Modal title={preview ? "Confirm change" : "Client reply"} close={close}>
      <h3>{preview ? "Before" : "Responding to"}</h3>
      {item.question || item.statement}
      {preview ? (
        <>
          <blockquote>{reply}</blockquote>
          <h3>After · {labels[kind]}</h3>
          <p>{change.statement}</p>
          <h3>Still open</h3>
          <p className="whitespace-pre-wrap">
            {deriveBrief(next).questionText || "No remaining questions."}
          </p>
        </>
      ) : (
        <>
          <label>
            Exact client reply
            <textarea
              placeholder="Paste their answer…"
              value={reply}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <label>
            What changes?
            <select
              value={kind}
              onChange={(e) => choose(e.target.value as Kind)}
            >
              <option value="unclear">Still unclear</option>
              {labelsKeys()
                .filter((k) => !unresolved(k))
                .map((k) => (
                  <option key={k} value={k}>
                    {labels[k]}
                  </option>
                ))}
            </select>
          </label>
          {kind !== "unclear" && (
            <label>
              Decision for the brief
              <textarea
                placeholder={
                  change.statement || "Summarise only what the reply confirms"
                }
                value={value}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
          )}
          {next === state && reply && (
            <p className="danger">
              This stays open. Choose a supported outcome and provide a
              definitive reply.
            </p>
          )}
        </>
      )}
      <div className="buttons">
        <button onClick={close}>Cancel</button>
        {preview && <button onClick={() => show(false)}>Edit</button>}
        <button
          className="primary"
          disabled={next === state}
          onClick={() =>
            preview ? apply({ type: "apply", change }, id) : show(true)
          }
        >
          {preview ? "Apply change" : "Preview change"}
          <ArrowRight />
        </button>
      </div>
    </Modal>
  );
}
export default function Review({
  state,
  dispatch,
  draft,
}: Props & { draft: () => void }) {
  const { pending, questions, questionText } = deriveBrief(state);
  const approved = state.items.filter((i) => i.status === "approved");
  const [id, pick] = useState(pending[0]?.id || approved[0]?.id),
    [index, highlight] = useState(0),
    [mode, open] = useState(""),
    [more, expand] = useState(false);
  const selected = state.items.find((i) => i.id === id);
  const current = selected?.evidence[index],
    text = state.sources.original;
  const mark = useRef<HTMLElement>(null);
  useEffect(() => {
    if (innerWidth > 800 && mark.current) {
      const p = mark.current.parentElement!;
      p.scrollTop = mark.current.offsetTop - p.clientHeight / 3;
    }
  }, [current]);
  function select(id: string) {
    pick(id);
    highlight(0);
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
            {i.question || i.statement}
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
            {i.evidence.map((e, j) => (
              <button key={j} className="evidence" onClick={() => highlight(j)}>
                <Quote />
                {e.quote}
              </button>
            ))}
            {i.flags.length > 0 && (
              <p className="danger">{i.flags.join(" ")}</p>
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
                className={i.flags.length ? "primary" : ""}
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
  return (
    <main className="workspace enter">
      <div className="row heading">
        <h1 tabIndex={-1}>Review scope</h1>
        <button className="primary" onClick={draft}>
          View brief
          <ArrowRight />
        </button>
      </div>
      <div className="gridReview">
        <div className="left">
          <section className="card">
            <h2>
              <MessageSquareText aria-hidden />
              Client request
            </h2>
            <div className="source">
              {current?.sourceId === "original" ? (
                <>
                  {text.slice(0, current.start)}
                  <mark ref={mark}>{current.quote}</mark>
                  {text.slice(current.end)}
                </>
              ) : (
                text
              )}
            </div>
          </section>
          {!!questions.length && (
            <section className="card questions">
              <h2>
                <MessageCircleQuestion aria-hidden />
                Open questions · {questions.length}
              </h2>
              {questions.slice(0, more ? undefined : 3).map((q, j) => (
                <p key={j}>{q}</p>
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
          state={state}
          item={selected}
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
