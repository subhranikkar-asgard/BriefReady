# Fight Club | BriefReady implementation checklist

**Local verification** — 12 of 12 acceptance checks passed within the stated test scope. See [results, limitations and reproduction steps](FIGHT_VERIFICATION.md).

**Target** — The existing Fight Club project at https://briefready-brown.vercel.app/

## Instructions for the coding agent

Work in the connected source repository. Inspect the existing app and run its baseline checks. Implement the changes directly in priority order, then test them. If a feature already exists, verify it against the acceptance criteria and fill only the gaps. Preserve existing projects, approvals, sign-off records, exports and the Request → Review → Brief workflow.

Check an item only after its acceptance criteria pass. Record evidence beside it. If blocked, leave it unchecked, explain why and continue independent work. Keep secrets server-side. Do not publish, send messages or introduce paid services without permission.

## P0 — Make the core demo reliable

- [x] **01 · Make advanced tools easy to find.** From Review, provide clearly labeled access to Readiness, Questions, Dependencies, Risks, Versions and Export. Each destination must be reachable within two actions on desktop and mobile. Return users to their previous selection without losing edits.
  - **Verified** — Keyboard navigation opened each of the six tools from Review at 360 and 1366 px. Closing each returned to the contact form. The edited question survived navigation and reload (`fight.mjs`).
- [x] **02 · Put the next decision first.** Show the most important unresolved conflict, its source quotes and a clear action near the top of Review. Separate review progress from readiness. Clicking a blocker count must reveal the matching items. Verify keyboard access, visible focus and no horizontal overflow at 360 px.
  - **Verified** — Both quotes, conflict action, visible keyboard focus, blocker count and matching links passed at 360 px with no horizontal overflow (`fight.mjs`). Readiness and progress use separate measures (`readiness.mjs`, `progress.mjs`).
