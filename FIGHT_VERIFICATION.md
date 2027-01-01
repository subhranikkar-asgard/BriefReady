# Fight Club verification

Pre-release testing against baseline da825f9. The [annotated checklist](Fight_Club_BriefReady_Checklist.md) records the acceptance evidence for each of the 12 items. See the [one-minute walkthrough](README.md#60-second-contradiction-demo). Browser tests used isolated Chrome profiles with synthetic inputs. No external message was sent or submission PDF created.

## Results

| Check | Outcome | Evidence |
| --- | --- | --- |
| Baseline | Passed | Production build, TypeScript, ESLint and 71 tests before changes. |
| Production candidate | Passed | Next.js 16.5.3 production build, 76 tests, TypeScript and ESLint. Node 26.15.1 on Windows. |
| Browser regression | Passed | 18 Chrome scripts across the implementation. Responsive viewports included 360, 390, 768, 1280, 1366 and 1440 px. Relevant suites were repeated after fixes. |
| Shared example | Passed | Exactly one payment blocker with two quotes, no premature approval, one contact form with two references, unresolved launch/style, original ₹40,000 and “under 2 seconds”. Confirming pickup closed the conflict and retained the other decisions. Rephrased florist and cafe control passed. |
| Live Gemini | Passed for the synthetic English request | The existing public endpoint supplied the real Gemini output. The candidate’s local validator and reconciliation logic checked the result. An initial spurious ASAP dependency led to a filter, a unit regression and a successful fresh live run. The new server prompt has no local key for live testing. |
| Error handling | Passed with simulated failures | Offline, 429, 504, malformed JSON, duplicate and delayed requests, cancellation, local/manual fallback, speech unavailable and denied permission. |
| Client privacy | Passed | INTERNAL-ONLY-123 absent from the client PDF, copied brief and WhatsApp preview. Incoming WhatsApp draft navigation was intercepted before any external request. No test message was sent. Existing internal-only marker appeared only in the internal document. |
| PDF review | Passed | Independent pypdf checks on the bakery, four language fixtures, client, internal and print files. Poppler rendering exposed missing Indic contents fonts and a split approval checklist. Both were corrected and inspected again. |

## Reproduce

Install dependencies with `npm ci`. Run `npm run build`, `npm test`, `npm run typecheck` and `npm run lint`. Start the keyless production build with `npm start -- -H 127.0.0.1 -p 3123`. In a second PowerShell session use the following commands. Chrome must be installed for the new browser scripts.

```powershell
$env:SITE="http://127.0.0.1:3123"
$env:CHROME_CHANNEL="chrome"
foreach ($name in "fight","intake","engineering","studio","manager","checklist","interaction","handoff","agreement","context","storage","readiness") {
  node "tests/$name.mjs"
  if ($LASTEXITCODE) {throw $name}
}
# Use an isolated Python environment with pypdf installed.
python tests/verify_exports.py
python tests/verify_fight.py
pdftoppm -scale-to 900 -png test-results/fight/bakery.pdf test-results/fight/bakery
```

The other six scripts are `edge`, `quota`, `smoke`, `replies`, `essentials` and `progress`. Run each with `node tests/<name>.mjs` after installing Playwright Chromium. For this run the scripts used installed Chrome via an in-memory launch option and an increased action timeout of 30 seconds. The quota script starts a separate server on port 3124 and intercepts provider responses. The initial browser runs uncovered a nested Escape issue and a project-action focus race. The tests also needed a corrected question index, Windows newline normalization and a selector for the open history dialog. A final rerun waited for HTTP 200 after a server startup race.

Optional live check, only for a host with a configured Gemini provider. Set `SITE` to the BriefReady origin and run `node --import tsx tests/fight-live.mjs`. This transmits the checklist's synthetic bakery request and uses provider quota. Local test logs, screenshots and project exports are under the ignored `test-results/` folder.

## Files

| Area | Files created or changed |
| --- | --- |
| UI | app/layout.tsx, app/fight.css, components/Controls.tsx, Draft.tsx, ExportCenter.tsx, Intake.tsx, Library.tsx, Manager.tsx, Review.tsx, Share.tsx, Studio.tsx, Workspace.tsx, useProjects.ts |
| Analysis and data | app/api/analyze/route.ts, lib/analysis.ts, answers.ts, contract.ts, handoff.ts, intake.ts, language.ts, review.ts, scope.ts, session.ts, verify.ts |
| Documents and build | lib/document.ts, lib/renderPdf.ts, scripts/assets.mjs, package.json, package-lock.json, .gitignore, eslint.config.mjs |
| Tests | tests/fight.test.ts, fight.mjs, fight-live.mjs, intake.mjs, quota.mjs, verify_fight.py |
| Documentation | README.md, STUDIO.md, FEATURE_TRACKER.md, NOTICES.md, Fight_Club_BriefReady_Checklist.md, FIGHT_VERIFICATION.md |

## Limits

- The new Gemini language instruction needs a configured server for a live multilingual evaluation. Local rules detect common patterns, preserve quotes and localize standard labels and prompts. They cannot translate arbitrary prose. Review exclusions, dates, units and financial terms before approval.
- Voice tests used simulated Web Speech events. No physical microphone, real WhatsApp recipient, physical handset, Safari or Firefox was exercised in this run. Speech processing may use the browser vendor’s service.
- Text extraction is local. Scans require OCR elsewhere. Only document body text is supported for Word. File limits are 5 MiB, 80 PDF pages and 10,000 request characters. Editing a fragment can remove its reference if its original span is no longer reliable.
- Bengali text renders visually in the reviewed PDFs. Some readers such as pypdf warn on complex glyph mappings and can extract Indic text in the wrong order. Use the text or Markdown version when reliable machine-readable copy is essential.
- Scope analysis uses approved items and declared dependency links. Domain-specific conflicts can escape detection. The reviewer remains responsible for authorization and pricing. No new service, database reset or automatic send was introduced.
