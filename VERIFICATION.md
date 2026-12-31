# Release verification

## Project essentials · 31 December 2026

Local branch `feature/requirement-checks`, based on `37f6b87`. The comparison uses the team's shared build checklist, especially steps 7–21 and 28. The exact Round 1 submission was unavailable.

| Planned behaviour | Where to check | Evidence and limits |
| --- | --- | --- |
| Trace decisions to exact source text | Review → select a quote → Return to decision | `tests/essentials.mjs` checks mobile navigation. Exact matches still need a human interpretation. |
| Keep incompatible dates open | Analyse “Launch on 3 May. Launch on 8 May.” | `tests/smoke.mjs` selects the second quote. `tests/requirements.test.ts` checks one conflict. |
| Apply a menu-only reply to one decision | Bakery → online ordering → Add reply → Preview change | `tests/smoke.mjs` checks the exclusion, menu task and remaining date question. |
| Generalise to another domain | More examples → School portal or Photography portfolio | `tests/context.mjs` and `tests/handoff.mjs` cover local examples. A fresh live run on this revision is pending. |
| Require approval before adding work | Review → Approve → View brief | `lib/review.ts` derives tasks from approved work with valid evidence. Rejecting a suggestion creates no exclusion. |
| Provide a model path with recovery | Request → Gemini, local rules or manual review | The first implementation used OpenAI. Commit `8d3037c` switched to Gemini. The team's reason is undocumented. `tests/quota.mjs` intercepts requests locally with synthetic responses. |
| Copy a client summary and private tasks | Brief → Copy brief or Copy tasks | Both use the reviewed state. The new reviewer choices appear under Constraints. |

### Local extraction sample

Run `node --import tsx tests/extraction.mjs` for the 12 labelled inputs, expected and observed suggestion kinds, and open categories. B means budget, D means launch or delivery, S means additional scope. The local run matched all 12 expected sequences of non-missing item kinds and category sets. Across 12 inputs there were 0 missed essential questions, 0 quote-offset mismatches and 0 tasks before approval. This checks structure and source alignment. It does not measure paraphrase quality or reviewer accuracy. The separate Gemini run below used the public analysis endpoint and this branch’s local requirement checks.

### Live Gemini and simulated mobile checks

A 390-pixel Chrome session sent a fresh synthetic bakery request to the deployed analysis endpoint. An initial direct request returned 503. The browser run returned 200 with the unique project identifier. The local review kept ₹25,000 out of the follow-up list, asked which year applied to 15 February and asked about additional scope. This exercised the deployed provider route with the local UI.

The first 12-case run produced 7 usable responses, 2 unavailable responses (503), 2 invalid outputs (502) and 1 rate limit (429). All 7 usable results matched the expected open categories, with 0 pre-approval tasks and 0 mismatched quote offsets. Four suggestion sequences differed. “Build a website” produced a clarification, conflicting budgets produced a conflict, and both single launch dates produced an extra work suggestion. The latter prompted a fix for standalone milestone sentences and a regression test with both date variants. These figures describe the first run before that fix.

After the rate-limit window, four previously unavailable cases returned usable results. The complete shop, two-date conflict and explicit budget matched expectations. “No additional requirements” produced an exclusion plus an extra question about goals or features. Both date-only inputs were retested live after the fix and produced the expected constraint or year clarification without work. Across attempts, 11 distinct inputs returned usable results. “Budget TBD.” returned 502 invalid_output on all three attempts. The local sample handled it as an unresolved budget. Counting open categories alone can miss redundant questions.

A separate Chrome self-test at 360 pixels simulated connection loss during the bakery task. Input survived, local recovery worked, and excluding online ordering kept it out of the task list. Manual copy after simulated clipboard denial matched the copied brief.

### Reproduction

Run `npm ci`, `npm run lint`, `npm run typecheck`, `node --import tsx --test --test-isolation=none tests/*.test.ts` and `npm run build`. Start a keyless server with `npm start -- -H 127.0.0.1 -p 3123`. Run `node tests/smoke.mjs`, `node tests/essentials.mjs` and `node tests/quota.mjs` sequentially in Chrome. The quota test starts its own server on port 3124. It checks rapid submission, a retry delay, a response without a delay and local recovery.

Node 26.13.1 and npm 12.2.3. Lint, type checking, 34 automated tests and the production build passed. The Chrome smoke check passed at 1360, 360 and 390 CSS pixels. The 360-pixel essentials check passed for source navigation, focus return, both dispositions, year completion and copied questions. The simulated quota test passed. In Chromium at 200% browser zoom (683 × 406 CSS pixels), keyboard navigation reached intake, analysis, the quote, return, approval, reply dialog, Escape, brief and copy. After adding scroll clearance, the checked controls stayed inside the viewport without horizontal overflow.

Physical phone, cellular loss, on-screen keyboard and three unassisted volunteer sessions remain pending. The browser checks use synthetic data.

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
