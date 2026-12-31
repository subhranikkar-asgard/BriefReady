import { useState } from "react";
import { Copy as Icon, ArrowLeft, ListChecks, FileText } from "lucide-react";
import { State } from "../lib/contract";
import { deriveBrief } from "../lib/review";
export function Copy({ value, name }: { value: string; name: string }) {
  const [message, set] = useState("");
  return (
    <>
      <button
        className={name === "brief" ? "primary" : ""}
        disabled={!value}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            set("Copied");
            setTimeout(() => set(""), 2000);
          } catch {
            set("Select and copy below");
          }
        }}
      >
        <Icon />
        {message || "Copy " + name}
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
export default function Draft({
  state,
  back,
}: {
  state: State;
  back: () => void;
}) {
  const { brief, taskText, questionText, pending } = deriveBrief(state);
  return (
    <main className="workspace enter">
      <div className="row heading">
        <h1 tabIndex={-1}>Your brief</h1>
        <button onClick={back}>
          <ArrowLeft />
          Review
        </button>
      </div>
      <p>{pending.length} pending · Copy your brief before leaving this tab.</p>
      <div className="gridReview">
        <section className="card">
          <h2>
            <ListChecks aria-hidden />
            Freelancer checklist
          </h2>
          <div className="output">
            {taskText || "Approve requested work to create tasks."}
          </div>
          <Copy value={taskText} name="tasks" />
        </section>
        <section className="card">
          <h2>
            <FileText aria-hidden />
            Client confirmation
          </h2>
          <div className="output">
            {brief
              ? brief
                  .split(
                    /^(Agreed work|Client to provide|Exclusions|Constraints|Open questions)$/gm,
                  )
                  .map((part, index) =>
                    index % 2 ? <strong key={index}>{part}</strong> : part,
                  )
              : "Review the request to start your brief."}
          </div>
          <div className="buttons">
            <Copy value={brief} name="brief" />
            <Copy value={questionText} name="questions" />
          </div>
        </section>
      </div>
    </main>
  );
}
