"use client";
import { useState, useEffect, useRef, useReducer } from "react";
import { localQuestion } from "../lib/language";
import { Intake } from "./Intake";
import { remap } from "../lib/intake";
import Studio from "./Studio";
import { useProjects } from "./useProjects";
import {
  BookOpen,
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardPaste,
  Croissant,
  ChevronDown,
  Camera,
  GraduationCap,
  Save,
  FolderOpen,
  FilePenLine,
  LockKeyhole,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  LoaderCircle,
} from "lucide-react";
import { requestLimit } from "../lib/contract";
import { retrySeconds } from "../lib/retry";
import { prepare, checkRequirements } from "../lib/verify";
import {
  draftKey,
  emptySession,
  sessionReducer,
  analysisItems,
  readDraft,
} from "../lib/session";
import { Modal } from "./Controls";
import Review from "./Review";
import Draft from "./Draft";
import { Agreements } from "./Agreement";
import { blank } from "../lib/projects";
const conflictDemo =
  "Build a modern website for our bakery ASAP. Include a contact form. Customers must pay online at checkout. Do not accept online payments. The homepage must load in under 2 seconds. Budget is ₹40,000. We also need a form for customers to contact us.";
const restaurant =
  "Build a restaurant site under ₹40,000. No online payments. Every booking needs a prepaid deposit online. We need it soon.";
const bakery =
  "Build a modern bakery website ASAP. Add a menu page. I’ll send the photos. Maybe add online ordering later.";
