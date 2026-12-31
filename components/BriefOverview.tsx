import { useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CircleMinus,
  ClipboardCheck,
  PackageOpen,
  ChartPie,
  MessagesSquare,
  Quote,
} from "lucide-react";
import type { deriveBrief } from "../lib/review";

type Result = ReturnType<typeof deriveBrief>;
type Heading = Result["sections"][number][0];
export const categories = {
  "Agreed work": { icon: ClipboardCheck, color: "#b51339" },
  "Client to provide": { icon: PackageOpen, color: "#ef725d" },
  "Final approval": { icon: BadgeCheck, color: "#6f2942" },
  Constraints: { icon: CalendarDays, color: "#c18242" },
  Exclusions: { icon: CircleMinus, color: "#876d77" },
  "Open questions": { icon: CircleHelp, color: "#db829e" },
} satisfies Record<Heading, { icon: typeof CircleHelp; color: string }>;
export function jumpTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.focus({ preventScroll: true });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({
    block: "nearest",
    behavior: reduced ? "instant" : "smooth",
  });
  if (!reduced)
    el.animate(
      [{ backgroundColor: "#ffd7de" }, { backgroundColor: "transparent" }],
      { duration: 1400 },
    );
}
type Props = {
  sections: Result["sections"];
  answers: Result["answers"];
  answerIndex: number;
  selectAnswer: (index: number) => void;
  back: (id: string) => void;
};
export function BriefOverview({
  sections,
  answers,
  answerIndex,
  selectAnswer,
  back,
}: Props) {
  const [hover, highlight] = useState<number | null>(null);
  const total = sections.reduce((sum, [, lines]) => sum + lines.length, 0);
  const segments = sections.map(([heading, lines], n) => {
    const offset =
      (sections
        .slice(0, n)
        .reduce((sum, [, earlier]) => sum + earlier.length, 0) *
        100) /
      total;
    const share = (100 * lines.length) / total;
    const gap = sections.length === 1 ? 0 : Math.min(1.15, share * 0.16);
    return {
      heading,
      count: lines.length,
      offset: offset + gap / 2,
      length: share - gap,
      ...categories[heading],
    };
  });
  const current = hover !== null ? segments[hover] : null;
  const answer = answers[answerIndex];
  if (!total) return null;
  return (
    <section className="card overview" aria-label="Brief overview">
      <div className="eyebrow">
        <ChartPie />
        Brief overview
      </div>
      <div className="chart-layout">
        <div className="brief-ring" aria-hidden="true">
          <svg viewBox="0 0 120 120" fill="none">
            <defs>
              <mask id="draw-brief">
                <circle
                  className="ring-sweep"
                  cx="60"
                  cy="60"
                  r="46"
                  pathLength="100"
                  stroke="white"
                  strokeWidth="29"
                  strokeDasharray="100 100"
                />
              </mask>
              <linearGradient id="ring-light" x2="35%" y2="100%">
                <stop stopColor="white" stopOpacity=".48" />
                <stop offset=".45" stopColor="white" stopOpacity="0" />
                <stop offset="1" stopColor="#47101b" stopOpacity=".09" />
              </linearGradient>
            </defs>
            <circle
              cx="60"
              cy="60"
              r="46"
              stroke="#edd9d677"
              strokeWidth="18"
            />
            <g transform="rotate(-90 60 60)" mask="url(#draw-brief)">
              {segments.map(({ heading, offset, length, color }, i) => (
                <circle
                  key={heading}
                  cx="60"
                  cy="60"
                  r="46"
                  pathLength="100"
                  strokeDashoffset={-offset}
                  strokeDasharray={length + " 100"}
                  stroke={color}
                  strokeWidth={hover === i ? 23 : 18}
                  opacity={current && hover !== i ? 0.42 : 1}
                  onMouseEnter={() => highlight(i)}
                  onMouseLeave={() => highlight(null)}
                  onClick={() => jumpTo("section-" + i)}
                />
              ))}
              <circle
                cx="60"
                cy="60"
                r="46"
                stroke="url(#ring-light)"
                strokeWidth="18"
                pointerEvents="none"
              />
            </g>
          </svg>
          <div key={hover ?? "all"}>
            <b>{current?.count ?? total}</b>
            <span>
              {current ? "of " + total : total === 1 ? "item" : "items"}
            </span>
          </div>
        </div>
        <div className="chart-key">
          {segments.map(({ heading, count, color }, i) => (
            <button
              key={heading}
              style={{ "--category": color } as CSSProperties}
              aria-controls={"section-" + i}
              onClick={() => jumpTo("section-" + i)}
              onMouseEnter={() => highlight(i)}
              onMouseLeave={() => highlight(null)}
              onFocus={() => highlight(i)}
              onBlur={() => highlight(null)}
              data-active={hover === i}
            >
              <i />
              {heading}
              <b>{count}</b>
            </button>
          ))}
        </div>
      </div>
      {answer && (
        <div className="client-answers" id="client-answers" tabIndex={-1}>
          <div className="row">
            <h3>
              <MessagesSquare />
              Client answers
            </h3>
            {answers.length > 1 && (
              <div className="answer-nav">
                <button
                  aria-label="Previous answer"
                  onClick={() =>
                    selectAnswer(
                      (answerIndex + answers.length - 1) % answers.length,
                    )
                  }
                >
                  <ChevronLeft />
                </button>
                <span>
                  {answerIndex + 1} / {answers.length}
                </span>
                <button
                  aria-label="Next answer"
                  onClick={() =>
                    selectAnswer((answerIndex + 1) % answers.length)
                  }
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div key={answer.id} className="answer-pair">
              <div>{answer.question}</div>
              <blockquote>
                <Quote />
                {answer.reply}
              </blockquote>
            </div>
          </div>
          <button className="review-answer" onClick={() => back(answer.id)}>
            Review this answer <ArrowUpRight />
          </button>
        </div>
      )}
    </section>
  );
}
