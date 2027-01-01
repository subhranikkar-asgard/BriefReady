import { local } from "../lib/language";
import { Share } from "./Share";
import { Fragment, useState } from "react";
import {
  ArrowUpRight,
  Download,
  FileText,
  ListChecks,
  Mail,
  Pencil,
  Check,
  MessageCircleQuestion,
  MessagesSquare,
} from "lucide-react";
import { State } from "../lib/contract";
import { deriveBrief } from "../lib/review";
import { handoff } from "../lib/handoff";
import { assess } from "../lib/analysis";
import { Agreements } from "./Agreement";
import { Copy, Progress, Modal } from "./Controls";
import { BriefOverview, categories, jumpTo } from "./BriefOverview";

function Postmark() {
  return (
    <svg
      className="postmark"
      viewBox="0 0 205 110"
      fill="none"
      stroke="currentColor"
      aria-hidden
    >
      <g transform="rotate(-12 120 55)">
        {[30, 38, 46, 54, 62, 70].map((y) => (
          <path
            key={y}
            transform={"translate(0 " + y + ")"}
            d="M 0 0 C 30 -20 55 20 93 0"
            opacity=".55"
          />
        ))}
        <circle cx="137" cy="53" r="47" strokeWidth="1.5" />
        <circle cx="137" cy="53" r="42" strokeDasharray="2 3" />
        <circle cx="137" cy="53" r="32" />
        <path
          d="M115 44 158 38 141 74 134 61 123 66 126 53Z"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="m126 53 32-15-24 23-11 5 8-11Z" fill="currentColor" />
        <path d="M158 38 141 74 134 61Z" fill="currentColor" opacity=".27" />
      </g>
    </svg>
  );
}

function download(title: string, content: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([content], { type: "text/markdown;charset=utf-8" }),
  );
  link.download =
    (title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "") || "project") + "-brief.md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
