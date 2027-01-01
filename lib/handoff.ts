import { local } from "./language";
import type { deriveBrief } from "./review";

function projectName(first?: string) {
  const subject = first?.match(
    /^(?:build|create|design|develop|make|redesign) (?:an? |the )?([^.!?;:\n]{3,52})[.!]?$/i,
  )?.[1];
  return subject
    ? subject.charAt(0).toUpperCase() + subject.slice(1)
    : "Project brief";
}

// Keep client words as literal text even if the Markdown is opened in a rich viewer.
export const literal = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .trim()
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/[\\\x60*_{}[\]()~|#!]/g, "\\$&");

export function handoff(result: ReturnType<typeof deriveBrief>, name: string) {
  const { brief, questions, sections, tasks } = result;
  const { language } = result;
  const title = name.trim() || local(projectName(tasks[0]), language);
  const onlyQuestions = sections.length === 1 && questions.length > 0;
  const intro = onlyQuestions
    ? "Thanks for sharing your request. Could you help me clarify a few details before I put together the scope?"
    : "Thanks for sharing the details. Here’s my understanding of the project so far.";
  const closing =
    language === "bn"
      ? "বিবরণ যাচাই করে আপনার মতামত দিন।"
      : language === "hi"
        ? "कृपया विवरण की जाँच कर अपनी प्रतिक्रिया दें।"
        : onlyQuestions
          ? "Thanks for your help."
          : questions.length
            ? "Could you confirm the scope and answer the open questions so I can plan the next steps?"
            : "Please confirm that this matches your expectations, or let me know what needs to change.";
  const opening =
    language === "bn"
      ? "বিষয় — " + title + "\n\nনমস্কার,\n\nপ্রকল্পের বিবরণ নিচে দেওয়া হলো।"
      : language === "hi"
        ? "विषय — " + title + "\n\nनमस्ते,\n\nपरियोजना का विवरण नीचे है।"
        : "Subject: " +
          title +
          (onlyQuestions ? " — A few questions" : " — Scope for review") +
          "\n\nHi,\n\n" +
          intro;
  const email = brief ? [opening, brief, closing].join("\n\n") : "";
  const markdown = brief
    ? [
        "# " + literal(title),
        ...sections.map(
          ([heading, rows]) =>
            "## " +
            local(heading, language) +
            "\n\n" +
            rows.map((row) => "- " + literal(row)).join("\n"),
        ),
      ].join("\n\n") + "\n"
    : "";
  return { title, email, opening, closing, markdown };
}

// Keep script marks (including vowel signs) and leave room for the mode and
// extension on filesystems with a 255-byte filename limit.
export function exportStem(title: string) {
  const slug = title.normalize("NFC").replace(/[^\p{L}\p{N}\p{M}]+/gu, "-");
  let stem = "";
  let size = 0;
  const encoder = new TextEncoder();
  for (const { segment } of new Intl.Segmenter().segment(slug)) {
    size += encoder.encode(segment).length;
    if (size > 220) break;
    stem += segment;
  }
  return stem.replace(/^-+|-+$/g, "") || "project";
}