- [x] **03 · Add a reproducible contradiction demo.** Offer the bakery example below as a separate sample project without overwriting a draft. Run it through the real analysis path. Display both payment statements, ask one blocking question and show how a client reply updates the brief. Include a 60-second walkthrough in the README. Never hardcode sample results.
  - **Verified** — The bakery opened as an isolated project and preserved the previous draft. The local workflow, florist rephrase and cafe control passed. A separate real Gemini response passed the local evidence checks (`fight-live.mjs`). See the [one-minute demo](README.md#60-second-contradiction-demo).
- [x] **04 · Handle AI failures gracefully.** Test offline mode, timeout, rate limit and malformed output. Preserve the request, decisions and unsaved edits. Explain what failed, offer retry and local or manual review, and label the active mode. Prevent late or duplicate responses from overwriting newer work. Never report AI success after a failed request.
  - **Verified** — Simulated disconnect, late response, duplicate request, 429, 504, invalid JSON, retry, local and manual recovery passed (`quota.mjs`). Saved decisions and edits survived reopening (`checklist.mjs`, `fight.mjs`).

## P1 — Improve client communication and review

- [x] **05 · Add WhatsApp sharing.** Preview the client-facing brief or selected questions. Open a prefilled, correctly encoded WhatsApp draft only on user action. Leave sending to the user. Provide a copy fallback for long messages or unavailable sharing. Test line breaks, ₹, multilingual text and exclusion of private notes.
  - **Verified** — Chrome copied the selected questions and client brief. A click opened the encoded draft in an intercepted tab with line breaks, ₹, Hindi and Bengali. Long drafts copied without a link. The client preview matched the sanitized copy (`fight.mjs`). No external send.
- [x] **06 · Give client questions a dedicated workspace.** Support editing, reordering with drag and keyboard controls, filtering by blocking status and copying selected questions. Link each question to its requirement and source. Save replies, retain history and restore order and answers after reload.
  - **Verified** — Pointer reordering passed in `checklist.mjs`. Keyboard move, blocking filters, multi-select, copy, selection order, edits, source quotes and decision history after refresh passed in `fight.mjs`.
- [x] **07 · Ask specific follow-up questions.** Prioritize unresolved conflicts and missing decisions. Combine equivalent questions, avoid asking for facts already supplied and explain why each question matters internally. After a reply, update affected items only. Flag conflicting replies for review instead of silently replacing an accepted answer.
  - **Verified** — Conflict priority, style prompt deduplication, budget and launch suppression, source preservation and unrelated item identity passed in the unit tests. The reply preview flagged a conflict with approved pickup-only scope and required an explicit decision (`fight.mjs`).
- [x] **08 · Make dependencies interactive.** Extend the existing dependency view if necessary. Show which requirement depends on which, highlight affected work when one changes and flag cycles. Provide an accessible list alternative. Test A depends on B, B depends on C, then attempt C depends on A. Show the cycle or prevent it with an explanation.
  - **Verified** — The browser selected A → B → C using labeled list controls, showed two downstream items for C, flagged C → A and allowed removal. Unit tests checked transitive impact (`fight.mjs`, `fight.test.ts`).

## P2 — Add useful input and scope features

- [x] **09 · Voice input.** Start only after an explicit action. Show recording status, stop and cancel controls, and an editable transcript before analysis. Explain where audio is processed. Verify that denied permission and unsupported browsers leave text entry usable.
  - **Verified** — Simulated browser speech events exercised explicit start, recording status, stop, edit, add, cancel, permission denial and missing support. Both fallback paths kept text usable (`intake.mjs`). No live microphone recording.
- [x] **10 · PDF, DOCX and transcript import.** Support text PDFs, DOCX and plain-text meeting transcripts. Validate format and size, preview extracted content and retain page or paragraph references where available. Explain scanned, corrupt or oversized files without losing existing work. Treat imported content as untrusted data. Never send it to an AI provider without user action.
  - **Verified** — Actual browser PDF text extraction, DOCX and TXT preview, page, paragraph and line citations, image-only PDF, corrupt input, invalid extension and oversize rejection passed. No analysis requests occurred (`intake.mjs`).
- [x] **11 · Multilingual analysis.** Start with English, Bengali and Hindi, including mixed-language requests. Preserve original quotes, negation, amounts, dates and units. Let users select the output language. Verify that equivalent requests in all three languages produce consistent scope and readable exported text.
  - **Verified** — English, Hindi, Bengali and mixed input produced comparable local scope with preserved negation, amounts and dates. Unit tests covered native numerals and units. Rendered exports were checked visually, including both Indic contents pages. Live translated Gemini output remains untested.
- [x] **12 · Detect scope creep.** Compare new replies against the last approved scope. Separate additions, removals, changes and clarifications. Show affected requirements, dependencies and risks. Ask for approval before changing the baseline. Record the decision and preserve previous versions. Test adding delivery tracking after pickup-only approval. Do not invent cost or schedule figures.
  - **Verified** — Unit tests covered all four change categories and downstream impact. Chrome tested delivery tracking against approved pickup-only scope, rejection, approval, both history entries, snapshot and changed brief (`fight.mjs`). No numeric estimates were generated.

## Shared acceptance test

Run this request in the app and add automated regression coverage for the expected behavior. Keep test fixtures separate from production analysis.

> Build a modern website for our bakery ASAP. Include a contact form. Customers must pay online at checkout. Do not accept online payments. The homepage must load in under 2 seconds. Budget is ₹40,000. We also need a form for customers to contact us.

| Check | Passing result |
| --- | --- |
| Payment conflict | One blocking question cites both statements. Neither payment option enters approved scope prematurely. |
| Repeated request | One contact form requirement retains both references. |
| Ambiguity | Ask for a launch date and visual references. Do not invent either. |
| Explicit constraints | Preserve ₹40,000 and “under 2 seconds” exactly. Do not change the threshold to “2 seconds or less.” |
| Client reply | Enter “No online payments. Customers pay at pickup.” After reviewer confirmation, close the payment question, retain its history and leave unrelated decisions unchanged. |
| Export privacy | Add a private note containing INTERNAL-ONLY-123. Check that the client PDF, copied text and WhatsApp preview all exclude it. |
| Recovery | Refresh and reopen the project. Verify decisions, replies, source links and edits are intact. |

Repeat with a different business and rephrased conflict. Also test a request with no conflict to check for false alarms.

## Completion report

Run the applicable type checks, lint, unit tests, end-to-end tests and production build. Check the workflow on mobile and desktop. Open the generated PDF and inspect page breaks and text rendering. Distinguish simulated failure tests from live AI runs.

Return the updated checklist, changed files, commands and outcomes, demo instructions and any remaining blockers. For each item, report **Verified**, **Implemented but unverified** or **Blocked** with supporting evidence. Leave unverified items unchecked.
