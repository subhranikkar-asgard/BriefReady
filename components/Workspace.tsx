"use client";
import { useState, useEffect, useRef, useReducer } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardPaste,
  Croissant,
  FilePenLine,
  LockKeyhole,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  LoaderCircle,
} from "lucide-react";
import { prepare } from "../lib/verify";
import { initial, reduceReview } from "../lib/review";
import Review from "./Review";
import Draft from "./Draft";
const bakery =
  "Build a modern bakery website ASAP. Add a menu page. I’ll send the photos. Maybe add online ordering later.";
function Plane() {
  return (
    <svg className="plane" aria-hidden viewBox="0 0 300 108" fill="none">
      <defs>
        <linearGradient id="wing" x1="0" x2=".7" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".3" stopColor="#ffd8cb" />
          <stop offset=".67" stopColor="#fa6378" />
          <stop offset="1" stopColor="#ab0726" />
        </linearGradient>
        <linearGradient id="fold" x1="0" x2="1" y2=".4">
          <stop stopColor="#9c0925" />
          <stop offset=".42" stopColor="#d9163b" />
          <stop offset=".75" stopColor="#ff94a0" />
          <stop offset="1" stopColor="#fff3ee" />
        </linearGradient>
        <linearGradient id="sail" x1=".3" y1="1" x2=".7" y2="0">
          <stop stopColor="#ac0424" />
          <stop offset=".45" stopColor="#f12f4c" />
          <stop offset=".73" stopColor="#ff9b9c" />
          <stop offset="1" stopColor="#fff9f6" />
        </linearGradient>
        <path id="glint" d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10Z" />
      </defs>
      <path
        className="trail"
        d="M13 63C40 93 96 85 85 61C73 39 43 85 86 91Q105 94 134 70"
        stroke="#ce2445"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeDasharray="4 7"
      />
      <g className="fly" strokeLinejoin="round">
        <path
          d="M99 38Q94 35 101 33L199 8Q204 7 201 14L168 90Q166 95 162 90L145 67L130 79Q127 81 127 76L128 54Z"
          fill="url(#wing)"
          stroke="#bc1633"
          strokeWidth="2"
        />
        <path
          d="M99 36L200 9L129 54Z"
          fill="url(#wing)"
          stroke="#fff8f2"
          strokeWidth="1.6"
        />
        <path d="M129 54L200 9L140 61L129 78Z" fill="url(#fold)" />
        <path d="M129 78L140 60L150 64Z" fill="#811028" />
        <path
          d="M140 60L200 10L166 91Z"
          fill="url(#sail)"
          stroke="#fff0e9"
          strokeWidth="1.5"
        />
        <path d="M141 60L200 10L166 91" stroke="white" strokeWidth="1.5" />
        <path d="M166 89L195 23L165 83Z" fill="#880622" opacity=".4" />
      </g>
      <use href="#glint" transform="translate(220 58)" fill="#d32649" />
      <use
        href="#glint"
        transform="translate(235 40) scale(.55)"
        fill="#ef6070"
      />
      <use href="#glint" transform="translate(89 19) scale(.66)" fill="#fff" />
    </svg>
  );
}
export default function Workspace({ live }: { live: boolean }) {
  const [state, dispatch] = useReducer(reduceReview, initial);
  const [text, set] = useState(""),
    [page, go] = useState(0),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const help = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    flight = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!text) return;
    function leave(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [text]);
  useEffect(() => {
    if (page)
      document
        .querySelector<HTMLElement>("main h1")
        ?.focus({ preventScroll: true });
  }, [page]);
  function reset(clear = true) {
    if (
      (page || text) &&
      !confirm("Discard this review and its decisions? Copy your brief first.")
    )
      return;
    flight.current?.abort();
    wait(false);
    dispatch({ type: "reset" });
    if (clear) set("");
    go(0);
    warn("");
    requestAnimationFrame(() => input.current?.focus());
  }
  async function run(manual = false, local = false) {
    if (!text.trim() || text.length > 4000) {
      warn("Enter a client request between 1 and 4,000 characters.");
      input.current?.focus();
      return;
    }
    flight.current?.abort();
    const controller = (flight.current = new AbortController());
    warn("");
    wait(true);
    try {
      let items;
      if (live && !manual && !local) {
        const res = await fetch("/api/analyze", {
          method: "POST",
          body: JSON.stringify({ text }),
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(19000),
          ]),
        });
        const data = await res.json();
        if (!res.ok)
          throw Error(
            (
              {
                configuration: "Gemini access is unavailable.",
                refused: "Google Gemini declined this request.",
                timeout: "Analysis timed out.",
                rate_limit: "Gemini request limit reached. Try again later.",
                invalid_output: "Could not verify the response.",
              } as Record<string, string>
            )[data.error.code] || "AI analysis is unavailable.",
          );
        items = data.items;
      } else items = manual ? [] : prepare(text);
      if (controller.signal.aborted) return;
      dispatch({ type: "load", text, items, generation: state.generation });
      go(1);
      window.scrollTo(0, 0);
    } catch (e) {
      if (!controller.signal.aborted)
        warn(
          (e instanceof Error && e.name === "Error"
            ? e.message
            : "Analysis unavailable.") + " Retry or review manually.",
        );
    } finally {
      if (!controller.signal.aborted) wait(false);
    }
  }
  return (
    <>
      <header>
        <div className="top">
          <div className="brand">
            <span />
            BriefReady
          </div>
          <nav>
            {["Request", "Review", "Brief"].map((name, i) => (
              <div key={name} className="flex items-center">
                {i > 0 && <b />}
                <button
                  aria-current={page === i ? "step" : undefined}
                  disabled={!page || page === i}
                  className={page === i ? "current" : page > i ? "past" : ""}
                  onClick={() => (i ? go(i) : reset(false))}
                >
                  <span>{page > i ? <Check size={15} /> : i + 1}</span>
                  {name}
                </button>
              </div>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            {(page > 0 || busy) && (
              <button className="plain" onClick={() => reset()}>
                <RotateCcw />
                Reset
              </button>
            )}
            <button
              className="plain help"
              onClick={() => help.current?.showModal()}
            >
              <CircleHelp />
              How it works
            </button>
          </div>
        </div>
      </header>
      {!page ? (
        <main className="home enter">
          <section className="hero">
            <Plane />
            <h1>
              From client message{" "}
              <span>
                to <em>clear brief.</em>
              </span>
            </h1>
            <p>Paste a client request. Review the scope. Share your brief.</p>
          </section>
          <section
            className="card composer"
            onPointerMove={(event) => {
              if (
                event.pointerType !== "mouse" ||
                window.matchMedia("(prefers-reduced-motion: reduce)").matches
              )
                return;
              const card = event.currentTarget;
              card.style.setProperty(
                "--shine",
                event.clientX - card.getBoundingClientRect().left + "px",
              );
            }}
          >
            <div className="row">
              <label htmlFor="message">
                <MessageSquareText />
                Client request
              </label>
              <button
                disabled={busy}
                className="example"
                onClick={() => {
                  if (
                    text &&
                    text !== bakery &&
                    !confirm("Replace this request with the bakery example?")
                  )
                    return;
                  warn("");
                  set(bakery);
                  input.current?.focus();
                }}
              >
                <Croissant />
                Try bakery example
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="field">
              <textarea
                id="message"
                readOnly={busy}
                ref={input}
                value={text}
                onChange={(e) => {
                  set(e.target.value);
                  warn("");
                }}
                placeholder="Paste your client’s email, chat, or project notes here…"
              />
              <div className="row">
                <button
                  className="paste"
                  disabled={busy}
                  onClick={async () => {
                    try {
                      const v = await navigator.clipboard.readText();
                      if (input.current && !input.current.readOnly) {
                        set(
                          text.slice(0, input.current.selectionStart) +
                            v +
                            text.slice(input.current.selectionEnd),
                        );
                        warn("");
                      }
                    } catch {
                      warn(
                        "Use Ctrl+V, ⌘V or your device’s Paste option in the text box.",
                      );
                    }
                    input.current?.focus();
                  }}
                >
                  <ClipboardPaste />
                  Paste
                </button>
                <small className={text.length > 4000 ? "danger" : ""}>
                  {text.length.toLocaleString("en-US")} / 4,000
                </small>
              </div>
            </div>
            {error && (
              <>
                <p className="danger" role="alert">
                  {error}
                </p>{" "}
                {live && (
                  <button onClick={() => run(false, true)}>
                    Use local rules instead
                  </button>
                )}
              </>
            )}{" "}
            <div className="row actions">
              <span className="mode">
                <i />
                {live ? "AI analysis · Gemini" : "Local analysis · Rule-based"}
              </span>
              <div className="buttons">
                <button onClick={() => run(true)}>
                  <FilePenLine />
                  Review manually
                </button>
                <button
                  disabled={busy || text.length > 4000}
                  className="primary"
                  onClick={() => run()}
                >
                  {busy ? (
                    <LoaderCircle className="animate-spin" />
                  ) : (
                    <Sparkles />
                  )}
                  {busy
                    ? "Analysing…"
                    : error && live
                      ? "Retry"
                      : "Analyse request"}
                  <ArrowRight />
                </button>
              </div>
            </div>
          </section>
          <div className="privacy">
            <LockKeyhole />
            <span>
              {live
                ? "Use redacted text. Google may use Gemini inputs to improve products. Manual review stays in this tab."
                : "Your text stays in this tab. Use fictional or redacted text."}
            </span>
          </div>
        </main>
      ) : page === 1 ? (
        <Review
          state={state}
          dispatch={dispatch}
          draft={() => {
            go(2);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <Draft state={state} back={() => go(1)} />
      )}
      <dialog ref={help}>
        <div className="row">
          <h2>How it works</h2>
          <button aria-label="Close" onClick={() => help.current?.close()}>
            <X />
          </button>
        </div>
        <h3>1. Start with a message</h3>
        <p>
          Paste one English request or try the bakery example.{" "}
          {live
            ? "Analyse sends your text to Google Gemini."
            : "Analysis uses simple sentence and keyword rules in this tab. AI is offline."}{" "}
          Manual review starts with an empty list.
        </p>
        <h3>2. Check the source</h3>
        <p>
          Select a suggestion to inspect the exact wording. Approve only what
          the client meant. Add missed details yourself. Use a client reply to
          settle an open question.
        </p>
        <h3>3. Copy your brief</h3>
        <p>
          Only approved decisions and open questions appear in the brief. Copy
          the task list separately.
        </p>
        <p className="privacy">
          <ShieldCheck />
          Copy before leaving. Refresh clears this session.
        </p>
        <button
          className="primary w-full"
          onClick={() => help.current?.close()}
        >
          Got it <ChevronRight />
        </button>
      </dialog>
    </>
  );
}
