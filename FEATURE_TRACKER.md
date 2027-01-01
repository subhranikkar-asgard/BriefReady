# BriefReady · Feature tracker

See the [post-upgrade bug review](POST_REVIEW.md) for the latest BR and UX checks. The [Fight Club checklist](Fight_Club_BriefReady_Checklist.md) and its [verification results](FIGHT_VERIFICATION.md) describe the preceding release at `f09141e`.

See [earlier stabilization results](STABILIZATION.md) for BR-01 through BR-08, UX-01 through UX-21 and DOC-01. The old embedded preview failed production CSP. Prior export results below apply only to the earlier build. The current UI is crimson light only.

## Archived assessment · eaf88d5 · 31 December 2026

This pre-release assessment covers BriefReady_01-05.html, categories 1–5, using cfc92ef as the baseline. All 74 items are mapped below. Verified means the stated behaviour was observed in the indicated test or targeted check. Implemented indicates a remaining verification limit. Other tracking states are Pending, In Progress and Blocked.

## Release checks

- 59 Node tests passed. TypeScript, ESLint, production build and whitespace checks passed. The last three new assertion groups were run after building the app. Test files added after the full lint run were linted separately.
- Playwright on Chrome for Windows. The studio, manager, storage, checklist, interaction and progress scripts exercised the new workflows. The existing smoke, edge, replies, handoff, context, essentials, agreement and quota scripts passed during development. These older scripts ran with 30-second default waits to accommodate this machine. See tests/ and STUDIO.md. Browser tests use sample content and local projects. No private client material or deployment is needed.
- Scenario verified. The restaurant showed a ₹40,000 upper limit, two opposing payment quotes and a single open launch decision. The reply “Take deposits at the restaurant. No online payments.” was previewed and applied as an exclusion. It survived reopening Chrome. Older decisions remain available in the source chain. Only active reviewed items become work.
- PDF verification. Poppler rendered the A4 pages. pypdf found five pages each in client and internal PDF and three in browser print. The client Markdown, PDF and print contained ₹40,000 and the payment exclusion with revised question order. Only the internal PDF included the private marker. The existing quick handoff remains compact.
- Initial development issues included TypeScript narrowing, two lint diagnostics, an ambiguous test selector and an Escape event consumed by the command search field. These were corrected and rerun. The toggle, keyboard, backup and export flows passed on the local build.
- External verification remains limited. No local Gemini credential was provided. The provider route and validation were exercised with synthetic test responses. The new code was not run against a live Gemini account. It uses real Gemini when configured. Browser widths and touch emulation do not establish physical-device or screen-reader conformance. No WCAG certification is claimed.
- Evidence keys refer to tests/<name>.mjs or tests/<name>.ts plus the local audit checks recorded here. Development screenshots and PDFs are in test-results and excluded from the source package.

## Checklist evidence

