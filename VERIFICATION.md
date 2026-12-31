# Verification notes

Application revision 9ee34d6. Production alias https://briefready-brown.vercel.app. Synthetic inputs only. Codex assisted with design, implementation, testing, documentation and deployment. No real client data or model responses were used.

## Observed

- Fresh local clone of 9ee34d6 on Windows passed npm ci, npm run lint, npm run typecheck, npm test (six test groups) and npm run build.
- The public Vercel alias opened in fresh Chrome contexts at widths 1360, 360 and 390. At each width tests/smoke.mjs ran the bakery, competing dates and manual opening-hours requests. Nine runs passed. No /api/analyze calls were observed. Browser clipboard permissions were granted to check the copied text.
- At 360 px with reduced motion, tests/edge.mjs checked whitespace, 4,001 and 4,000 units, two manually chosen date quotes, an ambiguous answer, cancellation, literal markup and removal of edited work from the brief. Passed.
- Unit checks include the portfolio and school examples, unique evidence, emoji offsets, unsupported or conditional work, conflicting dates, reversal, stale and repeated apply, opposed answers and stale reset. Early date matching could read arbitrary words as months. The narrower matcher has a regression covering quantities of banners and cards.
- The API test exercises missing configuration, invalid input, body size, mocked malformed JSON, throttling and a mocked successful response. Live responses, provider timeout and real quota behaviour remain unverified.

## Checklist coverage

| Cases | Evidence |
| --- | --- |
| 1–4 | Browser flow plus unit checks. Photo ownership is covered in unit tests. |
| 5–7, 9–12, 16–20, 22 | Synthetic rule and reducer tests, with browser checks for edits, ambiguous replies and copying. Some cases have partial coverage only. |
| 8 | Absent quotes blocked. A genuine unrelated quote still requires human judgement. |
| 13–15 | Partial. Simulated failures, input boundaries, signed-out desktop browser, mobile viewport and reset checks. No physical cellular device, exhaustive keyboard pass or live outage test. |
| 21 | Blocked without a configured provider key. |

No usability participants, measured productivity claim, external judging-form submission or submission receipt. These checks do not establish semantic accuracy on arbitrary messages.
