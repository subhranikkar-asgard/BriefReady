import type { Item, Kind } from "./contract";

type Answer = "Yes" | "No" | "Later";
// Suggest a constraint only when the question names one milestone and the
// answer is a single date. Keep the client's date format and never infer a year.
export function dateDecision(item: Item, raw: string) {
  if (!item.question || item.priority !== "timing") return;
  const milestones = item.question.match(
    /\b(?:launch|review|delivery|handoff|release|deadline)\b/gi,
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
