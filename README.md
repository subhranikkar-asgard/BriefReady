# BriefReady

[Open the workspace](https://briefready-brown.vercel.app)

See the [project library and review studio guide](STUDIO.md) and [feature tracker](FEATURE_TRACKER.md) for setup, checks, versioning and limitations.

### Projects, scope and handoff

**Projects → Try restaurant tutorial** starts a separate draft. Compare both payment quotes and record the client's reply before applying it. Use **Manage scope** for readiness, requirements, questions, dependency links, risks and saved versions. Use **Edit & export** to prepare a client or internal document. The existing Brief screen still provides a compact handoff and separate signed agreements.

Projects autosave to this browser. Use a private device and keep JSON backups confidential. Open **Projects** after restarting to select a saved draft. **Reset** starts a new draft and leaves saved projects in the library. Delete a project or use **Settings & data** to clear drafts. **Save in tab** remains an optional second copy for compatibility.

Turn one English client message into an evidence-backed brief and freelancer checklist. Built with Next.js App Router, React, TypeScript, Tailwind CSS and Zod. Without a Gemini key the workspace runs local keyword and sentence rules. Manual review always works without model access.

## Demo

[Rehearse the 90-second scope change demo](DEMO.md). Open the menu beside the bakery button for a photography portfolio and a school portal. On Gemini-enabled builds, the analysis mode control switches between Gemini and local rules.

1. Choose **Try bakery example**, edit the message if desired and choose **Analyse request**.
2. Approve the website and menu page. Select the photos and check that the exact client promise is highlighted before approving it as a dependency.
3. Select the online ordering question and **Add reply**. Choose **Yes** or type it. Review the editable decision “Implement online ordering at launch.” The client’s exact reply stays attached as evidence.
4. Choose **Preview change**. Check the checklist changes and remaining questions, then **Apply change**. Open **View brief**. The checklist and agreed work should both include online ordering. **No** excludes ordering from launch. **Later** defers it to a future phase. For a detailed answer, choose **Custom reply** and select the outcome. Copy before leaving.
5. Try “Launch on 3 May. Launch on 8 May.” Select each quote. Neither date is confirmed. For an independent test, try “Show our opening hours. We’ll send the photos. Maybe add booking later.”

**Review manually** opens a blank review. Choose **Add item**, label it, highlight a passage and choose **Use selection**. For a conflict select two separate passages in turn. Missing details need only a question. Save, review and explicitly approve supported work. Rejecting a proposal removes it without creating an exclusion.

**Project essentials** in Review checks budget, launch or delivery, and additional requirements. Select an entry to inspect its source or answer an open question. A date such as “15 February” prompts for the year. Choose **Not applicable** or **To be decided later** to record a reviewer decision under Constraints. Return it to **Pending review** to reopen it. In manual review, choose each check individually. On small screens, select a quote to open the request and use **Return to decision** to resume.

**Client replies** can suggest a budget range, deadline, menu-price responsibility or design preference. Preview and confirm the decision. Amounts without currency and uncertain dates stay open. A list such as “Add dark mode and Google login” produces individual pending suggestions for review. Check the original request for omitted work, especially when the client describes both a project and its content.

**Review tools** show the share of current decisions reviewed, counting approvals and rejections once. A later answer replaces its predecessor. Reversing a recorded exclusion into work shows a scope expansion before applying it. This check works on the same decision chain. It cannot infer changes between unrelated items. Undo restores up to 20 review actions during the current session.

**View brief** keeps the private freelancer checklist and decision history separate from the client confirmation. The animated overview counts the entries in each section. Choose a section to jump to it. The message icon beside a decision shows the original question and exact client reply. The arrow beside an open question takes you to review it.

Try the school portal and reply “my director” to the final approval question. Review the suggested wording and apply it. The brief identifies the approver separately from the term dates the office supplies. Choose **Edit title** to personalise the document, switch to **Email** for a copyable draft, or download the client brief as Markdown. No email is sent.

## Written approvals

1. Open **Brief → Set up sign-off** to start with reviewed scope, or **Agreements → New agreement** to start from scratch. Check for unresolved items. Name both parties, choose your role, and enter the owner, delivery, fee and payment terms.
2. Attach references if needed, type your name, confirm the terms and sign. Download the latest `.briefready` file and send it privately. **Copy message** copies instructions only. Attach the file separately.
3. The recipient opens **Agreements → Open file** in a separate browser profile. They can approve or request edits in writing. Send the updated file back after every action. Take turns using the latest file to avoid conflicting versions.
4. Once approved, either person can propose additional work or a change. Record the price difference, including zero for free changes. Only a second approval changes the agreed total. Payments happen outside BriefReady.

Records and a signing key persist locally in IndexedDB. Resetting a brief leaves these records intact. Delete a local record in Agreements. Clearing browser data also removes the signing key, so keep using the same browser profile and site. A downloaded file preserves the record but cannot restore signing access.

Files contain unencrypted history and attachments. Share only with the intended recipient. The first exchange establishes each browser's public key. Confirm identities and the latest version directly with your counterpart. Signatures cover the content and preceding signature, while names and times are self-reported. There is no central record or identity service.

Run `node tests/agreement.mjs` with Chrome and the local server running. Set `SITE` to the local URL if the port differs from 3181.

## Development

Use a recent Node.js LTS and npm. The final local audit used Node 26.13.1 and npm 12.2.3.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. No database, sign-in or .env file is needed.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start -- -p 3123
```

With Chrome installed, run the following in a second terminal. Use a keyless server on port 3123. The quota test starts a separate mocked server on port 3124. Set SHOTS=1 to save screenshots under test-results.

```sh
node tests/smoke.mjs
node tests/edge.mjs
node tests/replies.mjs
node tests/handoff.mjs
node tests/context.mjs
node tests/essentials.mjs
node tests/quota.mjs
node --import tsx tests/extraction.mjs
```

## Optional model

Set GEMINI_API_KEY in .env.local or a server-only Vercel environment variable and restart or redeploy. Use a free-tier project in Google AI Studio without billing enabled. Google may use free-tier prompts and outputs for product improvement. Set the key in Vercel Production and redeploy after changes. The in-process limit is shared, resets after a minute and cannot coordinate across server instances. A coding subscription does not enable runtime calls.

When configured, Analyse sends one request to /api/analyze. It accepts only a JSON object with text, up to 4,000 UTF-16 units and a 24 KiB body. The route requests structured output from Google Gemini 3.1 Flash-Lite with a 15-second timeout. It checks the schema, assigns IDs and resolves quotes in the untouched original. Errors leave the input available for retry or manual review. If quota runs out, choose Use local rules instead. Run node tests/live.mjs against a configured SITE for a real synthetic check. For the full live walkthrough set SITE to the public URL and run node tests/journey.mjs. It sends three synthetic requests, writes to the clipboard and saves screenshots to test-results. Run node tests/recovery.mjs with the same SITE for a simulated outage and clipboard denial.

## Privacy and limits

Use fictional or redacted messages. Manual review, local analysis, replies and copying stay in the browser. Project snapshots include private notes and original text. Uncommitted dialog inputs and the undo stack are temporary. Close an unsent partial reply with **Save partial reply** to retain it. Rules can miss unfamiliar wording, confuse milestones or overlook several requests in one sentence. Review evidence and check the proposed effect before applying a reply.

- lib/contract.ts and lib/verify.ts define the shared schema, spans and local rules.
- lib/review.ts contains the reducer, revision-checked reply transaction and shared output formatter.
- lib/answers.ts handles contextual decisions. lib/handoff.ts formats email and Markdown. lib/session.ts handles undo and validated recovery.
- components/Review.tsx keeps the uncommitted preview inside the dialog. Cancelling drops it.
- tests/ contains synthetic checks. See [verification notes](VERIFICATION.md).

Vercel is connected to this public GitHub repository. Pushes to main can deploy production. Restore a previously verified deployment from the Vercel project if needed, then rerun the live walkthrough and recovery scripts on the public alias.

## Working conventions and credits

Use a focused branch, reproduce defects in tests, and rerun lint, typecheck, tests and build before merging. Record the revision, mode, observed failure and next action. Keep secrets, private client content and organiser forms out of Git.

The project owner supplied the product checklist and configured the server credential. OpenAI Codex assisted with implementation, testing, deployment and documentation. Gemini suggests items at runtime. Reviewers approve each decision. See [release verification](VERIFICATION.md), [production screenshots](evidence/production) and [commit history](https://github.com/subhranikkar-asgard/BriefReady/commits/main). No user-study or productivity result is claimed.

DM Sans and Source Serif 4 use SIL Open Font License 1.1. Lucide React includes ISC and third-party notices. See [asset notices](NOTICES.md) and each installed package for its licence.

The glass wallpaper was created for BriefReady with OpenAI image generation and encoded as WebP. The interface uses custom SVG artwork, translucent controls and CSS motion with a reduced-motion preference.
