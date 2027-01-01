# Production rollback

Rehearsal status for the stabilization branch is NOT RUN. Keep the same origin and profile for testing. Use synthetic records only. Download private backups before any real migration. Signed files cannot restore a lost signing key.

1. Record the failing deployment ID and the last healthy production commit in Vercel. Pause promotion while investigating.
2. Build the candidate on 127.0.0.1 port 3123 and the last healthy revision in a separate checkout on port 3126. Use npm ci, npm run build and npm start with the appropriate port. Leave provider credentials unset.
3. Run `ROLLBACK_SITE=http://127.0.0.1:3126 node tests/engineering.mjs`. It swaps builds on reload while retaining the synthetic project in the same browser origin. Check recovery, decisions and compact export. The script expects the prior compact download label on the older build. Verify its detailed export separately. If incompatible, keep the current deployment and prepare a forward fix. Never clear user storage.
4. Verify the previous deployment in preview. An authorized owner can then use Vercel Instant Rollback to the verified deployment. Confirm the production alias and SHA, then run `SITE=https://briefready-brown.vercel.app node tests/engineering.mjs` in a fresh browser context. Record the outcome before resuming promotion.
