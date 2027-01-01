import type { Item, Kind } from "./contract";

export const explicitApprover =
  /^[\p{L}][\p{L} .’'-]{0,80} will (?:give|provide) (?:the )?final approval[.!]?$/iu;

export function asksForApprover(item: Item) {
  const q = item.question?.trim() ?? "";
  return (
    /^(?:who\b|which (?:person|individual|team|stakeholder)\b)/i.test(q) &&
    /\b(?:final (?:approval|authority|approver|decision|say)|sign[ -]?off|signs off|approv(?:es?|er) (?:the )?(?:project|site|website|portal|launch|final \w+))\b/i.test(
      q,
    )
  );
}

// A role typed in the client's voice must still make sense to a third reader.
export function approvalDecision(item: Item, reply: string) {
  if (!asksForApprover(item) || bareReply(reply)) return;
  const person = reply.trim().replace(/[.!]+$/, "");
  if (/^(?:i|me|myself|i will|i do|we|us|we will)$/i.test(person))
    return "The client gives final approval.";
  const role = person.match(
    /^(?:my|our) ((?:(?:managing|executive|creative|project|school|team|finance|operations|senior) )?(?:director|manager|principal|head|lead|supervisor|boss|owner|president|chairperson|dean|CEO|CTO|CFO))(?: will)?$/i,
  );
  if (role) {
    const name = /^C[ETF]O$/i.test(role[1])
      ? role[1].toUpperCase()
      : role[1].toLowerCase();
    return "The client’s " + name + " gives final approval.";
  }
  if (
    /\b(?:approv\w*|signs? off|authority|decision|will|can|must|should|would|has|is|cannot)\b/i.test(
      person,
    )
  )
    return;
  if (/^[\p{L}][\p{L} .’'-]{0,64}$/u.test(person))
    return "Final approver — " + person;
}

// Add context to a verbatim fragment in both existing drafts and new previews.
export function contextualLine(origin: Item, reply: string, statement: string) {
  const question = origin.question?.trim();
  if (!question || statement.trim() !== reply.trim()) return statement;
  const approval = approvalDecision(origin, reply);
  if (approval) return approval;
  const date = dateDecision(origin, reply);
  if (date) return date;
  if (
    (origin.kind === "missing" ||
      (origin.evidence.length &&
        origin.evidence.length === origin.quotes.length)) &&
    !scopeOptions(origin).length &&
    !/\b(?:will|must|shall|should|provides?|approves?|signs off|launch on)\s+\S/i.test(
      statement,
    )
  )
    return question + " — " + statement;
  return statement;
}

type Answer = "Yes" | "No" | "Later";
// Suggest a constraint only when the question names one milestone and the
// answer is a single date. Keep the client's date format and never infer a year.
export function dateDecision(item: Item, raw: string) {
  if (
    !item.question ||
    (item.priority !== "timing" && item.requirement !== "Launch or delivery")
  )
    return;
  const milestones = item.question.match(
    /\b(?:launch|review|delivery|handoff|release|deadline)\b/gi,
  );
  const year = item.question.match(
    /^Which year applies to the (launch|delivery|handoff|release|deadline) date (.+)\?$/i,
  );
  if (
    year &&
    /^\d{4}$/.test(raw.trim()) &&
    calendarDate(year[2] + " " + raw.trim())
  )
    return (
      year[1][0].toUpperCase() +
      year[1].slice(1) +
      " on " +
      year[2] +
      " " +
      raw.trim() +
      "."
    );
  const generic = /launch or delivery date/i.test(item.question);
  if (
    !generic &&
    milestones?.length !== 1 &&
    !(item.requirement === "Launch or delivery" && !milestones)
  )
    return;
  const date = raw
    .trim()
    .replace(/\.$/, "")
    .replace(
      /^(?:launch|delivery|deadline|release|handoff)(?: date)? (?:is |on |by )?/i,
      "",
    );
  if (!calendarDate(date, item.kind !== "conflict")) return;
  const explicit = raw
    .trim()
    .match(/^(launch|delivery|deadline|handoff|release)\b/i)?.[1]
    .toLowerCase();
  const milestone =
    explicit ??
    (generic ? "launch" : (milestones?.[0].toLowerCase() ?? "delivery"));
  return milestone[0].toUpperCase() + milestone.slice(1) + " on " + date + ".";
}
export type Option = {
  reply: Answer;
  kind: "work" | "exclusion";
  statement: string;
};

export function shortAnswer(raw: string): Answer | undefined {
  const word = raw
    .trim()
    .replace(/[.!]+$/, "")
    .replace(/,?\s+please$/i, "")
    .trim()
    .toLowerCase();
  if (["yes", "yep", "yeah"].includes(word)) return "Yes";
  if (["no", "nope"].includes(word)) return "No";
  if (word === "later") return "Later";
}

export function bareReply(text: string) {
  return (
    !!shortAnswer(text) ||
    !/\p{L}|\p{N}/u.test(text) ||
    /^(?:yes|no|later|sure|ok(?:ay)?|y|n|yes or no|absolutely|agreed|approved|confirmed|fine|sounds good|go ahead|please do|do it|not now|definitely|of course|correct|not yet|for sure|alright|no thanks|yes thanks|yes please|no please|yes go ahead)$/i.test(
      text.replace(/[^\p{L}\p{N}]+/gu, " ").trim(),
    )
  );
}

// Short replies have meaning only with a single, positively worded scope question.
export function scopeOptions(item?: Item): Option[] {
  if (
    !item?.question ||
    item.kind !== "unclear" ||
    !item.evidence.length ||
    item.evidence.length !== item.quotes.length
  )
    return [];
  const question = item.question.trim();
  const match = question.match(
    /^(?:should we|(?:do you want|would you like) us to) (?:include|add|build|implement|offer|enable) (.+?)\?$/i,
  );
  const passive = question.match(
    /^should (.+?) be (?:included|added|implemented|available)( (?:at|for|on|in)(?: the)?(?: initial)? launch)?\?$/i,
  );
  const label = passive ? passive[1] + (passive[2] ?? "") : match?.[1];
  if (
    !label ||
    label.length > 120 ||
    /[?;,:]|\b(?:not|no|never|exclude|remove|omit|skip|avoid|without|or|instead|if|unless|depending|later|after|before|defer|whether|delay|wait|postpone|disable|either|choose|don't|don’t|maybe|might|possibly|perhaps|could|should|would|can|will|when|which|who|what|how)\b/i.test(
      label,
    )
  )
    return [];
  const launch = / (?:at|for|on|in)(?: the)?(?: initial)? launch$/i.test(label);
  const feature = label
    .replace(/ (?:at|for|on|in)(?: the)?(?: initial)? launch$/i, "")
    .trim();
  if (
    !feature ||
    /^(?:it|that|this|them|these|those|anything|something)$/i.test(feature)
  )
    return [];
  return [
    {
      reply: "Yes",
      kind: "work",
      statement: "Implement " + feature + (launch ? " at launch." : "."),
    },
    {
      reply: "No",
      kind: "exclusion",
      statement:
        "Exclude " + feature + (launch ? " from launch." : " from scope."),
    },
    {
      reply: "Later",
      kind: "exclusion",
      statement: "Defer " + feature + " to a future phase.",
    },
  ];
}
export function suggestion(options: Option[], reply: string) {
  const answer = shortAnswer(reply);
  return answer && options.find((o) => o.reply === answer);
}

export function shortDecisionError(
  item: Item | undefined,
  reply: string,
  kind: Kind,
  statement: string,
) {
  if (
    item?.requirement === "Additional requirements" &&
    shortAnswer(reply) === "No" &&
    kind === "constraint" &&
    /^no additional requirements\b/i.test(statement)
  )
    return;
  const choice = suggestion(scopeOptions(item), reply);
  if (!choice)
    return "This answer needs more detail. Ask the client to clarify.";
  if (choice.kind !== kind)
    return "The decision does not match the client’s answer.";
  if (!/\p{L}\S*\s+\S*\p{L}/u.test(statement))
    return "Describe the action and the feature it affects.";
  if (
    choice.reply === "Yes" &&
    /\b(no|not|never|exclude\w*|defer\w*|omit|skip|without|remove|postpone)\b/i.test(
      statement,
    )
  )
    return "Describe the work to include.";
  if (
    choice.reply !== "Yes" &&
    !/\b(no|not|exclude\w*|defer\w*|omit|skip|outside|without|postpone\w*|out of scope)\b/i.test(
      statement,
    )
  )
    return "Describe what stays out of scope.";
  if (
    choice.reply === "Later" &&
    !/\b(defer\w*|postpone\w*|future|next phase)\b/i.test(statement)
  )
    return "Describe what moves to a future phase.";
}

export function calendarDate(value: string, requireYear = true) {
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const named = value.match(
    /^(?:(\d{1,2}) ([a-z]+)|([a-z]+) (\d{1,2}))(?:,? (\d{4}))?$/i,
  );
  if (!iso && !named) return false;
  const year = iso?.[1] ?? named?.[5];
  if (!year && requireYear) return false;
  const months =
    "january february march april may june july august september october november december".split(
      " ",
    );
  const name = (named?.[2] || named?.[3] || "").toLowerCase();
  const month = iso
    ? Number(iso[2]) - 1
    : months.findIndex(
        (m) =>
          m === name ||
          m.slice(0, 3) === name ||
          (m === "september" && name === "sept"),
      );
  const day = Number(iso?.[3] || named?.[1] || named?.[4]);
  const date = new Date(Date.UTC(Number(year ?? 2000), month, day));
  return (
    month >= 0 &&
    month < 12 &&
    date.getUTCMonth() === month &&
    date.getUTCDate() === day
  );
}

export function moneyRange(value: string) {
  const amount =
    "(?:\\d{1,3}(?:,\\d{2})*,\\d{3}|\\d+)(?:\\.\\d{1,2})?(?:\\s*(?:lakhs?|crores?|million|[kKmM]))?";
  const currency = "(?:[₹$£€]|INR|USD|GBP|EUR|Rs\\.?)";
  return (
    new RegExp(
      "^" +
        currency +
        "\\s*" +
        amount +
        "(?:\\s*(?:[-–—]|to)\\s*" +
        currency +
        "?\\s*" +
        amount +
        ")?$",
      "i",
    ).test(value) ||
    new RegExp(
      "^" +
        amount +
        "(?:\\s*(?:[-–—]|to)\\s*" +
        amount +
        ")?\\s*(?:INR|USD|GBP|EUR|rupees|dollars)$",
      "i",
    ).test(value)
  );
}

type ReplySuggestion = {
  kind: Kind;
  statement: string;
  issue?: string;
  features?: string[];
  policy?: string;
};

export function replySuggestion(
  item: Item,
  raw: string,
): ReplySuggestion | undefined {
  const reply = raw.trim().replace(/[.!]+$/, "");
  const question = item.question ?? "";
  if (!reply) return;
  if (
    item.topic === "Online payments" &&
    /no online payments?\b/i.test(reply)
  ) {
    const policy = reply
      .replace(/\bno online payments?[.!]?/i, "")
      .trim()
      .replace(/[.!]+$/, "");
    if (/^(?:take|collect) deposits? at the restaurant$/i.test(policy))
      return {
        kind: "exclusion",
        statement: "No online payments.",
        policy: "Deposits are taken at the restaurant.",
      };
    if (/^customers pay at pickup$/i.test(policy))
      return {
        kind: "exclusion",
        statement: "No online payments.",
        policy: "Customers pay at pickup.",
      };
    if (/\bdeposits?\b/i.test(policy))
      return {
        kind: "unclear",
        statement: "",
        issue:
          "Confirm where deposits are taken and whether online payments are excluded.",
      };
  }
  if (item.topic === "Online payments" && /no online payments?/i.test(reply))
    return {
      kind: "exclusion",
      statement: /^no online payments?\b/i.test(reply)
        ? raw.trim()
        : "No online payments. " +
          raw
            .trim()
            .replace(/no online payments?[.!]?/i, "")
            .trim(),
    };
  if (!item.question && /^(?:add|include|implement|build)\s/i.test(reply))
    return { kind: "work", statement: raw.trim() };
  const clarify = (issue: string): ReplySuggestion => ({
    kind: "unclear",
    statement: "",
    issue,
  });
  if (
    /\b(?:not (?:yet )?decided|undecided|tbd|not sure|to be decided|don't know)\b/i.test(
      reply,
    )
  )
    return clarify("Ask for a specific answer when the client has decided.");
  if (
    item.requirement === "Budget" ||
    (!item.requirement && /^(?:what|how much).*\bbudget\b/i.test(question))
  ) {
    const amount = reply.replace(
      /^(?:(?:my|our|the|project) )*budget(?: is| of|:)?\s*/i,
      "",
    );
    if (!moneyRange(amount))
      return clarify("Ask for a budget or range including the currency.");
    return {
      kind: "constraint",
      statement: "Project budget is " + amount + ".",
    };
  }
  if (
    item.requirement === "Launch or delivery" &&
    question &&
    !dateDecision(item, raw)
  )
    return clarify("Ask for a valid calendar date including the year.");
  if (
    /\bwho\b.*\bmenu prices\b/i.test(question) &&
    /^you (?:need to |will )?prepare (?:them|the menu prices)$/i.test(reply)
  )
    return { kind: "work", statement: "Prepare the menu prices." };
  if (
    /\bwho\b.*\bmenu prices\b/i.test(question) &&
    /^(?:i|we) will$/i.test(reply)
  )
    return {
      kind: "dependency",
      statement: "The client will provide the menu prices.",
    };
  if (
    /\b(?:style|design|visual) (?:reference|preference)/i.test(question) &&
    !bareReply(reply)
  )
    return {
      kind: "constraint",
      statement: "Design preference — " + reply + ".",
    };
  if (item.requirement !== "Additional requirements") return;
  const short = shortAnswer(reply);
  if (short === "No")
    return {
      kind: "constraint",
      statement: "No additional requirements identified at this stage.",
    };
  if (short === "Yes")
    return clarify("Ask the client to specify the additional requirements.");
  if (/^(?:add|include|implement|build) /i.test(reply)) {
    const features = reply
      .replace(/^(?:add|include|implement|build) /i, "")
      .split(/\s*(?:,|;)\s*|\s+and\s+/i)
      .map((part) =>
        part.replace(/^(?:and )?(?:add|include|implement|build) /i, "").trim(),
      )
      .filter(Boolean);
    if (features.length)
      return {
        kind: "work",
        statement: reply + ".",
        features: features.map((feature) => "Add " + feature + "."),
      };
  }
}
