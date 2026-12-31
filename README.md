# BriefReady

[Open the workspace](https://briefready-brown.vercel.app)

Turn one English client message into an evidence-backed brief and freelancer checklist. Built with Next.js App Router, React, TypeScript, Tailwind CSS and Zod. Without a Gemini key the workspace runs local keyword and sentence rules. Manual review always works without model access.

## Demo

1. Choose **Try bakery example**, edit the message if desired and choose **Analyse request**.
2. Approve the website and menu page. Select the photos and check that the exact client promise is highlighted before approving it as a dependency.
3. Select the online ordering question and **Add reply**. Paste “Menu only for launch. We’ll take orders by phone.” Choose **Exclusion**. Review the proposed wording and change it if needed.
4. Choose **Preview change**. Check the remaining questions, then **Apply change**. Open **View brief**. Online ordering is excluded. The freelancer checklist contains only the approved website and menu. Copy before leaving.
5. Try “Launch on 3 May. Launch on 8 May.” Select each quote. Neither date is confirmed. For an independent test, try “Show our opening hours. We’ll send the photos. Maybe add booking later.”

**Review manually** opens a blank review. Choose **Add item**, label it, highlight a passage and choose **Use selection**. For a conflict select two separate passages in turn. Missing details need only a question. Save, review and explicitly approve supported work. Rejecting a proposal removes it without creating an exclusion.

## Development

Use a recent Node.js LTS and npm. Local verification used Node 26.15.1 and npm 11.21.3.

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

With Chrome installed, run the following in a second terminal. Both scripts default to localhost port 3123. Use a deployment without a model key for these two local-mode scripts. Set SHOTS=1 to save screenshots under test-results.

```sh
node tests/smoke.mjs
node tests/edge.mjs
```

## Optional model

Set GEMINI_API_KEY in .env.local or a server-only Vercel environment variable and restart or redeploy. Use a free-tier project in Google AI Studio without billing enabled. Google may use free-tier prompts and outputs for product improvement. Set the key in Vercel Production and redeploy after changes. The in-process limit is shared, resets after a minute and cannot coordinate across server instances. A coding subscription does not enable runtime calls.

When configured, Analyse sends one request to /api/analyze. It accepts only a JSON object with text, up to 4,000 UTF-16 units and a 24 KiB body. The route requests structured output from Google Gemini 3.1 Flash-Lite with a 15-second timeout. It checks the schema, assigns IDs and resolves quotes in the untouched original. Errors leave the input available for retry or manual review. If quota runs out, choose Use local rules instead. Run node tests/live.mjs against a configured SITE for a real synthetic check. For the full live walkthrough set SITE to the public URL and run node tests/journey.mjs. It sends three synthetic requests, writes to the clipboard and saves screenshots to test-results. Run node tests/recovery.mjs with the same SITE for a simulated outage and clipboard denial.

## Privacy and limits

Use fictional or redacted messages. Manual review, local analysis, replies and copying stay in the browser. The app keeps review state only in memory. Refresh or reset discards it. Review every suggestion. Rules can miss unfamiliar wording, confuse milestones, overlook multiple requests in a sentence, or accept a real quote unrelated to the statement. The reviewer chooses the effect of a reply. Check the proposed decision before applying it.

- lib/contract.ts and lib/verify.ts define the shared schema, spans and local rules.
- lib/review.ts contains the reducer, revision-checked reply transaction and shared output formatter.
- components/Review.tsx keeps the uncommitted preview inside the dialog. Cancelling drops it.
- tests/ contains synthetic checks. See [verification notes](VERIFICATION.md).

Vercel is connected to this public GitHub repository. Pushes to main can deploy production. Restore a previously verified deployment from the Vercel project if needed, then rerun the live walkthrough and recovery scripts on the public alias.

## Working conventions and credits

Use a focused branch, reproduce defects in tests, and rerun lint, typecheck, tests and build before merging. Record the revision, mode, observed failure and next action. Keep secrets, private client content and organiser forms out of Git.

The project owner supplied the product checklist and configured the server credential. OpenAI Codex assisted with implementation, testing, deployment and documentation. Gemini suggests items at runtime. Reviewers approve each decision. See [release verification](VERIFICATION.md), [production screenshots](evidence/production) and [commit history](https://github.com/subhranikkar-asgard/BriefReady/commits/main). No user-study or productivity result is claimed.

DM Sans and Source Serif 4 use SIL Open Font License 1.1. Lucide React includes ISC and third-party notices. See [asset notices](NOTICES.md) and each installed package for its licence.

The glass wallpaper was created for BriefReady with OpenAI image generation and encoded as WebP. The interface uses custom SVG artwork, translucent controls and CSS motion with a reduced-motion preference.
