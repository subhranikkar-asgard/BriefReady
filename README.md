# BriefReady

[Open BriefReady](https://briefready-brown.vercel.app/) to turn a client message into a scope, open questions and a freelancer checklist. Built with Next.js App Router, React, TypeScript, Tailwind CSS, Zod, Dexie and pdfmake.

## From request to sign-off

1. **Request** accepts English text. Try the bakery example or open **More examples** for photography, school and a separate restaurant project. Choose local rules or Gemini when configured.
2. **Review** links proposed decisions to quotes. Check the evidence before approving. Preview the effect of replies. **Manage scope** covers priorities, questions, dependencies, risks and versions. Readiness checks more than decision progress.
3. **Brief** gives a compact copy, email and Markdown. **Edit & export** creates a detailed client or private internal document. Download PDF directly, open **Preview document** to read it or choose **More export options** for Print and Markdown. Check edited sections before sharing.
4. Prepare an optional agreement below the brief. A draft requires acknowledgement. Exchange the latest signed file privately between separate browser profiles. Both parties must sign a proposal or price adjustment. The browser key does not verify personal identity. Payments happen outside BriefReady.

## Run locally

Use Node.js 26.13.1 as in CI and npm with the committed lockfile.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). No credential is required for local rules or manual review. For Gemini, copy [.env.example](.env.example) to `.env.local`, set the server-only `GEMINI_API_KEY` and restart. Never commit credentials.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start -- -H 127.0.0.1 -p 3123
```

With the keyless production server running, use a second terminal for `npx playwright install chromium` and `node tests/engineering.mjs chromium`. See the [studio guide](STUDIO.md) for more tests, deployment and [rollback](.github/ROLLBACK.md). Pushes to main can deploy production.

## Data and limits

- Projects autosave in IndexedDB in the current browser profile and origin. Wait for **Saved**, then reopen via **Projects**. Use **Project actions** for backups and management. **Settings & data** has an optional temporary tab copy during review. Project JSON includes private history and notes. Store it securely. Clearing site data also destroys local signing keys.
- Analyse in Gemini mode sends the current message through `/api/analyze` to Google. Use fictional or redacted content and check your provider's current data terms. Local rules and manual review work without provider access. Always check suggestions against the original.
- Input limit is 10,000 UTF-16 units. The API also caps JSON at 65,536 bytes and checks a 30,800-byte UTF-8 text budget. Each process allows four active analyses. Ten provider attempts per minute include retries. Configure both optional Upstash variables to share that quota across instances. Invalid shared settings or store outages stop Gemini calls.

[Walkthrough](DEMO.md) · [Current fixes and evidence](STABILIZATION.md) · [Feature tracker](FEATURE_TRACKER.md) · [Historical results](VERIFICATION.md)

## Credits

OpenAI Codex assisted with implementation and testing. The wallpaper was generated for BriefReady with OpenAI image generation and encoded as WebP. See [asset notices](NOTICES.md) for DM Sans, Source Serif 4 and Lucide and consult installed packages for their licences.