| Feature | Implementation Status | Test Status | Remarks |
|---|---|---|---|
| 1.01 P0 · Store drafts in IndexedDB using Dexie | Verified | Passed | Reopen a saved draft in the same browser profile after restarting. checklist · A fresh Chrome process reopened the saved project. |
| 1.02 P0 · Autosave edits | Verified | Passed | Type rapidly and confirm the last edit wins. Show “Saved” only after the write succeeds. storage · Rapid edits persisted the final value. |
| 1.03 P0 · Recover closed drafts | Verified | Passed | Restore the last saved review, including exclusions and unanswered questions. checklist · Exclusion and outstanding date survived closing Chrome. |
| 1.04 P1 · Manage multiple projects | Verified | Passed | Switch between two drafts without mixing their requirements. storage · Separate tab copies retained different inputs. |
| 1.05 P1 · Rename, duplicate and delete projects | Verified | Passed | Give copies new IDs and confirm deletion affects only the selected project. studio, storage · Duplicate created, rename and targeted deletion worked. |
| 1.06 P1 · Detect conflicting tabs | Verified | Passed | Edit the same revision twice. Offer reload or save a copy before overwriting. storage · Stale edit offered recovery and saved a distinct copy. |
| 1.07 P0 · Handle storage failure | Verified | Passed | Simulate a failed write. Keep the text available to copy and show a recovery action. storage · Simulated quota failure preserved input and JSON download. |
| 1.08 P1 · Import and export JSON | Verified | Passed | Round-trip a project and reject an invalid file without changing existing drafts. Coordinate with 7.14. studio · Round-trip passed and malformed JSON was rejected. |
| 1.09 P1 · Clear local data | Verified | Passed | Show what will be removed and verify deletion survives refresh. storage · Clear survived reload. Signing store is separate. |
| 1.10 P0 · Version stored records | Verified | Passed | Migrate an older fixture without losing decisions. Leave unknown newer formats untouched. studio.test · Upgraded a v1 database and retained future schema data. |
| 2.01 P0 · Detect contradictions | Verified | Passed | Flag “no login” alongside “accounts required” and show both quotes. studio.test, studio · Access and restaurant conflicts retained both sides. |
| 2.02 P1 · Detect semantic duplicates | Verified | Passed | Group paraphrases for review while preserving distinct quantities and deadlines. studio.test · Synonyms matched and different quantities and dates stayed separate. Rule-based coverage. |
| 2.03 P0 · Flag ambiguous terms | Verified | Passed | Turn “fast” into a question about a measurable target. studio.test · Fast produced a response-time prompt. |
| 2.04 P1 · Identify dependencies | Verified | Passed | Suggest a prerequisite with a reason and let the reviewer reject it. manager, studio.test and Chrome spot check · Suggested client input, link selection and Dismiss passed. |
| 2.05 P1 · Classify functional and non-functional needs | Verified | Passed | Distinguish checkout behaviour from its response time. studio.test · Checkout behaviour and latency classified separately. |
| 2.06 P0 · Separate explicit and inferred requirements | Verified | Passed | Keep suggestions unconfirmed until a reviewer records a decision. studio.test, manager · Evidence and reviewer status remained separate, no automatic approvals. |
| 2.07 P0 · Draft acceptance criteria | Verified | Passed | Give each selected requirement an observable pass condition and label proposed details. studio.test · Menu test switched from proposed to agreed by manual confirmation. |
| 2.08 P1 · Draft success measures | Verified | Passed | Ask for a missing threshold instead of inventing one. studio.test · Performance measure requested a missing target. |
| 2.09 P2 · Surface feasibility concerns | Verified | Passed | Explain the constraint and request validation without declaring impossibility. studio.test · Urgency generated a feasibility validation warning. |
| 2.10 P1 · Identify risks | Verified | Passed | Attach each risk to evidence and a possible mitigation. studio.test · Checkout linked to source and payment mitigation. |
| 2.11 P1 · Maintain assumptions | Verified | Passed | Allow confirmation or rejection without changing the original client text. manager, checklist · Rejected and confirmed assumptions from separate reviews. |
| 2.12 P1 · Explain confidence | Verified | Passed | Show supporting quotes or missing evidence. Avoid uncalibrated percentages. studio.test · Quote-based explanation and unsupported flags checked. |
| 2.13 P0 · Generate contextual questions | Verified | Passed | Do not ask again for a budget already supplied. studio.test, studio · Cap retained with no extra budget prompt. |
| 2.14 P0 · Classify blocking questions | Verified | Passed | Explain what cannot proceed and allow manual override. checklist, studio.test · Blocking checkbox changed the computed blocker state. |
| 2.15 P1 · Track unanswered questions | Verified | Passed | A partial reply leaves the unresolved part open. manager · Partial ordering reply retained the open question. |
| 2.16 P0 · Detect conflicting replies | Verified | Passed | Show old and new terms together before replacing a decision. handoff, studio.test · Reversal preview and previous source retained. Other contradiction types rely on review. |
| 2.17 P0 · Prevent unsupported confirmations | Verified | Passed | Reject fabricated source quotes and keep unsupported claims out of confirmed scope. studio.test · Absent, unrelated payment and unrelated delivery quotes blocked. |
| 2.18 P0 · Define Zod result schemas | Verified | Passed | Test missing evidence, invalid labels and valid empty lists. Share fixtures with 6.10. studio.test, review.test · Required evidence, invalid types and empty result list checked. |
| 3.01 P0 · Edit client questions | Verified | Passed | Preserve the linked requirement and use the revised wording in the outgoing message. studio · Revised question reached client exports. |
| 3.02 P1 · Reorder questions | Verified | Passed | Support dragging and keyboard move controls. Preserve order in the export. studio, checklist · Arrow and pointer reorder tested. Export order verified. |
| 3.03 P1 · Search and filter requirements | Verified | Passed | Clear filters to restore the full list without changing decisions. manager · Search filtered to menu, Clear restored the list. |
| 3.04 P2 · Apply bulk actions | Verified | Passed | Preview the affected count and leave hidden rows unchanged. manager, studio.test · Visible-only approval checked. Hidden item stayed pending. |
| 3.05 P1 · Set MoSCoW priority | Verified | Passed | Support Must, Should, Could and Won’t for this release without changing approval status. manager · Selected Must Have before approval. Other labels available in the same control. |
| 3.06 P2 · Show dependency links | Verified | Passed | Render a readable list when a diagram is unavailable. Flag cycles. manager, studio.test · Selected dependency displayed. Circular pair detected. |
| 3.07 P1 · Keep brief versions | Verified | Passed | Save named snapshots that later edits cannot mutate. manager · Saved First and edited notes without mutating snapshot. |
| 3.08 P1 · Compare versions | Verified | Passed | Show added, removed and changed items using stable IDs. Test with two sample snapshots. manager, studio.test · Current and saved compared. Added, removed and changed IDs checked. |
| 3.09 P1 · Restore a version | Verified | Passed | Preview changes and retain the current draft for recovery. manager · Restore recovered the note-free version and preserved Before restore. |
| 3.10 P0 · Preview scope impact | Verified | Passed | Highlight affected deliverables before applying a client reply. studio, handoff · Payment replacement and scope expansion previews exercised. |
| 3.11 P1 · Record approvals | Verified | Passed | Show the decision, source and time. Distinguish reviewer action from client approval. studio.test, manager · Reviewer event stores action, source and timestamp. Agreement test covers separate signatures. |
| 3.12 P2 · Add internal notes | Verified | Passed | Confirm a private note never appears in client output. studio · Unique private marker absent from client files. |
| 3.13 P1 · Redo an undone change | Verified | Passed | Invalidate redo after a new edit and preserve existing undo behaviour. manager, studio.test · Undo, redo and invalidation after another edit passed. |
| 3.14 P0 · Explain readiness | Verified | Passed | List unresolved blockers and scoring rules. An empty brief must never show as ready. studio.test, studio · Empty state scored zero and calculation displayed. |
| 4.01 P0 · Export a professional PDF | Verified | Passed | Verify selectable text, ₹ amounts, page breaks and long titles in a multipage file. studio, pypdf, Poppler · Five A4 pages, selectable rupees and long title verified. |
| 4.02 P0 · Design a print layout | Verified | Passed | Hide controls and prevent clipped tables at A4 size. studio, pypdf · Print produced three A4 pages with document text and without private notes. |
| 4.03 P1 · Edit final sections | Verified | Passed | Preview edits and preserve the underlying source evidence. studio · Edited objectives and separate client title reflected in preview. |
| 4.04 P1 · Generate an executive summary | Verified | Passed | Include the goal and scope without introducing new commitments. studio.test · Summary draws only on reviewed work or pending-goal text. |
| 4.05 P1 · List deliverables | Verified | Passed | Trace each deliverable to a reviewed requirement. studio.test · Deliverable reference matched a reviewed work ID. |
| 4.06 P0 · Separate included and excluded scope | Verified | Passed | A deferred item must not appear as a promised deliverable. studio.test · Deferred item removed from tasks, exclusion retained. |
| 4.07 P1 · Show assumptions and constraints | Verified | Passed | Label unconfirmed values clearly even with manually supplied data. studio.test · Confirmed and unconfirmed assumption labels verified. |
| 4.08 P1 · Summarize risks and dependencies | Verified | Passed | Include only shareable items and handle an empty list. Targeted document fixture · Approved linked inputs, payment risk, private note exclusion and empty lists passed. |
| 4.09 P1 · Include acceptance criteria | Verified | Passed | Distinguish proposed tests from agreed tests. studio.test · Proposed and agreed tests had distinct labels. |
| 4.10 P0 · List outstanding decisions | Verified | Passed | Keep unresolved budget and deadline questions visible. studio, essentials · Unresolved date and scope remained visible until resolved. |
| 4.11 P1 · Add an approval checklist | Verified | Passed | Start unchecked and never imply legal sign-off. studio.test, Poppler · Empty checkboxes and separate written sign-off language. |
| 4.12 P0 · Separate internal and client views | Verified | Passed | Use a client field allowlist and test with a unique private note. studio, pypdf · Private marker present only in internal PDF. |
| 4.13 P2 · Customize export sections | Verified | Passed | Preview selections and warn when hiding unresolved decisions. checklist · Hiding unresolved questions raised a warning. |
| 4.14 P0 · Align all export formats | Verified | Passed | Compare the same draft in Markdown, print and PDF for scope, order and privacy. studio, pypdf · Markdown, print and PDF matched on payment exclusion, amount, question order and privacy. |
| 5.01 P0 · Preserve the crimson palette | Verified | Passed | Compare Request, Review and Brief with the submitted crimson reference. Avoid the violet variant. studio · Crimson design retained on request, review and brief screenshots. |
| 5.02 P1 · Unify type and spacing | Verified | Passed | Replace inconsistent values with shared tokens and check text zoom. studio, Chrome zoom · Shared spacing and type. At 200% CSS zoom the requirements dialog had 680 px available and 680 px of content. |
| 5.03 P0 · Adapt to phone, tablet and desktop | Implemented | Partial | Check 360, 768 and 1440 px widths for clipped actions. studio · Review, requirements and brief checked at 360, 768 and 1440 CSS px in Chrome. |
| 5.04 P0 · Improve review navigation | Verified | Passed | Keep the current step visible and retain decisions when navigating back. studio, manager · Returning to review retained decisions. |
| 5.05 P1 · Collapse requirement groups | Verified | Passed | Show counts and preserve keyboard focus when closing. checklist · Keyboard collapse retained summary focus and displayed counts. |
| 5.06 P2 · Add contextual tooltips | Verified | Passed | Make help available on focus and touch as well as hover. interaction · Command hint available on hover and focus, touch opened the guide. |
| 5.07 P2 · Add shortcuts | Verified | Passed | Document them and avoid triggering actions while typing. interaction, manager · Ctrl+K worked outside input and was ignored during editing. |
| 5.08 P2 · Offer a command palette | Verified | Passed | Search common actions, dismiss with Escape and restore focus. manager, checklist and Chrome · Search opened, Escape dismissed the palette and focus returned to the command button. |
| 5.09 P2 · Use loading skeletons | Verified | Passed | Reserve space without repeated screen reader announcements. progress · Busy skeleton appeared and was removed on cancel. |
| 5.10 P0 · Explain AI progress | Verified | Passed | Show real processing states and handle cancellation without fake percentages. progress, quota · Intercepted request exercised cancellation and retry. No fabricated percentage. |
| 5.11 P1 · Design empty states | Verified | Passed | Explain the first useful action for a new or filtered project. storage · Empty library shown after clear. Filter state checked in manager. |
| 5.12 P0 · Make errors actionable | Verified | Passed | Preserve input and offer retry or manual review. quota, edge, storage · Local fallback, invalid input and failed storage recovery exercised. |
| 5.13 P1 · Standardize confirmation dialogs | Verified | Passed | Check cancel, Escape and focus return for destructive actions. interaction · Dismissing delete retained project. Escape closed dialog. |
| 5.14 P1 · Use unobtrusive notifications | Implemented | Partial | Announce success once and keep critical errors visible. storage, manager · Saved state, version confirmation and persistent error visible. Screen-reader announcement count untested. |
| 5.15 P1 · Support reduced motion | Verified | Passed | Disable nonessential transitions when requested by the device. interaction, context · Reduced-motion browser reported zero active animations. |
| 5.16 P1 · Provide interactive onboarding | Verified | Passed | Open an isolated example without overwriting a real draft. studio · Restaurant tutorial opened a separate draft with guided steps. |
| 5.17 P2 · Add industry samples | Verified | Passed | Include contrasting client requests with clear sample labels. handoff, context · Bakery, portfolio and school samples exercised. |
| 5.18 P0 · Warn about unsaved changes | Verified | Passed | Warn only when edits are at risk and clear the warning after saving. interaction · Dirty input triggered warning, saved state did not. |
