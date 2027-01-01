# Stabilization report · 1 January 2027

## Scope and baseline

Local main started at eaf88d5 with no tracked changes and an existing untracked AGENTS.md left alone. Work started on stabilization/final-ux from origin/main at cda20b4ffca6a65b1b1c0574cddbb1ce4030b52c. This report travels with the candidate commit. Use `git log -1 --format=%H -- STABILIZATION.md` to identify its revision. These are targeted checks. The separate final submission checklist is outstanding.

The baseline passed 68 tests, typecheck and build. The initial lint command overlapped an edit and caught an intermediate syntax error. ESLint then checked the original tracked source directly from Git without errors. Three new tests failed against the original title, deferred scope and blocking logic. The public restaurant reproduction showed Restaurant website in Brief and Project brief in Export center. Chrome explicitly reported that framing the blob violated default-src 'self' because frame-src was absent. The existing HTML preview was also present. No CSP or other headers were changed.

## Fixes and evidence

All paths below refer to components/*.tsx unless prefixed otherwise. Test names refer to scripts under tests/. Each row records the earlier behavior and the disposition. Checks used fictional local records only. The app's crimson background, fonts, animated overview, data schema, keys and signed records were left in place.

| IDs | Baseline and disposition | Files and targeted checks |
| --- | --- | --- |
| BR-01, BR-02, BR-08, UX-21 | Fixed the blocked duplicate viewer and download dependency. One on-demand HTML document, direct guarded PDF download, bounded errors, secondary Print and Markdown, collapsed editors and local mobile sizing. | ExportCenter, app/studio.css, engineering and studio browser scripts, verify_exports.py. Client and private PDFs, Markdown and browser print read independently. |
| BR-03, UX-10 | The invitation preceded the document and implied readiness. Moved it below the handoff. Drafts show pending and blocking counts and require acknowledgement. | Draft, Agreement, studio and agreement. Seed checked separately from a two-browser proposal, edit, attachment and fee adjustment. |
| BR-04, UX-01, UX-20 | Inconsistent default names and ambiguous file types. Shared the compact title resolver, labelled compact Markdown and added per-mode title reset and stale text warnings. Library and Brief already use the same stored name. | Draft, ExportCenter, lib/document.ts, stabilization.test.ts, handoff, storage, manager and studio. Named versions, duplication, title defaults, overrides and filenames exercised. |
| BR-05, UX-06, UX-13, UX-14, UX-17 | Placeholder text, repeated work, duplicate measures and ID labels. Use counts in the summary and numbered deliverables. Group identical generated measures, preserve authored tests and internal IDs. Empty optional sections stay editable. | lib/document.ts, ExportCenter, stabilization.test.ts, studio.test.ts, studio and verify_exports.py. |
| BR-06, UX-02 | Optional session copy competed with autosave. Moved it under Projects → Settings & data. Existing transaction and conflict logic already waits for commit. | Workspace, Studio, Library, Review, storage, engineering and handoff. Failed saves, recovery, JSON, conflicts and independent tab copy covered. |
| BR-07 | Dark preference and night CSS could override the approved appearance. Removed the theme switch, initialization and night styles. | Studio, app/studio.css, manager with dark OS and stored preference, mobile engineering scan. |
| UX-03, UX-15, UX-16 | Risks showed the full list and every group and explanation opened by default. Filter the risk register with a show-all option, keep pending groups open and make evidence expandable. | Manager, manager and checklist. Filtered approvals, assumptions, keyboard group toggle and editing tested. |
| UX-04, UX-05, UX-11 | Generic history and navigation repeated. Versions now distinguishes client decisions from activity and snapshots. Kept contextual Review history and removed duplicate Brief navigation. The linked question summary was already concise. | Controls, Versions, Draft, Review, handoff, studio and checklist. Reversal, history, contextual replies, order and navigation exercised. |
| UX-07, UX-09, UX-12 | Project buttons, sample entry points and command rail repeated. Grouped project actions, kept the bakery shortcut and moved the isolated restaurant tutorial into More examples. Commands omit the duplicate rail. | Library, Workspace, Studio, storage, interaction, studio, manager. Delete cancellation, keyboard focus, rename, duplicate, archive, JSON, isolation and command navigation tested. |
| UX-08, UX-18 | Old blocking overrides survived approval and checklist text resembled controls. Separate reviewed decisions from readiness, clear resolved blockers in scoring and label static tasks. | lib/analysis.ts, Controls, Manager, Draft, stabilization.test.ts and brief screenshots. |
| UX-19 | Approved Won't Have work disappeared from compact output. Derive a shared deferred exclusion from safe approved work only. | lib/review.ts, lib/document.ts, stabilization.test.ts, studio, verify_exports.py. Checked email, brief, Markdown, print, PDF and unsigned sign-off seed. |

## Verification record

- Node 26.15.1, npm 11.21.3. Reused installed lockfile dependencies. No dependency changes. Lint, typecheck, production build and 71 unit/integration tests passed. No skipped tests in that suite.
- Local production server on port 3123 with installed Chrome. Passed engineering (including axe on selected screens), studio, storage, manager, checklist, interaction, agreement, context, handoff and readiness. The first repeat of checklist matched summary text rather than the question section. Scoping the locator to the section heading fixed the check without changing its warning assertion. Also passed smoke, replies, essentials, edge, quota and progress with Chrome and 30-second default waits. The long restaurant case produced five-page client and internal downloads and a three-page print copy. pypdf checked the signature, scope, deferred work, exclusion, INR, full long question, order, custom text, private marker and last checklist line. Browser print omits pdfmake's front matter.
- Local before/after screenshots under test-results/before and test-results/after cover Request, Review, Brief, Requirements, Risks, Projects, Commands, desktop export and mobile export. The earlier frame and new document view have separate captures. Local logs and synthetic export files are intentionally excluded from Git.
- A live-only journey attempt against the keyless local server timed out waiting for a Gemini request. This is not a successful provider check. Live verification belongs to the deployment handoff.
- NOT RUN locally: Firefox, WebKit, physical phone, screen-reader certification, rollback rehearsal, production load, paid or external quota-store tests, exhaustive manual combinations and the separate final testing document. Browser emulation does not establish conformance. No competition PDF was produced.

## DOC-01 manifest

| Tracked material | Action and reason |
| --- | --- |
| README.md | UPDATE. Short current workflow, setup, deployment caution, privacy, limits, credits and guide links. |
| STUDIO.md | UPDATE. Storage, signing, controls, 10,000 UTF-16 unit cap, separate byte limits, deadlines, two retries, server logs, quota scope and test commands. |
| FEATURE_TRACKER.md, VERIFICATION.md | UPDATE. Link current evidence and identify historical results by revision. Preserve the earlier dated assessments and screenshots. |
| DEMO.md | UPDATE. Correct the history path and select reproducible local analysis. |
| .github/ROLLBACK.md | UPDATE. Preserve rollback steps and label the untested rehearsal. |
| .env.example | KEEP. The three server-only names, independent counter default and fail-closed shared configuration match the code. |
| NOTICES.md | KEEP. Preserve Lucide, Feather, DM Sans and Source Serif 4 attribution. No separate tracked root licence. |
| evidence/*.png, evidence/production/*.png | KEEP. Historical proof only. No replacement of dated screenshots with current results. |
| .github/workflows/ci.yml, .github/dependabot.yml, package.json, package-lock.json | KEEP. CI pins Node 26.13.1. Retain browser matrix, dependency configuration and existing scripts. |
| STABILIZATION.md | ADD. Current issue dispositions and scoped verification. |

No other tracked Markdown, MDX, TXT, RST, standalone guide, submission file or evidence manifest was found. No historical evidence or licence was deleted.
