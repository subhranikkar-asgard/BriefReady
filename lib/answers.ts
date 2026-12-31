import type { Item, Kind } from "./contract";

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
  if (!item.question || item.priority !== "timing") return;
  const milestones = item.question.match(
    /\b(?:launch|review|delivery|handoff|release|deadline)\b/gi,
  );
  const year = item.question.match(
    /^Which year applies to the (launch|delivery|handoff|release|deadline) date (.+)\?$/i,
  );
  if (year && /^\d{4}$/.test(raw.trim()))
    return (
      year[1][0].toUpperCase() +
      year[1].slice(1) +
      " on " +
      year[2] +
      " " +
      raw.trim() +
      "."
    );
  if (milestones?.length !== 1) return;
  const date = raw.trim().replace(/\.$/, "");
  const month =
    "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
  const day = "(?:0?[1-9]|[12][0-9]|3[01])";
  if (
    !new RegExp(
      "^(?:" +
        day +
        " " +
        month +
        "|" +
        month +
        " " +
        day +
        ")(?:,? [0-9]{4})?$",
      "i",
    ).test(date)
  )
    return;
  const milestone = milestones[0].toLowerCase();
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
