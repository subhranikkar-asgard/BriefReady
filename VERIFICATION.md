# Release verification

## Local review and handoff update

The updated production build was tested locally. The checks below are separate from the original 22 hackathon cases.

- Lint, TypeScript, all 23 automated test groups and the Next.js production build passed.
- In desktop Chrome, the local production build passed the smoke tests at 1360, 360 and 390 CSS pixels and the input and conflict tests at 360 pixels.
- The short reply tests at 1440, 360 and 390 pixels verified typed and selected replies, empty decisions, exact source preservation and clipboard equality.
- The handoff tests at 1280 and 360 pixels verified exclusion-to-work reversal, the scope warning, undo, original and subsequent replies, opt-in refresh recovery, reset, title editing, email clipboard contents, Markdown download, the alternate requests and a date reply.
- A separate run passed the simulated outage, manual review, focus and clipboard recovery checks. The local UI also processed one real Gemini response for the synthetic bakery example through the existing deployed analysis endpoint. The typed reply “Yes” produced “Implement online ordering at launch.” in both the checklist and agreed work. This was a local UI test with the deployed endpoint, not a deployment of the new build.
- Case 15 still needs physical phone and cellular verification. Browser widths simulate layouts only. See the [demo guide](DEMO.md) for the remaining check.

## Earlier release

Application commit [f431fb5](https://github.com/subhranikkar-asgard/BriefReady/commit/f431fb5bd88d5b824d6da3ab5761778a8dd4de74) · 31 December 2026 · [Public workspace](https://briefready-brown.vercel.app)

## What was run

- A fresh Windows checkout passed npm ci, npm run lint, npm run typecheck, npm test and npm run build with exit code 0. All 11 groups in the application commit passed. One additional regression group brings the repository suite to 12. The application code is unchanged by the test and documentation update.
- Local production build without credentials passed tests/smoke.mjs at 1360, 360 and 390 pixels and tests/edge.mjs at 360 pixels. Chrome ran with reduced motion for the edge cases.
- On the production alias, tests/journey.mjs completed at 11:28:41 IST. Three live requests returned 200. Desktop Chrome ran the bakery and two-date inputs. A 390 px Chrome viewport ran the unique Cedar portfolio. The bakery review, reply and two copies used one model request total. No login was required. The app adds rule-based follow-up questions after extraction.
- In that completed set of three, the two bakery tasks and one portfolio task were proposed. No unsupported work suggestions or false date conflicts were observed. The bakery was the one case taken through final copy. Both approved tasks were supported. These observations do not measure general accuracy.
- The completed set excludes earlier diagnostic attempts. One live bakery run produced a nonmatching website quote. Approval stayed blocked. Use Edit, select the full supporting clause, choose Use selection and save before approval. Two test harness errors were fixed for Windows clipboard line endings and duplicate Review controls. The earlier implementation could copy an invented statement into open questions. A failing regression motivated an evidence filter.
- tests/recovery.mjs passed at 11:29 IST on the production UI with intercepted transport and clipboard denial. It made no model calls. Unit tests simulate provider failures separately.
- No independent participants, physical phone, cellular test, measured time savings or verified event submission. The automatic checks do not establish semantic correctness of a paraphrase. Model availability and outputs vary.

## Checklist results by case

| Case | Result | Observation |
| --- | --- | --- |
| 1 | Pass in stated mode | Live bakery photo quote traced to client duty. Menu approved as work. |
| 2 | Pass in stated mode | Live ordering question ranked first. No checkout entered tasks. |
| 3 | Pass in stated mode | Live and manual checks showed two launch quotes and no deadline. |
| 4 | Pass in stated mode | Live menu-only reply excluded online ordering and left the date open. Cancel also tested separately. |
| 5 | Pass in stated mode | Unit checks kept design review and launch separate. |
| 6 | Pass in stated mode | Local unit check excluded login while keeping price viewing as work. |
| 7 | Pass in stated mode | Conditional delivery stayed open in the rule test. |
| 8 | Pass in stated mode | Absent Stripe quote blocked. A genuine unrelated quote still needs human review. |
| 9 | Pass in stated mode | Edit reset approval in reducer and browser. No stale work appeared. |
| 10 | Pass in stated mode | Vague replies blocked in reducer and manual browser checks. |
| 11 | Pass in stated mode | Repeated phrase has no automatic evidence. Explicit selection resolves it. |
| 12 | Pass in stated mode | Live 390 px portfolio kept work, photos, booking exclusion and blog separate. |
| 13 | Pass in stated mode | Mocked missing key, bad JSON, timeout, refusal and rate limit. Browser recovery with manual copy verified. |
| 14 | Pass in stated mode | Unit and browser checks covered whitespace, size, inert markup and no automatic approval. No live prompt-injection evaluation. |
| 15 | Partial | Fresh Chrome at desktop and mobile widths. Mid-request reset and clipboard denial passed with simulated transport. Physical phone and cellular checks outstanding. |
| 16 | Pass in stated mode | Reducer reversal preserved source history and produced one replacement task. |
| 17 | Pass in stated mode | Reducer ignored stale and repeated apply attempts. |
| 18 | Pass in stated mode | Emoji, repeated spaces and a newline preserved the correct source offset. |
| 19 | Pass in stated mode | School example passed locally. No held-out live evaluation claimed. |
| 20 | Pass in stated mode | Live clipboard matched preview after line-ending normalization. Repeated copy was stable. Local edit removed approval. |
| 21 | Pass in stated mode | Production Gemini returned the unique Cedar project detail in the selected evidence. |
| 22 | Pass in stated mode | Reducer ran opposite replies from one initial state. Only inclusion produced an ordering task. |
