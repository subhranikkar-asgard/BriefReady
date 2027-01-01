import { useState, useRef, useEffect } from "react";
import { Check, Copy as Icon, X, History, ArrowRight } from "lucide-react";
import { labels, State } from "../lib/contract";
import { timeline, reviewProgress } from "../lib/review";
export function Modal({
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
    <dialog
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          e.preventDefault();
          close();
        }
      }}
      ref={ref}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        close();
      }}
    >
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

export function Copy({
  value,
  name,
  primary = false,
}: {
  value: string;
  name: string;
  primary?: boolean;
}) {
  const [message, set] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <>
      <button
        className={primary ? "primary" : ""}
        disabled={!value}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set("Copied");
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => set(""), 2000);
          } catch {
            set("Select and copy below");
          }
        }}
      >
        {message === "Copied" ? <Check /> : <Icon />}
        <span aria-live="polite">{message || "Copy " + name}</span>
      </button>
      {message.startsWith("Select") && (
        <textarea
          readOnly
          aria-label="Copy manually"
          value={value}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}
export function Progress({ state }: { state: State }) {
  const { total, reviewed, percent, approved } = reviewProgress(state);
  return (
    <div className="progress-wrap">
      <div className="row">
        <span aria-live="polite">
          {reviewed} of {total} reviewed decisions · {approved} approved
        </span>
        <b>{percent}%</b>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Review progress"
        aria-valuenow={percent}
      >
        <div style={{ width: percent + "%" }} />
      </div>
    </div>
  );
}
export function HistoryButton({ state }: { state: State }) {
  const [open, show] = useState(false);
  const entries = state.items
    .filter(
      (i) =>
        i.status !== "superseded" && (i.status !== "pending" || i.previous),
    )
    .reverse();
  return (
    <>
      <button disabled={!entries.length} onClick={() => show(true)}>
        <History />
        Client decision history
      </button>
      {open && (
        <Modal title="Client decision history" close={() => show(false)}>
          <p>
            Review the original words and later replies. This history stays out
            of the client brief.
          </p>
          {entries.map((item) => {
            const chain = timeline(state, item);
            return (
              <details key={item.id} className="trail-item">
                <summary>
                  <small>
                    {item.status} · {labels[item.kind]}
                  </small>
                  {item.question || item.statement}
                </summary>
                {chain.map((step, n) => {
                  const impact = step.impact;
                  return (
                    <div key={step.id} className="step">
                      <strong>{n ? "Client reply" : "Original request"}</strong>
                      {step.evidence.map((e) => (
                        <blockquote key={e.start}>{e.quote}</blockquote>
                      ))}
                      {impact && <small>{impact}</small>}
                      <div>
                        <ArrowRight size={15} />
                        {state.details?.[step.id]?.followUp ||
                          step.question ||
                          step.statement}
                      </div>
                    </div>
                  );
                })}
              </details>
            );
          })}
        </Modal>
      )}
    </>
  );
}
