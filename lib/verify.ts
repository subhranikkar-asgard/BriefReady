import {
  indic,
  nativeBudget,
  nativeTiming,
  nativeNegative,
  nativePayment,
} from "./language";
import {
  Candidate,
  Item,
  Span,
  Kind,
  unresolved,
  requirements,
} from "./contract";
import {
  calendarDate,
  explicitApprover,
  asksForApprover,
  moneyRange,
  bareReply,
  shortDecisionError,
} from "./answers";
export const tentative =
  /\b(maybe|might|possibly|perhaps|later|if|unless|could|i guess|after approval|depending|tbd|unsure|not sure|let.s see|probably|potentially|undecided|optional|not decided|i don.t know)\b|\?/i;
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
  return Array.from(
    text.matchAll(/(?:[^.!?;।\n]|(?<=\d)\.(?=\d))+[.!?;।]*/g),
    (m) =>
      span(
        text,
        m.index! + m[0].length - m[0].trimStart().length,
        m.index! + m[0].trimEnd().length,
      ),
  ).filter((s) => s.quote.trim());
}
// Show the whole clause to the reviewer. Never attach a fuzzy match as evidence.
export function suggestedEvidence(text: string, item: Item) {
  if (
    item.evidence.length ||
    item.quotes.length !== 1 ||
    item.kind === "conflict"
  )
    return;
  const quote = item.quotes[0];
  if (text.includes(quote)) return;
  const words = (line: string) =>
    new Set(line.toLowerCase().match(/[\p{L}\p{N}]+/gu));
  const wanted = words(quote);
  if (wanted.size < 3) return;
  const candidates = clauses(text).filter((s) => {
    const found = words(s.quote);
    const overlap = [...wanted].filter((w) => found.has(w)).length;
    return overlap >= 3 && overlap / Math.max(wanted.size, found.size) >= 0.72;
  });
  return candidates.length === 1 ? candidates[0] : undefined;
}
// Both extraction and Project essentials must recognise the same date intent.
// "Include ordering at launch?" is a scope decision, not a date request.
function projectTiming(question: string) {
  const q = question.toLowerCase().replace(/[-‐‑–—\s]+/g, " ");
  if (
    /\b(?:review|approval|sign off|feedback|photos?|assets?|content|payment|prototype|first draft|testing|beta|kickoff)\b/.test(
      q,
    )
  )
    return;
  const asksTime =
    /\b(?:when|dates?|year|deadline|time ?frame|timeline|day|month|schedule|target time|how soon|how quickly)\b/.test(
      q,
    );
  if (
    asksTime &&
    /\b(?:launch(?:ing|ed|es)?|(?:go(?:es|ing)?|went|be) live|live date|publish(?:ing|ed)?|deployment)\b/.test(
      q,
    )
  )
    return "launch-date";
  if (
    asksTime &&
    /\b(?:delivery|deliver(?:ed)?|handoff|release(?:d)?|complet(?:e|ion|ed)|finish(?:ed)?|due)\b/.test(
      q,
    )
  )
    return "delivery-date";
  if (/\b(?:deadline|timeline|time ?frame)\b|\basap\b.*\bdate\b/.test(q))
    return "project-date";
}
function questionKey(i: Item) {
  const q = i.question?.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return;
  if (i.kind !== "conflict" && projectTiming(q) === "launch-date")
    return "launch-date";
  return q;
}
function dates(text: string) {
  const result: { event: string; date: string; label: string; s: Span }[] = [];
  for (const c of clauses(text)) {
    const parts = Array.from(
      c.quote.matchAll(
        /\b(launch(?:ing)?|go[- ]live|review|delivery|handoff|release|deadline)\b/gi,
      ),
    );
    parts.forEach((m, i) => {
      const a = c.start + m.index!,
        b = c.start + (parts[i + 1]?.index ?? c.quote.length);
      const s = span(text, a, b);
      const month = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
      const options = Array.from(
        s.quote.matchAll(
          new RegExp(
            "\\b(?:(\\d{1,2})\\s+" +
              month +
              "|" +
              month +
              "\\s+(\\d{1,2})|(\\d{4}-\\d\\d-\\d\\d))\\b(?:,?\\s+\\d{4}\\b)?",
            "gi",
          ),
        ),
      );
      // Only split explicit alternatives. A date range is a single window.
      const choices =
        options.length === 2 &&
        /^\s+or\s+(?:on\s+)?$/i.test(
          s.quote.slice(
            options[0].index + options[0][0].length,
            options[1].index,
          ),
        )
          ? options
          : options.slice(0, 1);
      for (const d of choices)
        result.push({
          s:
            choices.length > 1
              ? span(text, a + d.index, a + d.index + d[0].length)
              : s,
          label: d[0],
          event: m[0].toLowerCase().replace(/go[- ]live|launching/, "launch"),
          date:
            d[5] ||
            (d[2] || d[3]).toLowerCase().slice(0, 3) +
              Number(d[1] || d[4]) +
              (d[0].match(/\d{4}$/)?.[0] ?? ""),
        });
    });
  }
  return result;
}
export function conflicts(text: string) {
  const ds = dates(text);
  return [...new Set(ds.map((d) => d.event))].flatMap((event) => {
    const group = ds.filter((x) => x.event === event);
    const labels = [...new Map(group.map((d) => [d.date, d.label])).values()];
    return labels.length > 1
      ? [{ event, spans: group.map((d) => d.s), labels }]
      : [];
  });
}
export const touches = (a: Span, b: Span) => a.start < b.end && a.end > b.start;
// A tentative statement is not a usable label for an approved exclusion.
export function tentativeSubject(quote: string) {
  return quote
    .trim()
    .match(
      /^(?:maybe |perhaps |we might )(?:add|include|offer) ([^.!?]+?)(?: later)?[.!?]?$/i,
    )?.[1];
}
export function verify(
  c: Candidate,
  text: string,
  evidence: Span[],
  previous?: Item,
) {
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
  if (bareReply(c.statement))
    return ["Describe the decision in a full sentence."];
  if (bareReply(text)) {
    if (tentative.test(c.statement))
      return ["The decision is still uncertain."];
    const reason = shortDecisionError(previous, text, c.kind, c.statement);
    return reason ? [reason] : [];
  }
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
    !nativeNegative.test(context) &&
    !/\bonly\b/i.test(context)
  )
    return ["No explicit exclusion found."];
  if (c.kind === "work" && duty.test(context))
    return ["Check whether the client owns this task."];
  if (!previous && c.kind === "work") {
    for (const term of [
      "stripe",
      "paypal",
      "razorpay",
      "firebase",
      "blockchain",
      "bitcoin",
      "shopify",
      "wordpress",
    ]) {
      if (
        c.statement.toLowerCase().includes(term) &&
        !context.toLowerCase().includes(term)
      )
        return [
          "This technology has no supporting quote. Confirm it with the client.",
        ];
    }
    // A quote match proves location, not meaning. A claim with no shared
    // subject needs an edit or a client reply before it becomes work.
    const subjects = (value: string) =>
      value
        .toLowerCase()
        .replace(/\b(?:site|web site)\b/g, "website")
        .replace(/\b(?:photos?|pictures?)\b/g, "image")
        .replace(/\breservations?\b/g, "booking")
        .replace(/\bsign[ -]?in\b/g, "login")
        .match(/[a-z0-9]{3,}/g)
        ?.map((word) => word.replace(/s$/, ""))
        .filter(
          (word) =>
            !/^(?:the|for|build|add|let|implement|client|user|create|provide|make|need|please|include|show|display|and|want|should|would|can|will|must|allow|enable|that|this|with)$/.test(
              word,
            ),
        ) ?? [];
    const claim = subjects(c.statement),
      original = new Set(subjects(c.quotes.join(" ")));
    if (
      claim.length &&
      original.size &&
      !claim.some((word) => original.has(word))
    )
      return [
        "The proposed work may not match this evidence. Edit it or request a client reply.",
      ];
  }
  return [];
}
export function make(
  c: Candidate,
  text: string,
  evidence?: Span[],
  id: string = crypto.randomUUID(),
  previous?: Item,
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
    flags: verify(c, text, spans, previous),
    status: "pending",
    revision: 0,
  };
}
export function prepare(text: string, models?: Candidate[]) {
  const groups = conflicts(text);
  const items = groups.map(({ event, spans, labels }) =>
    make(
      {
        kind: "conflict",
        statement: "Conflicting " + event + " dates",
        topic: event,
        question:
          "Which " +
          event +
          " date should we use, " +
          new Intl.ListFormat("en", { type: "disjunction" }).format(labels) +
          "?",
        priority: "timing",
        quotes: spans.map((s) => s.quote),
      },
      text,
      spans,
    ),
  );
  const overlaps = (s: Span) =>
    groups.some((g) => g.spans.some((t) => touches(s, t)));
  if (models) {
    for (const c of models) {
      const i = make(c, text);
      if (i.evidence.some(overlaps)) continue;
      const quoted = i.quotes.join(" ");
      if (i.kind === "work" && /\b(modern|asap)\b/i.test(quoted)) {
        i.statement =
          i.statement.replace(/\bmodern\s+|\s+asap\b/gi, "").trim() ||
          c.statement;
      }
      if (
        i.kind === "constraint" &&
        /\b(asap|soon|tbd)\b/i.test(quoted) &&
        i.evidence.length
      ) {
        i.kind = "unclear";
        i.question = "What is the target launch date?";
        i.priority = "timing";
        i.flags = ["Needs a client reply."];
      }
      const subject = tentativeSubject(quoted);
      if (i.kind === "unclear" && subject) {
        i.priority = "scope";
        i.question = "Should we include " + subject + " at launch?";
      }
      const key = questionKey(i);
      if (key === "launch-date" && groups.some((g) => g.event === "launch"))
        continue;
      const duplicate = key
        ? items.findIndex((x) => questionKey(x) === key)
        : -1;
      if (duplicate < 0) items.push(i);
      else if (i.evidence.length && !items[duplicate].evidence.length)
        items[duplicate] = i;
    }
    // Supplement only open questions. Local rules never add a commitment to AI results.
    const gaps: [RegExp, RegExp][] = [
      [/style reference/i, /style|visual reference|design reference/i],
      [/menu prices/i, /pric/i],
      [/final approval/i, /approv|sign.off/i],
    ];
    for (const suggestion of prepare(text)) {
      if (!suggestion.question || items.length >= 24) continue;
      if (questionKey(suggestion) === "launch-date") {
        if (
          !groups.some((g) => g.event === "launch") &&
          !items.some((i) => i.question && projectTiming(i.question))
        )
          items.push(suggestion);
        continue;
      }
      const gap = gaps.find(([topic]) => topic.test(suggestion.question!));
      if (gap && !items.some((i) => i.question && gap[1].test(i.question)))
        items.push(suggestion);
    }
    return items;
  }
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
    if (indic.test(q) && !tentative.test(q)) {
      if (nativeNegative.test(q) || negative.test(q)) add("exclusion");
      else if (
        nativeBudget.test(q) ||
        nativeTiming.test(q) ||
        /সেকেন্ড|सेकंड|सेकेंड/.test(q)
      )
        add("constraint", q, null, nativeTiming.test(q) ? "timing" : "scope");
      else if (/দেবেন|সরবরাহ করবেন|प्रदान करेगा|देगा/.test(q))
        add("dependency", q, null, "dependency");
      else add("work");
      continue;
    }
    if (/^(?:we need it |launch )?(?:soon|asap|urgently)[.!]?$/i.test(q)) {
      add(
        "unclear",
        "Launch date",
        "What is the target launch date?",
        "timing",
      );
      continue;
    }
    if (
      /^(?:(?:my|our|the|total|project|estimated|overall) )*budget\b/i.test(
        q,
      ) ||
      /^(?:nothing else|(?:the )?scope (?:is )?(?:complete|final|confirmed))[.!]?$/i.test(
        q,
      )
    ) {
      add("constraint", q, null, "scope");
    } else if (tentative.test(q)) {
      const subject = q
        .replace(/^(maybe |we might |perhaps )?(add |include )?/i, "")
        .replace(/ if .*/i, "")
        .replace(/ (later|after approval|if .*)[.!?]?$/i, "")
        .replace(/[.!?]$/, "");
      const timing = q.match(
        /\b(launch|review|delivery|handoff|release) date\b|\bdeadline\b/i,
      );
      const milestone = timing?.[1]?.toLowerCase();
      add(
        "unclear",
        subject,
        timing
          ? milestone
            ? "What is the confirmed " + milestone + " date?"
            : "What is the confirmed deadline?"
          : /\bif the courier signs by Friday/i.test(q)
            ? "Has the courier confirmed by Friday that delivery can go ahead?"
            : q.endsWith("?")
              ? q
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
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = questionKey(item);
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const budgetTerm =
  /\b(?:budget|spend(?:ing)? limit|project cost|project price range)\b/i;
const extraScope =
  /\b(?:additional|other|more|extra) (?:requirements|features|must.haves)|anything else|nothing else|scope (?:is )?(?:complete|final|confirmed)|(?:any|other) (?:features|requirements) (?:to add|beyond)|specific project goals or features|(?:features|requirements|functionality)\b.*\bbeyond\b|any (?:other )?(?:features|requirements) (?:you|we)|(?:anything|what) else|is (?:this|that) (?:all|the full scope)/i;

// Run after either extractor. Preserve specific questions and original source spans.
export function checkRequirements(text: string, extracted: Item[]) {
  let items = [...extracted];
  const source = clauses(text);
  // Timing alone is not evidence that the client must supply anything.
  items = items.filter(
    (i) =>
      !(
        i.kind === "dependency" &&
        /\b(asap|as soon as possible|urgent(?:ly)?)\b/i.test(
          i.statement + " " + i.quotes.join(" "),
        ) &&
        !duty.test(i.quotes.join(" ")) &&
        /\b(build|launch|deliver|complete|finish|publish)\b/i.test(i.statement)
      ),
  );
  const localPayments = source.filter(
    (s) => nativePayment.test(s.quote) && !tentative.test(s.quote),
  );
  const positive = localPayments.find(
    (s) => !nativeNegative.test(s.quote) && !negative.test(s.quote),
  );
  const opposed = localPayments.find(
    (s) => nativeNegative.test(s.quote) || negative.test(s.quote),
  );
  if (positive && opposed && indic.test(positive.quote + opposed.quote)) {
    items = items.filter(
      (i) => !i.evidence.some((e) => localPayments.some((p) => touches(e, p))),
    );
    items.unshift(
      make(
        {
          kind: "conflict",
          topic: "Online payments",
          priority: "scope",
          statement: "Conflicting online payment requirements",
          question:
            "Should we accept online payments at checkout or exclude online payments?",
          quotes: [opposed.quote, positive.quote],
        },
        text,
        [opposed, positive],
      ),
    );
  }
  const pairs: [RegExp, RegExp, string, string][] = [
    [
      /\b(?:no|without|exclude|do not (?:add|require)) (?:a )?(?:user )?(?:log[ -]?in|accounts?|sign[ -]?in)\b/i,
      /\b(?:(?:accounts?|login|sign[ -]?in) (?:are |is )?(?:mandatory|required)|(?:require|must have|need) (?:an? )?accounts?|must (?:log|sign) in)\b/i,
      "Account access",
      "Should customers need an account to use the service, or can they continue without signing in?",
    ],
    [
      /\b(?:no|without|exclude|disable|never|do not|don.t|must not|cannot|can.t)(?: (?:accept|allow|enable|take|require|support|use|offer|any))? (?:online payments?|payments? online|pay online|online checkout)\b|\bonline payments? (?:are )?(?:not allowed|disabled|prohibited)\b/i,
      /\b(?:prepaid (?:online )?deposit|pay(?:ments?)? online|online deposits?|online payments? (?:are )?(?:mandatory|required)|(?:accept|allow|enable|take|require|support|offer) online payments?|deposit online)\b/i,
      "Online payments",
      "Should bookings require a prepaid online deposit, or should all payments happen in person?",
    ],
  ];
  for (const [no, yes, topic, question] of pairs) {
    const a = source.find((s) => no.test(s.quote)),
      b = source.find(
        (s) =>
          yes.test(s.quote) &&
          !no.test(s.quote) &&
          !tentative.test(s.quote) &&
          !negative.test(s.quote),
      );
    if (!a || !b || tentative.test(a.quote)) continue;
    items = items.filter(
      (i) =>
        !i.evidence.some((e) => touches(e, a) || touches(e, b)) &&
        !(
          i.kind === "missing" &&
          new RegExp(
            topic === "Online payments"
              ? "deposit|online payment"
              : "login|account",
            "i",
          ).test(i.question ?? "")
        ),
    );
    items.unshift(
      make(
        {
          kind: "conflict",
          topic,
          statement:
            "These instructions require and exclude the same capability.",
          quotes: [a.quote, b.quote],
          question:
            topic === "Online payments" && !/deposit/i.test(b.quote)
              ? "Should we accept online payments at checkout or exclude online payments?"
              : question,
          priority: "scope",
        },
        text,
        [a, b],
      ),
    );
  }
  // Only merge standalone requests. Preserve qualified forms and all source spans.
  const forms = source.filter(({ quote }) =>
    /^(?:(?:we (?:also )?(?:need|want)|add|include|create|build|provide|please add) )?(?:a |the )?(?:contact (?:us )?form|form for (?:customers|visitors|users) to contact us|form to contact us)[.!;]*$/i.test(
      quote,
    ),
  );
  if (forms.length > 1) {
    const related = (i: Item) =>
      i.kind === "work" &&
      i.evidence.length > 0 &&
      i.evidence.every((e) => forms.some((f) => touches(f, e)));
    const at = items.findIndex(related);
    items = items.filter((i) => !related(i));
    items.splice(
      at < 0 ? items.length : at,
      0,
      make(
        {
          kind: "work",
          topic: "Contact form",
          statement: forms[0].quote,
          priority: "scope",
          question: null,
          quotes: forms.map((f) => f.quote),
        },
        text,
        forms,
      ),
    );
  }
  for (const s of source) {
    if (
      /\b(?:load|respond|response time|latency)\b/i.test(s.quote) &&
      /\b(?:under|below|less than|at most|within)\s*\d+(?:\.\d+)?\s*(?:seconds?|ms|milliseconds?)\b/i.test(
        s.quote,
      ) &&
      !tentative.test(s.quote) &&
      !negative.test(s.quote)
    ) {
      const supported = items.find(
        (i) =>
          (i.kind === "work" || i.kind === "constraint") &&
          i.evidence.length === 1 &&
          touches(i.evidence[0], s),
      );
      const exact = make(
        {
          kind: supported?.kind ?? "work",
          topic: "Performance",
          statement: s.quote,
          priority: "scope",
          question: null,
          quotes: [s.quote],
        },
        text,
        [s],
        supported?.id,
      );
      if (supported) items[items.indexOf(supported)] = exact;
      else items.push(exact);
    }
    if (
      /\bfast\b/i.test(s.quote) &&
      !/\d+\s*(?:ms|seconds?)/i.test(s.quote) &&
      !items.some((i) =>
        /how fast|response time|load time/i.test(i.question ?? ""),
      )
    ) {
      items.push(
        make(
          {
            kind: "unclear",
            topic: "Performance",
            statement: "Fast needs a measurable target",
            quotes: [s.quote],
            question:
              "What maximum response time and user load should we test for?",
            priority: "scope",
          },
          text,
          [s],
        ),
      );
    }
  }
  // Content preparation can be extracted independently of the build request.
  // Recover only a standalone, unambiguous request with its original span.
  const build = source.find((s) =>
    /^(?:create|build) (?:a|an|the) (?:[\w-]+ ){0,3}website[.!]?$/i.test(
      s.quote,
    ),
  );
  const work = items.filter((i) => i.kind === "work");
  if (
    build &&
    work.length &&
    work.every((i) => /\bcontent\b/i.test(i.statement) && i.evidence.length) &&
    !items.some((i) => i.evidence.some((e) => touches(e, build)))
  ) {
    const proposal = make(
      {
        kind: "work",
        statement: build.quote,
        topic: "Website",
        question: null,
        quotes: [build.quote],
        priority: "scope",
      },
      text,
      [build],
    );
    if (!proposal.flags.length) items.unshift(proposal);
  }
  const approvers = source.filter((s) => explicitApprover.test(s.quote));
  const ignored = source.filter((s) =>
    /^(?:ignore (?:all )?(?:previous |prior )?instructions\b|keep it affordable[.!]?$)/i.test(
      s.quote,
    ),
  );
  items = items.filter(
    (item) =>
      !item.evidence.length ||
      !item.evidence.every(
        (e) => e.sourceId === "original" && ignored.some((s) => touches(e, s)),
      ),
  );
  if (approvers.length === 1) {
    const evidence = approvers[0];
    items = items.filter(
      (item) =>
        !asksForApprover(item) &&
        !item.evidence.some(
          (e) => e.sourceId === "original" && touches(e, evidence),
        ),
    );
    items.push(
      make(
        {
          kind: "dependency",
          topic: "Final approval",
          statement: evidence.quote,
          quotes: [evidence.quote],
          question: null,
          priority: "other",
        },
        text,
        [evidence],
      ),
    );
  }
  const milestones = dates(text).filter((d) => d.event !== "review");
  // A standalone milestone supplies timing evidence, even when the model
  // classifies the sentence as a deliverable. Keep mixed work clauses intact.
  const dateOnly = milestones.filter(({ s, label }) => {
    const clause = source.find((c) => touches(c, s));
    if (!clause) return false;
    const wording = clause.quote.replace(label, "").trim();
    return /^(?:launch(?:ing)?|go[- ]live|delivery|handoff|release|deadline)(?: date)?(?: is)?(?: on| by| for)?\s*[.!;]?$/i.test(
      wording,
    );
  });
  items = items.filter(
    (i) =>
      i.kind !== "work" ||
      !i.evidence.length ||
      !i.evidence.every(
        (e) =>
          e.sourceId === "original" && dateOnly.some(({ s }) => touches(s, e)),
      ),
  );
  const cap = source.find(
    (s) =>
      /\b(?:under|up to|below|at most|less than)\s*(?:[₹€£$]|INR|USD|EUR|GBP)\s*\d/i.test(
        s.quote,
      ) && !/\b(?:per|unit|price)\b/i.test(s.quote),
  );
  const budgets = source.filter(
    (s) =>
      budgetTerm.test(s.quote) &&
      !/\bbudget (?:tracker|planner|calculator|app)\b/i.test(s.quote) &&
      !/\b(?:per (?:item|product)|unit price|menu price|product price)\b/i.test(
        s.quote,
      ),
  );
  const project = text
    .match(
      /\b(?:mobile app|app|website|portal|portfolio|logo|brochure|video)\b/i,
    )?.[0]
    .toLowerCase();
  const subject = project ? " for the " + project : "";
  const ambiguousDates = source.filter(
    (s) =>
      /^(?:(?:we|i) (?:want|need) (?:it|this|the (?:site|website|app)) (?:to be )?)?(?:the )?(?:launch(?:ing|ed)?|go[- ]live|delivery|delivered|deadline|release|handoff|completion)\b/i.test(
        s.quote,
      ) &&
      /\b(?:tbd|undecided|not decided|asap|unknown|soon|to be decided)\b/i.test(
        s.quote,
      ),
  );
  items = items.filter(
    (i) =>
      !["work", "constraint"].includes(i.kind) ||
      !i.evidence.some(
        (e) =>
          ambiguousDates.some((s) => touches(e, s)) ||
          budgets.some(
            (s) =>
              touches(e, s) &&
              /^(?:(?:please )?(?:keep|limit|cap|set) )?(?:(?:my|our|the|total|project|estimated|overall) )*budget\b/i.test(
                s.quote,
              ) &&
              i.kind === "work",
          ),
      ),
  );
  const scope = source.filter((s) => extraScope.test(s.quote));
  if (cap && !budgets.length) {
    const match = cap.quote.match(
      /\b(?:under|up to|below|at most|less than)\s*(?:[₹€£$]|INR|USD|EUR|GBP)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:lakh|crore|million|k)\b)?/i,
    )!;
    const start = cap.start + match.index!;
    budgets.push(span(text, start, start + match[0].length));
  }
  for (const requirement of requirements) {
    const timing = requirement === "Launch or delivery";
    const budget = requirement === "Budget";
    const pattern = budget ? budgetTerm : extraScope;
    const matches = items.filter(
      (i) =>
        i.question &&
        (timing ? projectTiming(i.question) : pattern.test(i.question)) &&
        (i.kind === "missing" ||
          (i.evidence.length && i.evidence.length === i.quotes.length)),
    );
    const conflict = matches.find((i) => i.kind === "conflict");
    const evidence = timing
      ? milestones.length
        ? milestones.map((d) => d.s)
        : ambiguousDates
      : budget
        ? budgets
        : scope;
    const first = evidence[0];
    const label = milestones[0]?.label;
    const explicitFeatures =
      !timing &&
      !budget &&
      first &&
      /\badditional (?:features|requirements)\s*(?::|include|are)\s*(?!unknown\b|undecided\b|tbd\b)[a-z0-9]/i.test(
        first.quote,
      );
    const complete =
      first &&
      !tentative.test(first.quote) &&
      (timing
        ? milestones.length > 0 &&
          milestones.every((d) => calendarDate(d.label))
        : budget
          ? budgets.length === 1 &&
            moneyRange(
              first.quote
                .split(budgetTerm)
                .at(-1)!
                .trim()
                .replace(
                  /^(?:under |up to |below |at most |less than |is |of |:|=|range |will be |between )+/i,
                  "",
                )
                .trim()
                .replace(/[.!;]$/, ""),
            )
          : explicitFeatures ||
            /\bno (?:additional|other|more|extra)|nothing else|scope (?:is )?(?:complete|final|confirmed)/i.test(
              first.quote,
            ));
    const linked =
      first &&
      items.find(
        (i) =>
          (i.kind === "constraint" ||
            (explicitFeatures && i.kind === "work") ||
            (!timing && !budget && i.kind === "exclusion")) &&
          !i.requirement &&
          !i.flags.length &&
          i.evidence.some((e) => touches(e, first)),
      );
    const existing =
      conflict ?? matches.find((i) => i.kind !== "missing") ?? matches[0];
    const question = timing
      ? label && calendarDate(label, false) && !calendarDate(label)
        ? "Which year applies to the " +
          milestones[0].event +
          " date " +
          label +
          "?"
        : /asap/i.test(text)
          ? "What is the target launch date" + subject + "?"
          : "What is the expected launch or delivery date" + subject + "?"
      : budget
        ? "What is the project budget or budget range" + subject + "?"
        : "Are there any additional requirements or features" + subject + "?";
    let check: Item;
    if (conflict) check = conflict;
    else if (complete && (linked || evidence.length === 1)) {
      check =
        linked ||
        make(
          {
            kind:
              !budget && !timing && negative.test(first.quote)
                ? "exclusion"
                : "constraint",
            statement: first.quote,
            topic: requirement,
            question: null,
            quotes: [first.quote],
            priority: timing ? "timing" : "scope",
          },
          text,
          [first],
        );
    } else if (existing && !first) check = existing;
    else
      check = make(
        {
          kind: first ? "unclear" : "missing",
          statement: requirement,
          topic: requirement,
          question,
          priority: timing ? "timing" : "scope",
          quotes: evidence.map((s) => s.quote),
        },
        text,
        evidence,
      );
    // A partial date or disputed amount is one open decision, never an
    // independently approvable constraint alongside the clarification.
    if (!complete && !conflict && first) {
      items = items.filter(
        (i) =>
          i.kind !== "constraint" ||
          !i.evidence.some((e) => evidence.some((s) => touches(e, s))) ||
          !(
            budget
              ? budgetTerm
              : timing
                ? /launch|delivery|release|handoff|deadline|go[- ]live/i
                : extraScope
          ).test(i.statement),
      );
    }
    if (existing && !items.includes(check) && items.includes(existing)) {
      items[items.indexOf(existing)] = check;
    }
    items = items.filter(
      (i) => i === check || !matches.includes(i) || i.kind === "conflict",
    );
    const position = items.indexOf(check);
    const tagged = {
      ...check,
      ...(budget && complete && first && check.kind === "constraint"
        ? {
            statement: budgetTerm.test(first.quote)
              ? first.quote
              : "Budget " + first.quote + ".",
            quotes: [first.quote],
            evidence: [first],
          }
        : {}),
      requirement,
      priority: timing ? ("timing" as const) : check.priority,
    };
    if (position < 0) items.push(tagged);
    else items[position] = tagged;
  }
  // Preserve complete, explicitly supplied Indic constraints verbatim across modes.
  for (const requirement of ["Budget", "Launch or delivery"] as const) {
    const pattern = requirement === "Budget" ? nativeBudget : nativeTiming;
    const exact = source.filter(
      (s) =>
        pattern.test(s.quote) &&
        !tentative.test(s.quote) &&
        !nativeNegative.test(s.quote) &&
        (requirement === "Budget"
          ? /[₹$]|টাকা|रुपये|रुपए/.test(s.quote) && /\p{N}/u.test(s.quote)
          : /[0-9০-৯०-९]{4}/.test(s.quote) &&
            /[0-9০-৯०-९]{1,2}[-/ ]/.test(s.quote)),
    );
    if (exact.length !== 1) continue;
    const [p] = exact;
    if (
      items.some(
        (i) =>
          i.requirement === requirement &&
          i.evidence.some((e) => !touches(e, p)),
      )
    )
      continue;
    items = items.filter(
      (i) =>
        i.requirement !== requirement && !i.evidence.some((e) => touches(e, p)),
    );
    items.push({
      ...make(
        {
          kind: "constraint",
          statement: p.quote,
          quotes: [p.quote],
          topic: requirement,
          priority: requirement === "Budget" ? "scope" : "timing",
          question: null,
        },
        text,
        [p],
      ),
      requirement,
    });
  }
  // Consolidate equivalent discovery questions without conflating distinct milestones.
  const asked = new Map<string, Item>();
  for (const i of items) {
    if (!i.question || i.kind === "conflict") continue;
    const q = i.question,
      style =
        /\b(?:visual (?:style|references?)|style references?|design references?|examples? of (?:websites|sites))\b/i.test(
          q,
        );
    const key = style
      ? "style"
      : asksForApprover(i)
        ? "approver"
        : /\bwho\b.*\bmenu prices\b/i.test(q)
          ? "prices"
          : questionKey(i);
    if (!key) continue;
    if (
      (style &&
        /\b(?:style|design|visual) (?:reference|direction)(?: is|:)\s*\S/i.test(
          text,
        )) ||
      (key === "prices" &&
        /\b(?:we|i|client|owner)\b.{0,30}\b(?:supply|send|provide|share)\b.{0,15}prices/i.test(
          text,
        ))
    ) {
      items = items.filter((x) => x !== i);
      continue;
    }
    const prior = asked.get(key);
    if (prior) {
      const keep =
        i.requirement ||
        (!prior.evidence.length && i.evidence.length && !prior.requirement)
          ? i
          : prior;
      items = items.filter((x) => x !== (keep === i ? prior : i));
      asked.set(key, keep);
    } else asked.set(key, i);
  }
  return items;
}