type Props = {
  state: State;
  back: (id?: string) => void;
  name: string;
  rename: (title: string) => void;
};
export default function Draft({ state, back, name, rename }: Props) {
  const result = deriveBrief(state);
  const {
    brief,
    taskText,
    questionText,
    pending,
    questionItems,
    tasks,
    sections,
    questions,
    answers,
  } = result;
  const { title, email, opening, closing, markdown } = handoff(result, name);
  const [mail, toggle] = useState(false);
  const [answerIndex, selectAnswer] = useState(0);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const readiness = assess(state);
  const outstanding = pending.length - questionItems.length;
  return (
    <main className="workspace delivery enter">
      <div className="row heading">
        <h1 tabIndex={-1}>
          Your <em>brief.</em>
        </h1>
        <div className="buttons">
          <button
            className="download"
            onClick={() => download(title, markdown)}
            disabled={!brief}
            aria-label="Download compact Markdown"
            title="Download compact brief as Markdown"
          >
            <Download />
            <span>Compact Markdown</span>
          </button>
          <Copy
            key={mail ? "email" : "brief"}
            name={mail ? "email" : "brief"}
            value={mail ? email : brief}
            primary
          />
        </div>
      </div>

      <div className="handoff">
        <aside className="private-rail">
          <BriefOverview
            sections={sections}
            answers={answers}
            answerIndex={answerIndex}
            selectAnswer={selectAnswer}
            back={back}
          />
          <section className="card task-card">
            <div className="eyebrow">
              <ListChecks /> For you
            </div>
            <h2>Freelancer checklist</h2>
            <small>
              Copy this list to your task tracker. Checkboxes here are text
              only.
            </small>
            <div className="output task-lines">
              {tasks.length
                ? tasks.map((t, n) => (
                    <Fragment key={n}>
                      {n > 0 && "\n"}
                      <span>
                        <b>☐</b> {t}
                      </span>
                    </Fragment>
                  ))
                : "Approve requested work to create tasks. Client commitments and exclusions stay in the brief."}
            </div>
            <div className="buttons">
              <Copy value={taskText} name="tasks" />
            </div>
          </section>
          <section className="card review-status">
            <Progress state={state} />
            {outstanding > 0 && (
              <p>
                {outstanding} pending{" "}
                {outstanding === 1 ? "item is" : "items are"} left out of this
                brief.
              </p>
            )}
            {!!pending.length && (
              <button className="resume" onClick={() => back(pending[0].id)}>
                Continue review <ArrowUpRight />
              </button>
            )}
          </section>
        </aside>
        <section className="card stationery">
          <div className="paper-tools">
            <div
              className="format-switch"
              role="group"
              aria-label="Client format"
            >
              <button aria-pressed={!mail} onClick={() => toggle(false)}>
                <FileText />
                Client brief
              </button>
              <button
                aria-pressed={mail}
                disabled={!brief}
                onClick={() => toggle(true)}
              >
                <Mail />
                Email
              </button>
            </div>
            <button
              className="rename"
              aria-label="Edit project title"
              title="Edit project title"
              onClick={() => {
                setValue(title);
                setEditing(true);
              }}
            >
              <Pencil /> <span>Edit project title</span>
            </button>
          </div>
          <div className="input-tools">
            <Share kind="brief" text={brief ? title + "\n\n" + brief : ""} />
          </div>
          <div className="paper" key={mail ? "letter" : "document"}>
            <Postmark />
            <div className="eyebrow">
              {mail ? "Email draft" : "Client confirmation"}
            </div>
            <h2>{title}</h2>
            <div className="output document-body">
              {mail && opening + "\n\n"}
              {sections.length
                ? sections.map(([heading, rows, ids], index) => {
                    const { icon: Icon, color } = categories[heading];
                    return (
                      <Fragment key={heading}>
                        {index > 0 && "\n\n"}
                        <strong tabIndex={-1} id={"section-" + index}>
                          {!mail && <Icon aria-hidden color={color} />}
                          {local(heading, state.language)}
                        </strong>
                        {rows.map((line, i) => {
                          const linked = answers.findIndex(
                            (a) => a.id === ids[i],
                          );
                          return (
                            <Fragment key={i}>
                              {"\n"}
                              <span className="doc-line">
                                <span className="line-text">
                                  <b style={{ color }}>•</b> {line}
                                </span>
                                {!mail && linked >= 0 && (
                                  <button
                                    className="context-link"
                                    aria-label={
                                      "Show client answer for " + line
                                    }
                                    title="Show question and client reply"
                                    onClick={() => {
                                      selectAnswer(linked);
                                      requestAnimationFrame(() =>
                                        jumpTo("client-answers"),
                                      );
                                    }}
                                  >
                                    <MessagesSquare />
                                  </button>
                                )}
                                {!mail && heading === "Open questions" && (
                                  <button
                                    className="context-link"
                                    aria-label={"Review question " + line}
                                    title="Review this question"
                                    onClick={() => back(ids[i])}
                                  >
                                    <ArrowUpRight />
                                  </button>
                                )}
                              </span>
                            </Fragment>
                          );
                        })}
                      </Fragment>
                    );
                  })
                : "Your client confirmation will appear here once you approve work or add a question."}
              {mail && "\n\n" + closing}
            </div>
            {!!questions.length && (
              <div className="paper-end buttons">
                <MessageCircleQuestion aria-hidden />
                <span>
                  {questions.length} open{" "}
                  {questions.length === 1 ? "question" : "questions"}
                </span>
                <Copy value={questionText} name="questions" />
              </div>
            )}
            {!pending.length && brief && (
              <div className="paper-end">
                <Check />
                Decisions reviewed
              </div>
            )}
          </div>
        </section>
      </div>
      <Agreements
        seed={{
          project: title,
          scope: sections
            .filter(([heading]) => heading !== "Open questions")
            .map(
              ([heading, rows]) =>
                local(heading, state.language) +
                "\n" +
                rows.map((row) => "• " + row).join("\n"),
            )
            .join("\n\n"),
          unresolved: pending.length,
          blockers: readiness.blockers.length,
          draft: !!pending.length || readiness.score !== 100,
        }}
      />
      {editing && (
        <Modal title="Project title" close={() => setEditing(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rename(value.trim());
              setEditing(false);
            }}
          >
            <label>
              Display name
              <input
                className="title-input"
                value={value}
                maxLength={74}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Project brief"
              />
            </label>
            <p>
              Used on the document, Markdown file and email subject. Leave blank
              to use the suggested name.
            </p>
            <div className="buttons">
              <button type="button" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button className="primary">Save title</button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
}
