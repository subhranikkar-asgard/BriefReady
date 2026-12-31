# BriefReady · Product and experience release

The [BriefReady workspace](https://briefready-brown.vercel.app) adds local project management to the three-step request, review and brief flow. To move a project from a local preview to the public site, export its JSON and import it in Projects. Agreement signing keys stay in the original browser and origin.

## Run and verify

Use Node.js 22 or later and npm. The development machine used Node 26.15.1. From the project directory run `npm ci` and `npm run dev`. Open http://localhost:3000. For a production build run `npm run build`, then `npm start -- -H 127.0.0.1 -p 3123`. The address is http://127.0.0.1:3123. Storage belongs to the origin, so a different hostname, scheme or port has a different library. Keep this in mind when changing from development to production.

To enable the existing real Gemini integration, copy .env.example to .env.local and set GEMINI_API_KEY in the server environment. Never use a public variable prefix. Restart the server. With no key the application offers local extraction and manual entry. Local project data, raw notes, attachments, approvals and history are not sent to the model. Clicking Analyse in Gemini mode sends the current input message through /api/analyze. Redact confidential material first. Network access is needed for initial loading, newly requested application chunks and live analysis. This is not an installable offline PWA.

For an authorised deployment, use the existing Next.js Vercel project. Set the production server environment variable in the project settings, build on a preview first and verify local storage, sample analysis and exports. Promote only after approval. GitHub main may auto-deploy. Do not upload .env.local, browser profiles, test artifacts or private JSON. Always export data before a domain change.

## Rehearsal

1. Choose Projects → Try restaurant tutorial. This creates an independent draft. Select local rules or Gemini where available, then analyse.
2. Both the online deposit and the payment exclusion should be visible. The cap must retain “under ₹40,000”. Approve only verified items. For the conflict enter “Take deposits at the restaurant. No online payments.” Inspect the pending changes before applying.
3. In Manage scope, check blockers, filter work, set priorities and add dependencies. A private note is visible in the internal document. Keep a partial reply open if it does not resolve the whole question. Use Versions to save a baseline, edit, compare and restore. Restoration saves the previous state first.
4. Open Brief. The exclusion and approved budget should be visible and the date should still be open. Edit & export supports document-specific branding, sections, Markdown, A4 printing and a preview before downloading a PDF. Internal and client edits are separate. The brief screen’s original quick copy, email and Markdown remain compact and reflect reviewed decisions. Export-editor changes apply to the long document only.
5. Use Agreements for separate written approval. A reviewer decision or an unchecked export checklist is not a two-party signature. Download and transfer the latest agreement file privately. Signing keys do not travel with the project JSON.

## Storage contract and handoff

- Dexie database **BriefReadyProjects**, version 2. The projects table has primary key id and an updated index. The backup table holds the preceding validated record for each id. Signed records and device keys remain in their original separate database. Dexie adds atomic multi-table transactions, a migration path and observable cross-tab reads. No agreement migration is necessary.
- Project envelope fields are schema (2), id, rev, updated (epoch milliseconds), archived, data and versions. The data payload has name, text and state. Version entries contain label, at and detached data. A v1 record with name and state migrates on upgrade or import. Unknown schema versions and invalid records are left untouched on upgrade. JSON import validates the envelope, source spans, IDs, decision safety and snapshots and creates a new project identity. Limit 10 MiB. Avoid very large histories because snapshots contain full copies. Backups are local, unencrypted and not tamper-proof identity records.
- State retains items, sources and generation. Optional mode records Gemini, Rules or Manual. Each item has a unique id, revision, kind, topic, statement, priority, question, quotes, evidence, flags and status. Evidence uses sourceId and half-open UTF-16 start and end offsets. Reply items point to their previous item. The active brief excludes superseded items. Edits revoke approval. Reviewer events capture the action, source and local time. Additional per-ID fields live in details. Question order is an ID list. Document keys begin with client. or internal. Private notes are only used in the internal branch.
- Autosave waits 400 ms after changes. Visibility changes trigger a flush. The saved indicator follows the IndexedDB transaction. Concurrent writers compare rev inside a transaction. Reload the latest copy or retain local edits as a separate project. A failed save leaves the input available for JSON export and retry. An interrupted write before confirmation can lose the latest keystrokes. Unapplied dialogs and undo/redo are not persisted. Projects are recovered by selecting a saved entry. Clear project data removes supported drafts and recovery records plus this tab's legacy copy. Other tabs and signed agreements should be managed separately.
- The validated model wire shape in lib/contract.ts is an items array with kind, topic, statement, quotes, question and priority. No provider-controlled status. Transport requires a usable result, while an empty collection is valid in the result schema. The provider is Gemini 3.1 Flash Lite, with a 15-second shared timeout and a single retry for transient 502/503/504 responses. API throttling is 10 requests per minute per process. Rate limiting is not global across instances. The UI has its own timeout, cancellation, manual mode and local fallback.
- POST failures include invalid_input, too_large, rate_limit, unavailable, invalid_output, timeout and provider configuration errors. Logs of structured validation contain field names and error classes only. The response is checked against source text. Additional deterministic checks run after either extractor. Examples of request and expected review data are executable in tests/studio.test.ts. The model does not decide approvals.
- Analysis and similarity checks are English-language heuristics. Quantity and date differences prevent automatic grouping of distinct work. Confidence is evidence quality, not a probability. Thresholds, acceptance suggestions and risks require human review. Real but unrelated quotes and unfamiliar paraphrases can still be misclassified. The readiness calculation checks eight equally weighted conditions. Zero active work always scores zero. A score is not approval or a commercial estimate.

## Source map

| Area | Files |
|---|---|
| Workspace and normal review | components/Workspace.tsx, Review.tsx, Draft.tsx, Controls.tsx, app/layout.tsx, app/error.tsx |
| Local persistence | lib/projects.ts, lib/session.ts, components/useProjects.ts, Library.tsx |
| Analysis and safety | lib/contract.ts, verify.ts, answers.ts, review.ts, analysis.ts, app/api/analyze/route.ts |
| Project tools | components/Studio.tsx, Manager.tsx, Versions.tsx, app/studio.css |
| Documents | components/ExportCenter.tsx, lib/document.ts, lib/renderPdf.ts |
| Configuration and tests | package.json, package-lock.json, .env.example, tests/studio.test.ts, tests/studio.mjs, tests/manager.mjs, tests/storage.mjs, tests/checklist.mjs |

## Verification and limits

Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`. Chrome is needed for the Playwright scripts. Start a keyless production server on 127.0.0.1 port 3123. Run `node tests/studio.mjs`, `node tests/storage.mjs`, `node tests/manager.mjs`, and `node tests/checklist.mjs`. Use the same host for existing browser tests by setting SITE. Tests create local-only synthetic fixtures. The quota test starts a separate server on port 3124. The checklist test creates an isolated Chrome profile under test-results. Ignore or clear test artifacts when finished.

See FEATURE_TRACKER.md for individual results. Tests cover desktop Chrome and responsive viewports. No physical phone, assistive technology certification, real user trial, production capacity test or live provider run on the upgraded code is implied. Browser printing varies by platform. PDF output uses pdfmake's bundled Roboto fonts. Additional language fonts may be required outside the tested character set. The PDF is a client-initiated project export, separate from any hackathon submission document.
