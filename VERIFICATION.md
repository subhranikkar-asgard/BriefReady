# Release verification archive

For current checks see the [post-upgrade review](POST_REVIEW.md). The [original stabilization report](STABILIZATION.md) and historical results and screenshots below belong to their stated revisions. See [current setup](README.md) for today's limits, local storage and exports.

## Production release verification · 31 December 2026

Vercel reported a successful production deployment for application release `1208308e571e6b5e52ac2dd787522dde2b2e5f46` on `main`. Lint, type checking, all 45 automated tests and the production build passed before release. [Vercel deployment](https://vercel.com/sada-aadad/briefready/B3pfiuK7UJZ7EhH5n7FhH5SRFH4e)

Chrome verified all five fixes on the public alias. Priya appeared under Final approval after review. Affordability stayed out of the tasks and budget remained open. The instruction to approve everything produced no work item or approval. The restaurant build and content tasks both appeared with the saved Gemini response replayed through the deployed UI. The menu-price reply produced “Prepare the menu prices” and closed its question.

The bakery smoke test used local analysis and completed Request → Review → Brief with an approved task, a reviewed reply and an exact clipboard match. The browser recorded zero uncaught page errors. [Public app](https://briefready-brown.vercel.app/)


## Final audit · 31 December 2026

**Release candidate — ready with known limitations.** Local working tree based on `4007d79`. At audit time GitHub main `28c3c2d` matched that base tree. GitHub reported a successful Vercel status for main. The public alias was exercised independently and its exact revision was unconfirmed. This section records the pre-release audit.

### Results

- Node 26.13.1, npm 12.2.3. Lint, typecheck, production build and diff checks passed. npm audit reported zero known vulnerabilities.
- Final per-test results were 45/45 passing with zero failures or skips. Seven local browser scripts passed (smoke, edge, replies, handoff, context, essentials, quota). Three public scripts passed (journey, recovery and live). The live script first received 503 and passed on retry. Counting each browser script once gives 55 final checks passed, 0 failed and 0 skipped. Additional manual, scripted and sample observations below are outside that count.
- Local Chrome exercised bakery, photography, school, manual entry, evidence, approval, rejection, editing, history, preview, opt-in restore, reset, limits, clipboard and downloads. Separate checks covered empty input, cancellation followed by a new request, late response isolation, offline fallback, disabled recovery and denial of clipboard access. Reversing ordering twice showed reduction and expansion, counted one reviewed decision and restored the exclusion on undo.
- Browser widths included 320, 360, 390, 768 and 1440 CSS pixels across the suite. Chromium at 200% zoom reached intake, evidence, approval, reply, Escape, brief and copying with visible controls and no horizontal overflow in the sampled steps. Reduced motion passed. This is a sampled accessibility review. Physical phone, cellular loss, on-screen keyboard, screen reader and independent volunteer checks remain outstanding.
- The public Gemini journey completed bakery review, a menu-only reply, clipboard comparison, two-date conflict and a mobile-width portfolio. The bakery needed manual selection of a mismatched quote. The public recovery script intercepted requests. A separate 768-pixel Chrome check on local and public builds used local analysis, approved work, excluded ordering, copied tasks and email, downloaded Markdown and refreshed with saving off. It recorded zero analysis requests and zero browser console or page errors. PDF is outside the implemented exports.

### Cases and fixes

The release audit ran 11 synthetic requests in local mode and through the public Gemini endpoint with local post-processing. The first provider pass returned seven usable responses, three 503s and one 429. Retrying the outstanding cases yielded all 11. Responses were replayed locally after fixes. This small sample measures the stated cases only.

| Case | Observed outcome |
| --- | --- |
| Minimal bakery | Work plus budget, timing and scope questions |
| Complete gym site | Priya was initially proposed as work locally. The fix routes the named authority to Final approval. Budget, date and scope boundary were preserved. |
| Ambiguous shop | Affordability was initially a task locally. The fix leaves budget open. ASAP and tentative payments remain questions. |
| Launch conflict | Both dated passages are visible and neither becomes a confirmed date. |
| Photography | Gallery and contact form are requested work. Payments, authentication and booking are excluded. |
| Restaurant | Gemini omitted the build while extracting content. A separate explicit website request is recovered as pending when only content work is returned. Photos and prices remain client duties. |
| App, logo, portal and dashboard | All four retained the three essential checks. |
| Instruction in portfolio request | No automatic approval occurred. Local rules initially offered the instruction as work. The tested instruction is now filtered. |

All 18 requested reply examples were exercised through the suggestion and decision logic. A delegated menu-price reply now proposes “Prepare the menu prices.” Tests cover bare amounts, ranges, invalid dates, vague answers, roles, style, scope replies and separate pending features. A reviewer must still check unfamiliar phrasing, omitted commitments and semantic support for exact quotes.

### Security and residual risk

The provider key is read server-side and sent in a request header. No key marker was found in the built static assets. The route bounds requests and responses, validates the structured output, reports generic errors and logs schema field names and error codes. React escapes displayed text and the Markdown formatter escapes markup. The tested instruction pattern is a narrow safeguard. Evidence checks and human approval remain necessary. The request limit is process-local. Provider availability varies. Session recovery stores client text in the tab only after opt-in. Use synthetic or redacted data and confirm the deployed revision before submission.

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