const examples = [
  {
    label: "Bakery website",
    hint: "Decide if online ordering belongs at launch.",
    icon: Croissant,
    request: bakery,
  },
  {
    label: "Photography portfolio",
    hint: "Separate client assets from out-of-scope work.",
    icon: Camera,
    request:
      "Create a photography portfolio. Add a gallery. I’ll send the photos. No booking system. Maybe add a blog later.",
  },
  {
    label: "School portal",
    hint: "Confirm one of two possible launch dates.",
    icon: GraduationCap,
    request:
      "Build a school portal. Display the term dates on the portal. The school office will provide the term dates. One proposed launch date is 3 May. The other proposed launch date is 8 May. We might add fee collection later.",
  },
];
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
  const [{ state, undo, redo }, dispatch] = useReducer(
    sessionReducer,
    emptySession,
  );
  const [name, rename] = useState("");
  const [local, setLocal] = useState(false);
  const [tutorialError, setTutorialError] = useState("");
  const [creating, setCreating] = useState(false);
  const [showExamples, show] = useState(false);
  const [startId, focusReview] = useState<string>();
  const [remember, saveTab] = useState(false);
  const [available, offerRestore] = useState(false);
  const [storageIssue, storageWarning] = useState("");
  const ai = live && !local;
  useEffect(() => {
    try {
      if (sessionStorage.getItem(draftKey)) {
        const frame = requestAnimationFrame(() => offerRestore(true));
        return () => cancelAnimationFrame(frame);
      }
    } catch {
      /* Storage is optional. */
    }
  }, []);
  useEffect(() => {
    if (!remember || !state.sources.original) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ state, name }));
    } catch {
      try {
        sessionStorage.removeItem(draftKey);
      } catch {}
      const frame = requestAnimationFrame(() => {
        saveTab(false);
        storageWarning(
          "Tab storage is unavailable. Copy the brief before leaving.",
        );
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [remember, state, name]);
  function clearDraft() {
    try {
      sessionStorage.removeItem(draftKey);
      storageWarning("");
    } catch {
      storageWarning(
        "Could not clear browser storage. Close this tab to remove the saved draft.",
      );
    }
    saveTab(false);
    offerRestore(false);
  }
  function restore() {
    try {
      const saved = readDraft(sessionStorage.getItem(draftKey) || "");
      if (text && !confirm("Replace this request with the saved review?"))
        return;
      db.detach();
      dispatch({ type: "restore", state: saved.state });
      set(saved.state.sources.original);
      rename(saved.name);
      offerRestore(false);
      saveTab(true);
      go(1);
      warn("");
      storageWarning("");
    } catch {
      storageWarning(
        "This saved draft could not be verified. Discard it or start a new review.",
      );
    }
  }
  async function createSample(title: string, request: string) {
    if (creating) return;
    setCreating(true);
    setTutorialError("");
    try {
      await db.flush();
      const project = blank();
      project.data.name = "Sample · " + title;
      project.data.text = request;
      await db.store(project);
      show(false);
    } catch {
      setTutorialError(
        "Could not save the tutorial. Check project storage or resolve any conflicts first.",
      );
    } finally {
      setCreating(false);
    }
  }
  function updateText(next: string) {
    if (state.references?.length)
      dispatch({
        type: "annotate",
        patch: { references: remap(state.references, text, next) },
      });
    set(next);
    warn("");
  }
  function chooseExample(request: string) {
    if (
      text &&
      text !== request &&
      !confirm("Replace this request with the example?")
    )
      return;
    warn("");
    updateText(request);
    show(false);
    requestAnimationFrame(() => input.current?.focus());
  }
  function visit(step: number, id?: string) {
    focusReview(id);
    go(step);
    window.scrollTo(0, 0);
  }

  const [text, set] = useState(""),
    [page, go] = useState(0),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const inputReview = useRef<HTMLDialogElement>(null);
  const help = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    flight = useRef<AbortController | null>(null);
  const db = useProjects({ state, text, name }, (value) => {
    flight.current?.abort();
    flight.current = null;
    wait(false);
    if (remember) saveTab(false);
    offerRestore(false);
    dispatch({ type: "restore", state: value.state });
    set(value.text);
    rename(value.name);
    focusReview(undefined);
    warn("");
    go(value.state.sources.original ? 1 : 0);
  });
  useEffect(() => {
    if (page)
      document
        .querySelector<HTMLElement>("main h1")
        ?.focus({ preventScroll: true });
  }, [page]);
  function reset(clear = true) {
    if (
      (page || text) &&
      !confirm(
        db.dirty
          ? "Leave this project and discard unsaved edits?"
          : "Start a new draft? The saved project stays in Projects.",
      )
    )
      return;
    flight.current?.abort();
    flight.current = null;
    wait(false);
    db.detach();
    dispatch({ type: "reset" });
    if (remember) clearDraft();
    rename("");
    focusReview(undefined);
    if (clear) set("");
    go(0);
    warn("");
    requestAnimationFrame(() => input.current?.focus());
  }
  async function run(manual = false, local = false) {
    if (!text.trim() || text.length > requestLimit) {
      warn("Enter a client request between 1 and 10,000 characters.");
      input.current?.focus();
      return;
    }
    if (flight.current || busy) return;
    if (available) {
      if (
        !confirm(
          "Starting a new review will discard the saved draft. Continue?",
        )
      )
        return;
    }
    const controller = (flight.current = new AbortController());
    warn("");
    wait(true);
    try {
      let items;
      if (ai && !manual && !local) {
        const res = await fetch("/api/analyze", {
          method: "POST",
          body: JSON.stringify({ text, language: state.language }),
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(19000),
          ]),
        });
        if (res.status === 429) {
          const delay = retrySeconds(res.headers.get("Retry-After"));
          if (!controller.signal.aborted)
            warn(
              "Gemini request limit reached. " +
                (delay
                  ? "Try again in " +
                    delay +
                    (delay === 1 ? " second." : " seconds.")
                  : "Try again later.") +
                " You can use local rules or review manually now.",
            );
          return;
        }
        const data = await res.json().catch(() => {
          throw Error("Could not verify the response.");
        });
        if (!res.ok)
          throw Error(
            (
              {
                configuration: "Gemini access is unavailable.",
                refused: "Google Gemini declined this request.",
                timeout: "Analysis timed out.",
                rate_limit: "Gemini request limit reached. Try again later.",
                too_large: "Request too large. Shorten the message.",
                invalid_input: "Check the request length and text.",
                unavailable: "Gemini is temporarily unavailable.",
                region: "Gemini is unavailable in this region.",
                quota_configuration: "Gemini quota is unavailable.",
                model_unavailable: "The configured model is unavailable.",
                invalid_output: "Could not verify the response.",
              } as Record<string, string>
            )[data?.error?.code] || "AI analysis is unavailable.",
          );
        if (data?.source !== "Gemini")
          throw Error("Unexpected analysis source.");
        items = analysisItems(data.items, text);
      } else items = manual ? [] : prepare(text);
      if (controller.signal.aborted) return;
      if (!manual)
        items = checkRequirements(text, items).map((i) => ({
          ...i,
          question: localQuestion(i, state.language),
        }));
      if (available) clearDraft();
      dispatch({
        type: "load",
        text,
        items,
        generation: state.generation,
        mode: manual ? "Manual" : ai && !local ? "Gemini" : "Rules",
      });
      go(1);
      window.scrollTo(0, 0);
    } catch (e) {
      if (!controller.signal.aborted)
        warn(
          (e instanceof Error && e.name === "TimeoutError"
            ? "Analysis timed out."
            : e instanceof TypeError
              ? "Analysis unavailable. Check your connection."
              : e instanceof Error && e.name === "Error"
                ? e.message
                : "Analysis unavailable.") + " Retry or review manually.",
        );
    } finally {
      if (flight.current === controller) {
        flight.current = null;
        wait(false);
      }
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
                  onClick={() =>
                    i ? visit(i) : inputReview.current?.showModal()
                  }
                >
                  <span>{page > i ? <Check size={15} /> : i + 1}</span>
                  {name}
                </button>
              </div>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Agreements />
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
      <Studio
        reviewing={page === 1}
        recovery={
          state.sources.original ? (
            <>
              <button
                className="keep"
                aria-pressed={remember}
                onClick={() => {
                  if (remember) {
                    clearDraft();
                    return;
                  }
                  if (
                    confirm(
                      "Save the request, decisions and replies in this tab’s session storage? A refresh will offer to restore them. Reset or turn this off to erase the saved copy.",
                    )
                  ) {
                    storageWarning("");
                    saveTab(true);
                  }
                }}
              >
                {remember ? <Check /> : <Save />}
                {remember ? "Saved in tab" : "Save in tab"}
              </button>
              {storageIssue && <p role="alert">{storageIssue}</p>}
            </>
          ) : null
        }
        db={db}
        state={state}
        name={name}
        busy={busy}
        open={(id) => visit(1, id)}
        send={dispatch}
        canUndo={!!undo.length}
        canRedo={!!redo?.length}
      />
      {!page && name && <div className="project-label">{name}</div>}
      {!page && name === "Sample · Restaurant" && (
        <div className="project-label">
          1 · Analyse this sample. 2 · Select the payment conflict and add “Take
          deposits at the restaurant. No online payments.” 3 · Preview and
          apply, then view the brief.
        </div>
      )}
      {busy && (
        <div role="status" className="project-label">
          {ai
            ? "Waiting for Gemini. Cancel to keep editing."
            : "Checking the request locally."}
          <div className="skeleton" />
        </div>
      )}
      {storageIssue && (
        <div className="storage-error" role="alert">
          {storageIssue}
        </div>
      )}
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
          {available && (
            <div className="resume-card card row">
              <button onClick={restore} disabled={busy}>
                <FolderOpen />
                Restore saved review
              </button>
              <button onClick={clearDraft}>Discard</button>
            </div>
          )}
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
              <div className="example-group">
                <button
                  disabled={busy}
                  className="example"
                  onClick={() => chooseExample(bakery)}
                >
                  <Croissant />
                  Try bakery example
                </button>
                <button
                  className="example other-examples"
                  disabled={busy}
                  aria-label="More examples"
                  title="More examples"
                  onClick={() => show(true)}
                >
                  <ChevronDown />
                </button>
              </div>
            </div>
            <div className={busy ? "field loading" : "field"} aria-busy={busy}>
              <textarea
                id="message"
                readOnly={busy}
                ref={input}
                value={text}
                onChange={(e) => {
                  updateText(e.target.value);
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
                        updateText(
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
                <small className={text.length > requestLimit ? "danger" : ""}>
                  {text.length.toLocaleString("en-US")} / 10,000
                </small>
              </div>
            </div>
            <Intake
              busy={busy}
              text={text}
              language={state.language ?? "en"}
              choose={(language) =>
                dispatch({ type: "annotate", patch: { language } })
              }
              append={(value, refs) => {
                dispatch({
                  type: "annotate",
                  patch: { references: [...(state.references ?? []), ...refs] },
                });
                set(text + value);
                warn("");
              }}
            />
            {error && (
              <>
                <p className="danger" role="alert">
                  {error}
                </p>{" "}
                {ai && (
                  <button onClick={() => run(false, true)}>
                    Use local rules instead
                  </button>
                )}
              </>
            )}{" "}
            <div className="row actions">
              {busy ? (
                <button
                  className="cancel-run"
                  onClick={() => {
                    flight.current?.abort();
                    flight.current = null;
                    wait(false);
                    input.current?.focus();
                  }}
                >
                  <X />
                  Cancel analysis
                </button>
              ) : live ? (
                <button
                  className="mode switch-mode"
                  title={ai ? "Switch to local analysis" : "Switch to Gemini"}
                  onClick={() => {
                    setLocal(!local);
                    warn("");
                  }}
                >
                  <i />
                  {ai ? "AI analysis · Gemini" : "Local analysis · Rule-based"}
                  <RotateCcw />
                </button>
              ) : (
                <span className="mode">
                  <i />
                  Local analysis · Rule-based
                </span>
              )}
              <div className="buttons">
                <button disabled={busy} onClick={() => run(true)}>
                  <FilePenLine />
                  Review manually
                </button>
                <button
                  disabled={busy || text.length > requestLimit}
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
                    : error && ai
                      ? "Retry"
                      : "Analyse request"}
                  <ArrowRight />
                </button>
              </div>
            </div>
          </section>
          {state.language && state.language !== "en" && (
            <p className="privacy">
              Local rules preserve source wording and localize standard
              questions and headings. Use Gemini for translated analysis. Verify
              terms against the quotes.
            </p>
          )}
          <div className="privacy">
            <LockKeyhole />
            <span>
              {ai
                ? "Autosaved on this device. Analyse sends this message to Gemini. Google may use it to improve products. Retention varies. Use redacted text. Delete local copies in Settings & data."
                : "Local analysis stays on this device. Autosaved projects persist until cleared in Settings & data. Use redacted text."}
            </span>
          </div>
        </main>
      ) : page === 1 ? (
        <Review
          saveBaseline={db.saveBaseline}
          key={
            db.base?.id && startId
              ? db.base.id + startId
              : state.sources.original
          }
          partial={(id, value) =>
            dispatch({
              type: "annotate",
              patch: {
                details: {
                  ...state.details,
                  [id]: { ...state.details?.[id], partial: value },
                },
              },
            })
          }
          state={state}
          dispatch={dispatch}
          startId={startId}
          canUndo={undo.length > 0}
          undo={() => {
            dispatch({ type: "undo" });
            return undo.at(-1)?.target;
          }}

          draft={() => {
            go(2);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <Draft
          storage={db.conflict ? "Changed in another tab." : db.error}
          live={live}
          update={(patch) => dispatch({ type: "annotate", patch })}
          state={state}
          name={name}
          rename={rename}
          back={(id) => visit(1, id)}
        />
      )}
      {showExamples && (
        <Modal
          title="Try a client request"
          close={() => {
            if (!creating) show(false);
          }}
        >
          <p>Pick a sample to edit and analyse.</p>
          <button
            disabled={creating}
            className="sample"
            aria-label="Bakery payment conflict"
            onClick={() => createSample("Bakery payments", conflictDemo)}
          >
            <BookOpen />
            <span>
              Bakery payment conflict
              <small>
                Compare opposing checkout instructions in a separate project.
              </small>
            </span>
            <ArrowRight />
          </button>
          {examples.map(({ label, hint, icon: Icon, request }) => (
            <button
              key={label}
              disabled={creating}
              className="sample"
              onClick={() => chooseExample(request)}
            >
              <Icon />
              <span>
                {label}
                <small>{hint}</small>
              </span>
              <ArrowRight />
            </button>
          ))}
          <button
            className="sample"
            aria-label="Try restaurant tutorial"
            disabled={creating}
            onClick={() => createSample("Restaurant", restaurant)}
          >
            <BookOpen />
            <span>
              Try restaurant tutorial
              <small>
                Open a separate sample project with conflicting payment terms.
              </small>
            </span>
            <ArrowRight />
          </button>
          {tutorialError && <p role="alert">{tutorialError}</p>}
        </Modal>
      )}
      <dialog ref={inputReview} aria-label="Original request">
        <h2>Original request</h2>
        <p className="whitespace-pre-wrap">{text}</p>
        <div className="buttons">
          <button
            onClick={() => {
              inputReview.current?.close();
              reset(false);
            }}
          >
            Edit as a new project
          </button>
          <button
            className="primary"
            onClick={() => inputReview.current?.close()}
          >
            Back to workspace
          </button>
        </div>
      </dialog>
      <dialog ref={help}>
        <div className="row">
          <h2>How it works</h2>
          <button aria-label="Close" onClick={() => help.current?.close()}>
            <X />
          </button>
        </div>
        <h3>1. Start with a message</h3>
        <p>
          Paste a request in English, Bengali or Hindi, or try the bakery
          example.{" "}
          {ai
            ? "Analyse sends your text to Google Gemini."
            : "Analysis uses simple sentence and keyword rules in this tab. No message is sent to Gemini."}{" "}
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
        <h3>4. Get written sign-off</h3>
        <p>
          Choose Set up sign-off in Brief. Add a price and terms, sign and send
          the downloaded file. The other party can open it in Agreements, sign
          or request edits, then send back the latest file. Reset only clears
          your brief. Manage saved agreements separately.
        </p>
        <p className="privacy">
          <ShieldCheck />
          Projects autosave in this browser. In Projects → Settings & data, Save
          in tab adds a temporary recovery copy. Clear projects in Settings &
          data before leaving a shared device.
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
