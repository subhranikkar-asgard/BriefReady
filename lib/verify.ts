import { Candidate, Item, Span, Kind, unresolved } from "./contract";
export const tentative =
  /\b(maybe|might|possibly|perhaps|later|if|unless|could consider|after approval|depending|tbd|unsure|not sure|let.s see|probably|potentially|undecided|optional|not decided|i don.t know)\b|\?/i;
const negative =
  /\b(no|not|never|don.t|exclude\w*|omit|skip|outside|without)\b/i;
const duty =
  /\b(i|we)(?:.ll| will| can) (?:send|supply|provide|share|give)|\b(?:client|office|team) (?:will )?(?:suppl|provid|send)/i;
export function span(
  text: string,
  start: number,
  end: number,
  sourceId = "original",
): Span {
  return { start, end, sourceId, quote: text.slice(start, end) };
}
export function locate(text: string, q: string) {
  const hits: Span[] = [];
  if (q.trim())
    for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + 1))
      hits.push(span(text, i, i + q.length));
  return hits;
}
export function clauses(text: string) {
  return Array.from(text.matchAll(/[^.!?;\n]+[.!?;]*/g), (m) =>
    span(
      text,
      m.index! + m[0].length - m[0].trimStart().length,
      m.index! + m[0].trimEnd().length,
    ),
  ).filter((s) => s.quote.trim());
}
function dates(text: string) {
  const result: { event: string; date: string; s: Span }[] = [];
  for (const c of clauses(text)) {
    const parts = Array.from(
      c.quote.matchAll(
        /\b(launch|go live|review|delivery|handoff|release|deadline)\b/gi,
      ),
    );
    parts.forEach((m, i) => {
      const a = c.start + m.index!,
        b = c.start + (parts[i + 1]?.index ?? c.quote.length);
      const s = span(text, a, b);
      const month = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
      const d = s.quote.match(
        new RegExp(
          "\\b(?:(\\d{1,2})\\s+" +
            month +
            "|" +
            month +
            "\\s+(\\d{1,2})|(\\d{4}-\\d\\d-\\d\\d))\\b",
          "i",
        ),
      );
      if (d)
        result.push({
          s,
          event: m[0].toLowerCase().replace("go live", "launch"),
          date: d[5] || (d[2] || d[3]).toLowerCase() + Number(d[1] || d[4]),
        });
    });
  }
  return result;
}
export function conflicts(text: string) {
  const ds = dates(text);
  return [...new Set(ds.map((d) => d.event))].flatMap((event) => {
    const group = ds.filter((x) => x.event === event);
    return new Set(group.map((d) => d.date)).size > 1
      ? [{ event, spans: group.map((d) => d.s) }]
      : [];
  });
}
export const touches = (a: Span, b: Span) => a.start < b.end && a.end > b.start;
export function verify(c: Candidate, text: string, evidence: Span[]) {
  if (c.kind === "missing") return ["Ask the client for this detail."];
  if (
    !evidence.length ||
    evidence.length !== c.quotes.length ||
    evidence.some(
      (e, i) =>
        e.start < 0 ||
        e.end > text.length ||
        !e.quote.trim() ||
        text.slice(e.start, e.end) !== e.quote ||
        e.quote !== c.quotes[i],
    )
  )
    return ["Select a unique supporting passage from the source."];
  if (unresolved(c.kind)) return ["Needs a client reply."];
  const context = clauses(text)
    .filter((s) => evidence.some((e) => touches(e, s)))
    .map((s) => s.quote)
    .join(" ");
  if (
    conflicts(text).some((x) =>
      x.spans.some((s) => evidence.some((e) => touches(e, s))),
    )
  )
    return ["Conflicting dates. Confirm one with the client."];
  if (
    tentative.test(context) ||
    tentative.test(c.statement) ||
    (c.kind === "constraint" && /asap|soon|urgent|tbd|\d+\/\d+/i.test(context))
  )
    return ["Tentative or conditional. Ask for confirmation."];
  if (
    c.kind !== "exclusion" &&
    negative.test(context.replace(/without signing in/gi, ""))
  )
    return ["Negative wording. Check for an exclusion."];
  if (
    c.kind === "exclusion" &&
    !negative.test(context) &&
    !/\bonly\b/i.test(context)
  )
    return ["No explicit exclusion found."];
  if (c.kind === "work" && duty.test(context))
    return ["Check whether the client owns this task."];
  return [];
}
export function make(
  c: Candidate,
  text: string,
  evidence?: Span[],
  id: string = crypto.randomUUID(),
): Item {
  const spans =
    evidence ??
    c.quotes.flatMap((q) => {
      const hits = locate(text, q);
      return hits.length === 1 ? hits : [];
    });
  return {
    ...c,
    id,
    evidence: spans,
    flags: verify(c, text, spans),
    status: "pending",
    revision: 0,
  };
}
export function prepare(text: string, models?: Candidate[]) {
  const groups = conflicts(text);
  const items = groups.map(({ event, spans }) =>
    make(
      {
        kind: "conflict",
        statement: "Conflicting " + event + " dates",
        topic: event,
        question: "Which " + event + " date should we use?",
        priority: "timing",
        quotes: spans.map((s) => s.quote),
      },
      text,
      spans,
    ),
  );
  const overlaps = (s: Span) =>
    groups.some((g) => g.spans.some((t) => touches(s, t)));
  if (models)
    return items.concat(
      models
        .map((c) => make(c, text))
        .filter((i) => !i.evidence.some(overlaps)),
    );
  for (const s of clauses(text)) {
    if (overlaps(s)) continue;
    const q = s.quote;
    function add(
      kind: Kind,
      statement = q,
      question: string | null = null,
      priority: Candidate["priority"] = "scope",
    ) {
      items.push(
        make(
          {
            kind,
            statement,
            topic: statement,
            quotes: [q],
            priority,
            question,
          },
          text,
          [s],
        ),
      );
    }
    if (tentative.test(q)) {
      const subject = q
        .replace(/^(maybe |we might |perhaps )?(add |include )?/i, "")
        .replace(/ if .*/i, "")
        .replace(/ (later|after approval|if .*)[.!?]?$/i, "")
        .replace(/[.!?]$/, "");
      const timing = /launch date|deadline/i.test(q);
      add(
        "unclear",
        subject,
        timing
          ? "What is the confirmed launch date?"
          : "Should we include " + subject + " at launch?",
        timing ? "timing" : "scope",
      );
    } else if (duty.test(q))
      add(
        "dependency",
        q.replace(/^(i|we)(?:.ll| will| can) /i, "Please "),
        null,
        "dependency",
      );
    else if (negative.test(q.replace(/without signing in/gi, "")))
      add("exclusion");
    else if (dates(q).length || /^(launch|deadline|by |budget)/i.test(q))
      add("constraint", q, null, "timing");
    else add("work", q.replace(/\bmodern\s+|\s+asap\b/gi, ""));
    if (/asap|soon/i.test(q))
      add(
        "unclear",
        "Launch date",
        "What is the target launch date?",
        "timing",
      );
    if (/\bmodern\b/i.test(q))
      add(
        "unclear",
        "Visual style",
        "Can you share a style reference?",
        "other",
      );
  }
  function missing(
    topic: string,
    question: string,
    priority: Candidate["priority"],
  ) {
    items.push(
      make(
        {
          kind: "missing",
          statement: topic,
          topic,
          question,
          priority,
          quotes: [],
        },
        text,
      ),
    );
  }
  if (/\bmenu\b/i.test(text) && !/\bprices?\b/i.test(text))
    missing("Menu prices", "Who will provide the menu prices?", "dependency");
  if (items.length && !/approv/i.test(text))
    missing("Final approval", "Who gives final approval?", "other");
  return items;
}
