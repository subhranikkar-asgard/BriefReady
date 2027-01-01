# Post-upgrade bug review

Pre-release checks started from `f09141eb164fa5555ad70ddb8edabff5ede06603` on main, the previously verified production release. Tracked files were clean. Work took place on `stabilization/post-upgrade-review`. The [earlier report](STABILIZATION.md) explains the original fixes. The PDF preview defect BR-01 was already fixed and its viewer was left alone.

## Reproductions and changes

| Issues | Baseline observation | Fix and evidence |
| --- | --- | --- |
| BR-02, UX-20 | A Bengali title downloaded as `Client-ব-ল-প-রকল-প.pdf`. Removing marks broke the spelling. | Draft and ExportCenter share a Unicode filename helper in lib/handoff.ts. It preserves graphemes and bounds the stem by bytes. The browser downloaded `Client-বাংলা-প্রকল্প.pdf`. |
| BR-03, UX-08, UX-10, UX-19 | A cart requiring a deferred catalog could score 100. A deferred task’s own stale links could also block other work. | lib/analysis.ts separates deferred work from active checks. An active item requiring it now blocks readiness. lib/document.ts flags the deferred prerequisite. The baseline failed both readiness regressions. |
| BR-04, UX-01, UX-11 | After editing a launch question in Questions, Review opened the old wording. Saving it reverted the brief. | Review and Manager use the edited wording in the editor, search and blocker list. The browser test saves through Review and checks the detailed document. An independent PDF reader found the updated question. |
| BR-05, UX-13, UX-14, UX-21 | Explicitly including an optional section then resetting its text exposed “None recorded.” | ExportCenter explains empty sections. lib/document.ts omits blank content while keeping saved settings and manual text. The regression checks reset and undo. |
| UX-06, UX-17 | Internal documents repeated the same generated test measure for each item. | lib/document.ts groups identical defaults with their references, keeping authored measures distinct. Client references stay human-readable. |

The four unit regressions in tests/post-review.test.ts failed before the changes and passed afterwards. The Chrome regression in tests/post-review.mjs recorded the original question reset and filename corruption, then passed. Before and after captures of Request, Review, the editor, Brief and desktop and mobile export are in the ignored test-results/br-before and test-results/br-after folders. No styling, storage schema, credentials, signed records or CSP changes.

## Existing fixes checked

| Issues | Disposition and checks |
| --- | --- |
| BR-01, BR-02, BR-08, UX-21 | Direct download, double-click guard, secondary Markdown and Print, single preview, client/internal mode switching, section controls and CSP checks passed in studio and engineering. No new viewer. |
| BR-03, UX-10 | Existing sign-off placement, draft acknowledgement and normal ready path retained. The readiness and studio scripts exercise both states. |
| BR-04, UX-01, UX-20 | Named project rename, title overrides, duplication and isolated client/internal content retained. Checked by readiness, studio and unit tests. |
| BR-05, UX-13, UX-14, UX-17, UX-19 | Existing count summary, optional defaults, readable client references and deferred scope retained. Verified against compact output, sign-off seed and detailed export. |
| BR-06, UX-02, UX-07 | Autosave, cross-tab conflict, recovery, export on failure and the actions menu already present. Storage, interaction and handoff cover these paths. |
| BR-07, UX-03, UX-12, UX-15, UX-16 | Existing light-only design, risk filter, expandable evidence, group behavior and command navigation retained. Manager, checklist and engineering exercise these paths including saved dark preference and mobile checks. |
| UX-04, UX-05, UX-09, UX-11, UX-18 | Existing versions, activity labels, contextual links, example confirmation, isolated tutorials, linked questions and static checklist label retained. Checked in source and the manager, handoff, checklist, context and fight workflows. |

## Verification

Baseline build, lint, typecheck and 76 tests passed on f09141e in the preceding release run. The local candidate reused installed lockfile dependencies on Node 26.15.1. Production build, lint, typecheck and 80 tests passed. No dependency or configuration changes.

Twelve Chrome scripts passed against the local production server on 127.0.0.1 port 3123. Run `node tests/<name>.mjs` for post-review, readiness, engineering, studio, storage, manager, interaction, checklist, handoff, context, agreement and fight. Set CHROME_CHANNEL to chrome for engineering. The two-browser agreement test covered the second signature and changes. For the independent check, run `python tests/verify_exports.py` with pypdf installed after studio.

A separate Chrome scenario added a catalog, set it to Won't Have and linked the website to it. The score dropped below 100, the agreement stayed in draft and the detailed document flagged the prerequisite. Removing the link restored 100 and the normal approval path. The first run of this extra check tried to reopen Brief from Brief itself. Returning through Review before replaying the ready path fixed that test navigation.

The local pre-release checks excluded live provider calls, Firefox, WebKit, physical devices, rollback rehearsal and the separate final testing checklist. See the [release checks](https://github.com/subhranikkar-asgard/BriefReady/actions/workflows/ci.yml) for the CI browser matrix.

Independent PDF checks used pypdf and Poppler. The restaurant client and internal downloads had five pages each and the print copy had three. The private marker stayed in the internal copy. Rendered pages showed the Bengali cover title, revised question, long body and final approval checklist. Some PDF readers warn about complex-script mappings when extracting Bengali text. The rendered title is readable.

## DOC-01 manifest

- Updated README.md, FEATURE_TRACKER.md and VERIFICATION.md to link the current evidence without rewriting archived results. Updated STUDIO.md with deferred scope and section reset behavior. Added this report.
- Kept STABILIZATION.md, Fight_Club_BriefReady_Checklist.md, FIGHT_VERIFICATION.md and evidence images as historical evidence. Kept DEMO.md and .github/ROLLBACK.md for their distinct walkthrough and recovery instructions.
- Kept NOTICES.md for attribution, .env.example for optional server settings and the existing CI, lockfile and package configuration. No obsolete guide required deletion.
