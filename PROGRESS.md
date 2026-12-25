# Follow-up · Customizable command center

Shortcuts now searches and runs 16 workspace actions. Assign Alt + Shift plus a letter key (Option + Shift on Mac), remove a binding, or clear all custom bindings. Choices stay in this browser on this device. Conflicting keys are disabled. Custom bindings do not run inside text fields or while a task page is open. Browser and operating-system shortcuts can take priority. Viewer permissions apply to command actions.

Build, formatting and type checks passed. The complete browser suite passed 101 tests before the final physical-key compatibility adjustment. All three shortcut tests passed again after that adjustment. Fresh unit and integration checks passed 53 and 14 tests respectively. No new dependencies.

# Follow-up · Landing navigation and catalogue reliability

The [expansion guide](docs/EXPANSION.md) covers the runtime and release checks. Landing branding now returns to the page top in preview and static exports. Discover searches in a worker and preserves Zotero selections across filters. The MongoDB projection limits public metadata and the read-only connection check reports whether the live source works independently of the snapshot.

# Expansion · [Five follow-up stages](docs/EXPANSION.md)

The catalogue, import, analysis, terrain and landing-page work is tracked in separate commits. See the guide for runtime configuration and external validations. Local accounts continue to use SQLite.

# Follow-up · [Review across all 12 stages](docs/POST-STAGE-AUDIT.md)

Atlas now feeds Data lab and Notebook. The review covers repeat imports, provenance, chart citations, permissions, Markdown formatting and rights review. No new dependencies. See the linked audit for checks and limitations.

# Stage 12 · Release review

Version 0.12.0 · 25 December 2026 · [Open the workspace](http://127.0.0.1:5185/) · [Acceptance checks and rollback](docs/STAGE-12-REVIEW.md)

Local review is ready. Hosting, commercial trials and expansion require owner decisions. The mark and NOESIS name return to the current project’s default view. Task pages replace dialogs, mobile navigation and graph details fill the available space, and the connection guide lives above the canvas. Inline choices protect pending notebook work. No new runtime dependencies.

The clean release exercise at af5bdbc passed 49 unit tests, 13 integration checks, 86 Chromium tests, migrations from schemas 1 and 2, a previous-client restore and the dependency audit. A follow-up adds home navigation, an additional interaction test and a repeatable performance check. GitHub Actions records the exact result for each pushed revision.

# Stage 11 · Reader pages

Build 0.11.0 · 25 December 2026 · [Review guide, evidence and rollback](docs/STAGE-11-REVIEW.md)

**F21 / AC16** · The public-facing introduction, Bay Area worked example, anonymous snapshots, download and sitemap run on loopback. Release requires paragraph selection, source checks and a human rights review. Search indexing is disabled. Schema 3 clears releases on archive or trash. No paid trial or external publication took place.

# Stage 10 · Shared projects

Build 0.10.0 · 25 December 2026 · [Local accounts](http://127.0.0.1:5185/?account) · [Review, screenshots, migration and rollback](docs/STAGE-10-REVIEW.md)

**F20 / AC15** · Grant access to one project, inspect changes to the shared brief and canvas, resolve stale edits, reconnect and revoke. SQLite schema 2 adds scoped grants and a bounded activity history. The account directory uses an inline control and the existing comparison view. There is no external invitation or hosted synchronization.

- Clean staged source via `git checkout-index --all --prefix=../../work/clean-stage-10/`. Ran `npm ci --ignore-scripts --no-fund --prefer-offline`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm test` (49 passed), `npm run integration` (10 passed), `npm audit --audit-level=moderate` (zero findings), `node tests/rollback.mjs ../standalone-stage9-review/dist` (compatible restore passed) and `npm run e2e -- --reporter=list tests/accounts.spec.mjs tests/sharing.spec.mjs` (12 passed). Entry JS 72.10 kB gzip versus 71.78 kB in Stage 9.
- Browser checks used separate temporary accounts. The first run identified a heading order issue and an incorrect test locator. Corrected both. Checked visible role controls, stale drafts, history, live revocation, dark and small screens, failed saves, restore and purge. Guests can keep downloaded files. Access rechecks depend on connectivity. This local build has no independent security certification.

# Stage 9 · Street shadow study

Build 0.9.0 · 24 December 2026 · [Try the study](http://127.0.0.1:5185/?shadows) · [Method, controls, validation and rollback](docs/STAGE-9-REVIEW.md)

**F18–19 / AC14** · Compare a proposed building and the 12 m baseline. See the wall and path together in 3D, check the footprint in plan and read the exact area in a table. The assumed model is separate from the selected county climate observation. [3D](docs/stage9-study.png) · [Plan](docs/stage9-plan.png) · [Sensitivity](docs/stage9-table.png) · [Dark phone](docs/stage9-phone.png)

- `shadowModel.ts` computes the sun direction, finite wall shadow, clipped path area and ±1 m sensitivity. `ShadowStudy.tsx`, `ShadowScene.tsx` and `shadow.css` use the existing interaction controls and Motion, an SVG projection and native range controls. No new library, tiles, location tracking, API key or external model is needed.
- `GeoActions.tsx`, the project schema, exports, account validation and backups preserve the model and inputs with a single item. A geographic record needs Stage 8 and a scenario needs Stage 9. Keep previous database and browser backups for rollback. The supplied review build contains both stages.
- Verified a 45° reference, 56 sampled shadow comparisons and 27,000 combinations of latitude, month, time and setback. Fixed a rounding discrepancy at a fully covered edge by computing the slope directly from the horizontal sun direction. The model has no professional or field validation. It supports geometry comparisons only.
- Windows, Node 24.22.0. Copied staged source with `git checkout-index --all --prefix=../../work/clean-stage-9/`. Ran `npm ci --ignore-scripts --no-fund`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm test` (49 passed), `npm run integration` (9 passed), `npm audit --audit-level=moderate` (zero reported vulnerabilities) and `node tests/rollback.mjs ../standalone-stage8/dist` (previous build restored compatible data).
- `npm run e2e -- --reporter=list tests/atlas.spec.mjs tests/shadow.spec.mjs` passed all nine geographic browser tests, including restore, keyboard input, projection changes during motion, axe scans and disabled GPU. Verified viewer access and retry when an edit permission check is slow or unavailable in `tests/accounts.spec.mjs`. The full 78-test browser command is `npm run e2e -- --reporter=list`. All 78 passed in the Windows checkout. The first Linux run caught intermittent keyboard focus in Ask sources. Focus now follows the React commit for each result or draft instead of assuming it mounts within one frame. The next Linux run passed the focus check and caught a resize during Data lab startup. Sidebar state now synchronizes with the media query before paint and on breakpoint changes. The phone test checks access to its navigation button at every width. The [GitHub workflow](https://github.com/dhruvmx/NOESIS/actions/workflows/ci.yml) records the full regression result for each push.
- At identical gzip settings the initial JS with preloads was 194,622 bytes for Stage 7, 197,978 for Stage 8 and 205,848 for Stage 9. Atlas and the study share a separate 9.57 kB gzip JS chunk. The map file loads only in Atlas. `node tests/geo-perf.mjs` measured 60 input-to-next-frame intervals per view after warmup. With GPU disabled at 390 × 844, 95th percentiles were 17.7 ms for 3D, 17.8 for plan and 17.9 for Atlas. Under simulated 4× CPU slowdown these were 58.2, 79.2 and 101.6 ms. This run shared the machine with build jobs. The slower simulation can skip frames. No physical low-power device was available.
- The extracted ZIP passed the nine geographic tests and the separate Stage 8 build passed the four Atlas tests. A second reader compared the live map and ranked table to every field in the raw NOAA slice in both units. All 1,080 comparisons matched. Independent JPL solar elevation produced a 3.5 percentage point difference in the illustrative noon example, documented in the guide. The on-device simulation repeated with the build jobs stopped, producing 95th percentiles of 17.6, 17.8 and 17.9 ms at normal speed and 59.7, 50.3 and 80.1 ms with 4× CPU throttling for 3D, plan and Atlas respectively.
- The owner requested a review pause here. Stage 10 remains outside this release.

# Stage 8 · Public data in geographic context

Build 0.8.0 · 24 December 2026 · [Atlas](http://127.0.0.1:5185/?atlas) · [Source register, reproduction and rollback](docs/STAGE-8-REVIEW.md)

**F16–17 / AC13** · Compare monthly county estimates in a map and table, then trace one number back from a brief. The owner confirmed GodsEyeView and requested independently sourced data alongside it. The selected Census pack supplies boundaries and NOAA supplies temperature estimates. No added UI dependencies. [Desktop](docs/stage8-atlas.png) · [Phone](docs/stage8-phone.png)

- Rebuilt the extracts with `python tools/prepare_bay.py ../../work`. Checked the three source digests, nine IDs and names and all 540 joins. The fixed release cannot answer a live-weather or individual location question.
- Ran `npm run format`, `npm run build`, `npm run lint`, `npm test` (44 passed), `npm run integration` (8 passed), `node tests/rollback.mjs ../../work/standalone-stage7/dist` (compatible restore passed) and `npm run e2e -- --reporter=list tests/atlas.spec.mjs` (4 passed). Built Atlas chunk about 5 kB gzip excluding CSS, boundary file and shared code.
- Corrected month naming and a shared PDF selector that could intercept map input. Verified pointer and keyboard selection, unavailable and modified files, manual backoff, empty filter, map/table agreement, reduced motion, 320 px reflow, axe checks, saved citations and restore between isolated profiles. Tested in Chromium with GPU disabled. No external service retry or device fleet was required.
- Compatible projects keep their original schema. New snapshots need Stage 8 or later. Keep private backups before switching builds. The owner requested Stage 9 in the same review pass.

# Stage 7 · Reproducible notebooks and workspace interactions

Build 0.7.0 · 24 December 2026 · [Notebook](http://127.0.0.1:5185/?notebook) · [Review and rollback](docs/STAGE-7-REVIEW.md)

**F15 / AC12** · Starting with a Data lab revision, run a small analysis locally, inspect the results and logs, save an immutable record and reproduce the example after transfer. The owner also requested an interaction pass across NOESIS.

## What changed

- `src/Notebook.tsx` and `src/notebook.css` provide a six-cell sequential editor, keyboard run command, cancel and error recovery, source metadata, random seed and per-cell results. Saving is explicit. A draft cannot keep stale output. Data lab, item details, the project list, search, canvas and graph reference the same project items.
- `src/notebookRunner.ts`, `public/notebook-frame.html`, `src/notebook.worker.ts` and `src/runnerLimits.ts` separate table preparation from cell execution. The application hands an opaque frame a pinned, self-contained worker. QuickJS runs inside that worker with a two-second interrupt, an 8 MiB guest heap, a stack cap, constrained output and a separate five-second watchdog. The frame has a hashed launcher, no same-origin permission and no network connections. The parent checks the channel's response and removes the frame on completion or cancellation.
- `src/notebookModel.ts`, `src/notebookProject.ts`, `src/domain.ts`, `src/backups.ts` and `server/validation.mjs` enforce the revision link and record sizes. Restore and account writes check input and code fingerprints without running any cells. The replay check compares code and seed, data, runtime version, worker bytes, every result and the log. The minimal snapshot includes the pinned dataset family up to that revision and excludes unrelated project material. No database migration or external service is required.
- `src/interaction.tsx` and `src/motion.css` combine [Animate UI](https://animate-ui.com/docs/react) with customized [shadcn/ui components](https://ui.shadcn.com/docs/components/radix/button). Package versions are locked. The app includes the license texts in [third-party notices](THIRD-PARTY-NOTICES.txt). All six native confirmations became explicit in-page choices. Add expands under the header. Short tasks open along the edge with keyboard focus containment. Feedback stays in the page. The workspace and Data lab use a moving selection. Motion respects reduced motion and preserves stationary grid and canvas coordinates.
- [Editor](docs/stage7-editor.png) · [Results](docs/stage7-results.png) · [Recovery](docs/stage7-error.png) · [Phone](docs/stage7-phone.png) · [Inline choice](docs/stage7-inline.png) · [Action row](docs/stage7-actions.png) · [Settings](docs/stage7-panel.png)

## Verification

Windows · Node 24.22.0 · npm 11.19.1 · Playwright Chromium. Staged files copied via `git checkout-index --all --prefix=../../work/clean-stage-7/`. The clean checkout and local build produced byte-identical client and server files. Test profiles use temporary or memory-only data. The practice CSV is fictional.

| Check | Evidence |
| --- | --- |
| `npm ci --ignore-scripts --no-fund`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm audit --audit-level=moderate` | 128 packages installed. Formatting, typing and both builds passed. No vulnerabilities reported. Initial JS including preloads totals about 197 kB gzip compared with 134.55 kB for Stage 6. Separate cacheable React and interaction bundles account for most of the initial bytes. Notebook loads separately at 6.93 kB gzip. Its 730.59 kB worker loads for execution or comparison with a stored run. |
| `npm test` and `npm run integration` | 40 unit tests and 8 integration checks including the parent passed. Restores, fingerprints, package scope, limits, static frame authorization, account isolation and transactions are covered. The 10,000-record scan took 28.9 ms on this run and 18.6 ms on the preceding build, compared with 23.5 ms in Stage 6. |
| `npm run e2e -- --reporter=list` | The notebook baseline passed all 64 scenarios before the interaction pass. The expanded suite adds four motion, reflow and focus scenarios. The baseline recorded 24 distinct pan updates and 30.0 samples/s with a maximum gap of 33.4 ms on the 500-item canvas, compared with 24 updates, 29.4 samples/s and 49.9 ms for Stage 6. |
| `npm run e2e -- tests/interaction.spec.mjs --repeat-each=2` | All eight checks passed on the review build using a separate test port. Rapid view changes, keyboard traversal, panel positioning, return focus, privacy on cancel, 320 to 1440 CSS pixels, motion enabled, reduced motion and targeted dark-mode axe checks. |
| `npm run e2e -- tests/notebook.spec.mjs` | All 10 passed on the review build. The sample matched in two fresh profile contexts. Seventeen observations gave a mean of 180 ÷ 17 and six group means of 8, 12, 6, 14, 17 and 4.5 minutes. A changed result was detected on rerun. An imported loop with a recomputed code digest stayed locked. The stop-to-feedback check for a live loop took 63 ms, a second run timed out, a 16 MiB allocation failed, and a subsequent run succeeded. An attempted fetch produced no external request. Account access denial, stale inputs, output caps, a draft without results, phone reflow and high-contrast editor geometry were checked. |
| `node tests/rollback.mjs ../standalone-stage6/dist` from the clean checkout | Stage 6 opened a compatible export with two PDFs, three original citations and an answer link. A separate two-service exercise sent a chart from Stage 6 to Notebook, returned the compatible schema 3 backup to Stage 6, and rebuilt the same chart. A mixed schema 4 project reproduced its run in a fresh profile. A second local user with viewer access could read and export the notebook. Ctrl+Enter did not run it. |

**Corrections during review** · An inherited frame policy blocked the first launcher. A separate hashed frame fixed it while preserving the main page policy. Fixed heading order, soft wrapping, forced-color editor height, lost work on navigation, premature save feedback and a selection layer that could cross the view labels. Tests now distinguish the action row from similarly named board controls and scope browser theme setup to the top document.

**Limitations and rollback** · Only the approved example can replay from a fresh profile. Custom code from previous sessions and imported projects remains read-only pending independent security review. Guest limits exclude the host process. Fingerprints do not authenticate authors. Browser leave-page protection still applies to unsaved work. Physical phones, other browser engines, screen-reader sessions, hostile-code certification and a hosted deployment were not tested. Stop the service and use the preserved Stage 6 build with its own profile and data directory for rollback. Keep notebook backups on Stage 7. See the [guide](docs/STAGE-7-REVIEW.md) for exact steps. Review before Stage 8.

# Stage 6 · Data and reproducible charts

Build 0.6.0 · 24 December 2026 · [Data lab](http://127.0.0.1:5185/?data) · [Review guide](docs/STAGE-6-REVIEW.md)

**F13–14 / AC11** · Import a typed CSV, check units and missing values, calculate a column, chart a bounded grouped query, place that chart on the project canvas and cite a specific result. The practice question compares shade on equal-duration walks. [The original CC0 example](src/shade.csv) contains 18 fictional records and one deliberately missing value.

## Design and data decisions

- The preview shows raw rows, field mappings and source details before import. Data lab uses the existing DM Sans type, neutral canvas, white paper and violet controls. A single horizontal chart and equivalent table share the same result. Signed bars meet at zero. On narrow screens the settings follow the preview, and horizontal scrolling stays within the table.
- `src/csv.ts`, `src/formulas.ts`, `src/analysis.ts` and the calculation worker handle bounded input. Imported CSV text cannot invoke formulas. Numeric edits use a small expression grammar. The query builder supports one predicate, grouping, aggregation, ordering and a limit. `src/chartQuery.ts` provides a parameterized SQLite equivalent using positional columns. There is no arbitrary query or script execution.
- `src/tableModel.ts`, `src/domain.ts`, the reader, canvas, graph and brief use project item IDs. Each revision retains the original file, mapping, credit and rights alongside its own edit map. Charts retain their query and group totals. A row locator distinguishes citations to different groups from the same chart. Source text, cell changes and the cited results remain inspectable. The project and account data stores did not require new database tables.
- `src/backups.ts` validates the project and recomputes charts on import. `server/validation.mjs` repeats the calculation on account writes and locks existing dataset and chart payloads. The account client checks for the new service version. Original datasets stay in this browser or the chosen local account. No new dependency, external request or paid provider is needed.
- [Preview](docs/stage6-import.png) · [Chart](docs/stage6-chart.png) · [Cell edits](docs/stage6-grid.png) · [Canvas](docs/stage6-canvas.png) · [Reader](docs/stage6-reader.png) · [Phone preview](docs/stage6-phone-import.png) · [Phone chart](docs/stage6-phone-chart.png) · [Phone grid](docs/stage6-phone-grid.png)

## Verification

Windows · Node 24.22.0 · npm 11.19.1 · Playwright Chromium. Clean source extracted with `git checkout-index --all --prefix=../../work/clean-stage-6/`. Browser tests used a memory-only service on port 5193 and fresh profiles. The integration suite used a temporary database. Screenshots used `NOESIS_EVIDENCE` outside the project.

| Check | Observations |
| --- | --- |
| `npm ci --ignore-scripts --no-fund`, `npm run lint`, `npm run typecheck`, `npm run build` | 118 packages installed. Formatting, strict TypeScript and both builds passed. Main client JS 134.55 kB gzip compared with 131.33 in Stage 5. Data lab loaded separately at 10.25 kB gzip. Calculation worker 103.37 kB uncompressed. |
| `npm test` | 35 passed. Nine data tests cover arithmetic, blank and zero values, negatives, non-ASCII text, units, cycles, CSV escaping, spreadsheet injection, forged rows and original revision integrity. All 60 SQLite comparisons matched. The 10,000-item search took 23.5 ms compared with 19.5 ms in the previous run. |
| `npm run integration` | 8 passed including the parent. Tenant boundaries, roles, revocation, transactions, assets, rollback, persistence and recovery. |
| `npm run e2e -- --reporter=list` | 54 passed in 3.1 minutes. Seven new scenarios cover the chart/table agreement, filtered results, independent restore and rejected tampering, a precise row citation, formula dependencies, editing, stale warnings and undo, safe and raw exports, denied access, cancellation, a separate viewer, dark mode, touch, keyboard input, targeted axe checks and reflow to 320 CSS pixels. The 500-placement canvas had 24 distinct updates, 29.4 samples/s and a maximum gap of 49.9 ms. Stage 5 recorded 24, 30.0 and 33.4 ms respectively. |
| `node tests/data-benchmark.mjs` with `npm start` | Synthetic CSV with 2,000 rows, 20 columns and 217,630 bytes. Import, chart, grid and navigation to T2000 took 449 ms. Chromium reported no main-thread long tasks of 50 ms or more. Page JS heap snapshots were 5.03 MiB before and 13.72 MiB after. Cancel to next animation frame took 10.9 ms, then retry succeeded. An earlier run took 633 ms and 6.5 ms respectively. The heap values are page snapshots on one machine. Peak process and worker memory were not measured. |
| `node tests/rollback.mjs ../../work/standalone-stage5/dist` | Stage 5 restored a compatible schema 2 export with two PDFs, four verified source locations and edited brief text. A separate forward test imported a Stage 5 answer into Stage 6, then checked two distinct row citations from a single chart at 720 × 450 CSS pixels and 2× device scale. |
| `npm audit --audit-level=moderate` | No vulnerabilities reported for the pinned lockfile. |

**Corrections during review** · Fixed keyboard focus after adding a column, citation selection after navigating back from the brief, an inaccurate comparison that depended on property order, and table drafts disappearing on tab changes. Corrected a hand-written arithmetic expectation and targeted dropdowns by their rendered accessible names. The previous release ZIP retains its original SHA-256 digest.

**Boundaries** · The CSV scope uses Text and Number fields with explicit decimal marks. Parquet, arbitrary SQL, automatic unit conversion, general spreadsheet compatibility and notebook execution are outside this build. Floating-point results and label-based units require judgment. The sample is synthetic. Physical phones, other browser engines, live assistive technology, and spreadsheet behavior across third-party applications remain untested. Unsaved table drafts last only in memory.

**Rollback** · Preserve schema 3 backups for Stage 6. Follow the [recovery steps](docs/STAGE-6-REVIEW.md#rollback) before returning to Stage 5 with the prior profile and service snapshot. Stage 7 is awaiting owner review.

# Stage 5 · Answers grounded in evidence and graph review

Build 0.5.0 · 23 December 2026 · [Ask sources](http://127.0.0.1:5185/?ask) · [Project graph](http://127.0.0.1:5185/?graph) · [Review guide](docs/STAGE-5-REVIEW.md) · [Example graph](http://127.0.0.1:5185/?example=graph)

**F11–12 / AC10** · Completed for local passage retrieval, extractive answers, uncertainty and reviewable relationship suggestions. Live model evaluation remains unrun. The reader must choose what to accept. No new paid provider, private transfer, account, library credential or additional dependency was introduced.

**Follow-up to the original references** · The separate graph work follows the source-question checkpoint `fa3622a`. The original ninth gallery image exposed a missing network view. This build adds a graph, incoming and outgoing links, a tag browser, last-edit calendar, inspector, graph-to-reader navigation and a source-specific path into Ask. The separate Shade atlas example contains 151 items and 270 explicit links. References were used for direction. The graph reflects only the active project. The scope review is in the [guide](docs/STAGE-5-REVIEW.md#reference-review-and-boundaries).

## Changes and persistence

- `src/evidence.ts`, `src/Ask.tsx` and `src/ask.css` separate search, passage selection, answer preview and acceptance. Quotes are checked against source ID, revision, page, offset and exact content. The existing reader previews a temporary passage without creating a record. Account actions check current role and workspace version through `src/remote.ts` and `src/storage.ts`.
- The accepted brief uses the existing Markdown markers and exact highlights. A suggested relationship requires its own action. Declining the connection and declining the draft are independent. No project or database schema change is required. The current browser address remains port 5185.
- `src/network.ts`, `src/layout.ts`, `src/layout.worker.ts`, `src/NetworkMap.tsx`, `src/Graph.tsx` and related styles index and render the records. Larger layouts use numeric indices in a dedicated worker. The calendar uses the item's last edit in local time. Dragging a dot changes only the transient graph layout. The existing project, canvas, reader, brief and exports use the same item IDs.
- [Question view](docs/stage5-ask.png) · [Answer](docs/stage5-answer.png) · [Disagreement](docs/stage5-conflict.png) · [Phone answer](docs/stage5-phone.png) · [Project graph](docs/stage5-graph.png) · [Larger graph](docs/stage5-atlas.png) · [Phone graph](docs/stage5-graph-phone.png).

## Verification

Windows · Node 24.22.0 · npm 11.19.1 · Playwright Chromium · fresh reduced-motion contexts. Used `git checkout-index --all --prefix=../../work/clean-stage-5/` from the staged project, with the optional benchmark added separately to the same clean directory. Evidence was saved outside Git using `NOESIS_EVIDENCE`. The regression suite used a memory-only service on 5193 and temporary databases. Production client and service files were compared byte for byte against the clean build.

| Command | Result |
| --- | --- |
| `npm ci --ignore-scripts --no-fund`, `npm run lint`, `npm run typecheck`, `npm run build` | 118 packages installed. Formatting, strict TypeScript and both builds passed. Main JS 131.33 kB gzip compared with 130.38 in Stage 4. Lazy Ask 4.25 kB, evidence 3.45 kB, Graph 9.65 kB, graph example 3.16 kB gzip. |
| `npm test` | 26 passed. Includes source authorization, stale editions, invented locations, Unicode offsets, instruction-like content, unsafe Markdown, duplicate saves, mixed results, conflict review, a zero spending limit, cancellation, retry and graph layouts. The 10,000-record text scan took 19.5 ms compared with 23.6 in the last Stage 4 run. |
| `npm run integration` | 8 passed including the parent. Permission matrix, cross-workspace denial, revocation, transactional rollback, snapshots, restore and purge. |
| `npm run e2e -- --reporter=list` | 47 passed in 2.6 minutes. Includes six answer scenarios and six graph scenarios, access failure, targeted axe checks, restored citations, dark mode, keyboard and touch, and reflow down to 320 CSS pixels. The 500-placement canvas recorded 24 distinct updates, 30.0 samples/s and a 33.4 ms maximum gap. Ten list filters took 15–28 ms each. |
| `node tests/rollback.mjs ../../work/standalone-stage4/dist` | Passed. The Stage 4 build from the preserved ZIP reopened a Stage 5 account export with an added answer and exact new PDF region, the prior three citation locations, both original files, CSL title and edited brief. |
| `npm audit --audit-level=moderate` | No vulnerabilities reported for the lockfile. |
| `npm start` and, from a second terminal, `node tests/graph-benchmark.mjs` | Fresh Chromium profile at 1440 × 900. For 10,000 items and 30,000 links, graph opened in 1,263 ms. Fifteen automated drag movements took 293 ms, 533 ms through the next paint checks. Search then isolated the expected item. These are single-device observations. |

## Evidence evaluation and remaining risks

The [offline evaluation](tests/evidence.test.mjs) includes synthetic records, a short published excerpt, a local summary and the PDF fixture. The expected text appeared in the top passage in 10 of 10 known-answer cases. All five deliberately unanswerable questions returned no passages. All ten accepted test quotations had matching source anchors. The suite rejects altered or off-list citations and treats hostile source text as data. The local model doubles exercised failures and refused a nonzero cost before the adapter ran.

These results test a small English fixture set. They do not certify factual correctness, evaluate a live generative model or establish broad recall. Lexical overlap can miss paraphrases or find irrelevant passages. Direction changes are review cues that can reflect different locations or time periods. Verify source quality, measures, scope, conflicts and redistribution rights manually. No private model transfer or live provider credentials were used in Stage 5. Physical phones, screen readers and other browser engines remain untested.

**Corrections** · Fixed the citation and date accessible names, graph heading order, a keyboard action that immediately closed the reader, small-screen panel behavior, label placement and a brittle test that assumed result position. The first large-graph drag took 2,469 ms. Drawing grouped edges and moving the rendered surface while dragging reduced that time in subsequent runs. Tests verify touch input, undo, brief export, and that graph exploration leaves canvas coordinates intact.

**Rollback** · Retain the private export and [account snapshot](docs/04-local-accounts.md) before switching services. The [Stage 4 rollback procedure](docs/STAGE-5-REVIEW.md#rollback) needs a separate installation directory. The Stage 4 ZIP was left unchanged. Stage 6 awaits review.

---


# Stage 4 · Research library and discovery

Build 0.4.0 · 23 December 2026 · [Open Discover](http://127.0.0.1:5185/?discover) · [Review guide and rollback](docs/STAGE-4-REVIEW.md) · [Desktop](docs/stage4-discover.png) · [Phone](docs/stage4-phone.png) · [Import](docs/stage4-import.png) · [Update comparison](docs/stage4-changes.png)

F09–10 and AC08–09 now have working review paths. **Discover** opens a local reading list with a project shelf. Search Crossref explicitly or bring in selected Zotero collections. A file preview needs no connection. The permission decision for live private Zotero testing is still open.

## Implementation

- `src/bibliography.ts`, `src/library.ts`, `src/domain.ts` and `src/imports.ts` extend the existing reference. Structured citation metadata, provenance, sync versions and local comments are optional. Prior backups and SQLite project rows require no rewrite. The same item ID remains in use through an accepted update, including when a membership disappears.
- `src/providers.ts`, `src/Discovery.tsx`, `src/Review.tsx`, the reading list and styles add search, opt-in collection checks, metadata comparisons and a paged selection. Source details and edits live in the existing forms and reader. The client requires the new account service's records header to avoid sending structured edits through an older service. The launcher and service default to port 5185.
- Corrections during review included keeping a changed Crossref result accessible for comparison, suppressing unchanged membership details, restoring focus after a cancelled comparison and fixing ambiguous browser-test controls. Formatting was checked again after the final test edit.

## Verification

Node 24.22.0, npm 11.19.1, Windows, Playwright Chromium with reduced motion and fresh browser contexts. The in-memory service used port 5193. Integration tests also used isolated temporary storage. The final checkout came from `git checkout-index --all --prefix=../../work/clean-final-4/` with the formatted test refreshed from the index. Browser evidence was written to a separate folder via `NOESIS_EVIDENCE`. No dependency additions.

| Run | Result |
| --- | --- |
| `npm ci --ignore-scripts --no-fund`, `npm run lint`, `npm run typecheck`, `npm run build` | 118 packages installed. Formatting and TypeScript passed. The client and service build outputs matched the working tree byte for byte. Main JS 130.38 kB gzip versus 127.50 kB in Stage 3. Discover JS 9.71 kB gzip, provider module 3.86 kB gzip. |
| `npm test` | 17 passed. Covered CSL fidelity, invalid data, protected notes, overrides, removals, grant checks, paging, partial responses, rate limits, search and existing citation invariants. The 10,000-item text scan took 23.6 ms in this checkout and 14.7 ms in the earlier clean run. Stage 3 recorded 16.5 ms. These individual timings vary with machine load. |
| `npm run integration` | 8 passed including the parent test. Included disk restart and restore, roles, file authorization and transaction rollback. |
| `npm run e2e -- --reporter=list` | 35 passed in 2.0 minutes, including 8 discovery scenarios. Covered guest and account saves, citations, restored files, interrupted requests, keyboard use, axe scans, dark theme and reflow from 1,440 through 320 CSS pixels. The 10,000-record list filter took 12–22 ms over ten trials. The 500-placement board produced 24 distinct updates, 58.9 inputs/s and 30.0 samples/s with a 33.4 ms maximum gap. |
| `npm audit --audit-level=moderate` | No known vulnerabilities reported for the project lockfile. |
| `node tests/rollback.mjs ../../work/stage3-compat/dist` | The previous ZIP opened the imported title and edited brief, both PDFs and three exact citation locations from a new backup. |
| `node tests/public-providers.mjs --public` | Live Crossref returned six journal references. Public Zotero group 392292 listed 38 collections. Collection MX9FK9GQ returned three records at revision 4490. The next check fetched zero unchanged records. Public requests also succeeded in Chromium. |

In the running build, a separate anonymous Chromium context at 640 CSS pixels and 2× scale selected 20 of 21 file records across two pages. Focus returned to the heading, and undo and redo restored the counts of 2 and 22. This walkthrough and the sign-in screen generated zero third-party requests or uncaught page errors. Automated checks are limited to the tested browser and states. No physical phone or screen-reader session was used.

## Data, permissions and remaining risks

[Zotero's translator](https://github.com/zotero/translation-server/tree/dc641b4e03bd0ac9060ece42e4b823301475afbd) ran on loopback in a separate test directory after an isolated Zotero Desktop launch was blocked. A local harness posted bibliographic CSL to `/import` and the resulting data to `/export?format=csljson`. The [fixture](tests/fixtures/zotero-canopy.json) matched NOESIS output exactly, including ID, contributors, date, publication type, DOI and pagination. Zotero regenerated only the internal ID on reimport. No translator code, local profile, key, private planning file or account database belongs in the release.

Private Zotero access, revocation, rate limiting, multi-collection changes and errors were exercised with simulated responses. Only the public Zotero and Crossref reads were live. Before depending on the private connector, repeat the read-only test in an authorized sandbox. Linked comments are local to NOESIS, readable by fellow workspace members and omitted from CSL. Check the publisher's record for current status and rights. Metadata matching can be ambiguous. The preview requires an explicit choice for existing records.

**Rollback** · Preserve the Stage 4 backup and take a service snapshot before switching. See [the recovery procedure](docs/STAGE-4-REVIEW.md#recovery-and-rollback). Use a separate Stage 3 directory and a copy of the backup. Older exports may lose the new metadata, comments and provider links. The original Stage 3 ZIP is unchanged. Stage 5 awaits owner review.

---


# Stage 3 · Private accounts and storage

Build 0.3.0 · 23 December 2026 · [Review accounts](http://127.0.0.1:5184/?account) · [Walkthrough and rollback](docs/STAGE-3-REVIEW.md) · [Storage and deployment decision](docs/04-local-accounts.md)

The built client and Node 24 service share one loopback address. The service owns credentials, sessions, memberships, version checks, private PDF bytes, project rows, object and connection references, search, trash and recovery. The account UI uses the existing library, reader, board, brief and export tools. The browser-only workspace keeps the Stage 2 IndexedDB format and its local drafts. No personal account or automatic migration is created at startup.

Port 5184 keeps the account service separate from the existing browser server on 5183. Use **Export → Private project backup** on 5183 and **Copy from browser** on 5184. Previewing a file and cancelling sends no project content. A membership edit invalidates an outstanding preview. The owner can revoke a role after an editor saves, while a conflicting membership change requires review.

## Verification on Windows

Node 24.22.0 · npm 11.19.1 · Playwright Chromium · reduced motion · isolated profiles. The browser suite uses an in-memory service on 5193. Integration tests use a fresh temporary SQLite directory and a loopback port selected by the OS. Screenshots and tests use synthetic identities.

| Command | Observed result |
| --- | --- |
| `npm ci --ignore-scripts --no-fund` from an isolated checkout of the Git index | 118 packages installed. The lockfile has the same dependency set as Stage 2. |
| `npm run format`, `npm run lint`, `npm run typecheck`, `npm run build` | Formatting and strict TypeScript passed. Matching production asset names in working and clean trees. Main JS 127.50 kB gzip versus 126.32 kB at Stage 2. Lazy accounts JS 7.27 kB gzip. The existing Lucide client-directive warnings remain. |
| `npm test` | 8 passed. The 10,000-item text scan took 16.5 ms in the clean run, compared with 21.8 ms at Stage 2. These are individual lab observations. |
| `npm run integration` | 8 passed including the parent test. Covered invalid sessions and IDs, cross-workspace files and search, access after revocation, bad files and limits, stale versions, failed multi-project rollback, database restart, backup verification, session-free restore, trash, purge and sign-out. |
| `npm run e2e -- --reporter=list` | 27 passed in 1.6 minutes, including 9 account scenarios. Tested two identities, viewer citations, editor saves, concurrent access changes, copy consent, Stage 1 and 2 backups, restore, archive, purge, conflicting and interrupted edits, direct file denial and guest regression coverage. |
| `node tests/rollback.mjs ../../work/stage2-compat/dist` | Passed against the separately extracted Stage 2 ZIP. A new Stage 3 account edit survived export to a fresh Stage 2 profile. Both PDFs and all three citation regions opened in their original editions. Supply your own path to the Stage 2 dist directory to repeat. |
| `npm audit --audit-level=moderate`, `git diff --cached --check` | No vulnerabilities reported and no whitespace errors. Checked tracked paths and common secret patterns. The private handoff, local databases, snapshots, exports and dependency folders are excluded. |

The 500-placement and 1,000-edge canvas test recorded 58.7 drag inputs per second. Automated pan sampling recorded 29.4 observations per second including driver overhead. These are local lab measurements.

An initial Linux run timed out between an asynchronous backup download and the restore shortcut. Keyboard listeners now update as the dialog closes. A finished export can only dismiss its original dialog. The restore test checks dialog dismissal and command focus before proceeding. To stress this path, run `npm run e2e -- --reporter=list tests/stage2.spec.mjs -g source.on.edition.two --repeat-each=5`.

The first accessibility pass found a mismatch between visible sidebar text and its accessible name. The corrected button uses its text and the updated checks cover the viewer as well. Axe checks, keyboard entry, dialog focus return, light and dark layouts and 320, 360, 390, 768, 1024 and 1440 CSS-pixel widths were exercised. See [sign-in](docs/account-entry.png), [phone](docs/account-phone.png), [permissions](docs/account-access.png), [import](docs/account-import.png) and [dark theme](docs/account-dark.png). The CI workflow runs lint, type checks, builds, unit, service and Chromium tests and the dependency audit on main and pull requests.

## Review boundary

This is a local review build. Machine administrators can read the unencrypted database. There is no password reset, self-service account closure, automatic backup rotation or cloud hosting. Trash persists until the owner purges it. Access checks prevent subsequent service reads but cannot erase material already downloaded. Account changes awaiting a successful save exist in memory. Export an unsaved draft before leaving. File validation is limited to the checks described in the storage decision. Large active workspaces load their documents into memory. No independent security review, live assistive technology session, external participant testing or hosted performance measurements have been completed.

To reverse the migration, keep the original browser project or export account changes and restore as a new project in the original app. The Stage 2 ZIP and commit `604aafd` remain usable. The full database snapshot procedure preserves the live store and requires fresh sign-in on restore. Stage 4 awaits owner review.

---

# Stage 2 · Previous review build

Build 0.2.0 · 23 December 2026 · [Local example](http://127.0.0.1:5183/?example=pdf) · [Review, limits and participant protocol](docs/STAGE-2-REVIEW.md)

## Current behavior

The PDF reader ties immutable original bytes, edition, page, offsets and text to the same source item. At review time it verifies the text and builds highlight rectangles from the original text runs on the rendered page. A revised file creates another source and a relationship. The old citation never moves to the new edition. Metadata history records changed fields and timestamps in this local workspace. It follows undo, so it is not a tamper-resistant audit log.

The block editor and Markdown view share one brief. Private backups now include original PDFs. The evidence manifest omits uploaded content. Unfinished notes can be resumed in this tab. Save conflicts can be compared and kept as separate projects. A failed write can be retried and a recoverable local copy is attempted. Storage and transfer limits are in the [review guide](docs/STAGE-2-REVIEW.md).

## Verification

Windows · AMD Ryzen 7 7730U · Node 24.22.0 · npm 11.19.1 · Playwright Chromium 161.0.8219.4 · one worker on loopback using the built files, isolated profiles and reduced motion. Figures below are observations on this machine.

| Check | Result |
| --- | --- |
| `npm ci --ignore-scripts --no-fund` in a clean checkout of the staged code | 118 packages installed, no reported vulnerabilities. No new dependencies. |
| `npm run format`, `npx prettier --check src tests *.ts index.html`, `npm run build` | Formatting, strict TypeScript and Vite passed. The clean build produced the same asset names. Vite measured 126.32 kB gzip for the main JS, below 300 kB. The PDF engine, example and Markdown renderer are lazy. Lucide client directive warnings remain in this browser-only bundle. |
| `npm test` | 8 passed in both working and clean trees. Stage 1 backup, mixed Markdown and citations, Unicode positions, export omissions, unsafe URLs, duplicate DOI, invalid file sizes and 10,000 records. Final clean text scan 21.8 ms. |
| `npm run e2e -- --reporter=list` | 18 passed in 57.9 s. The optional NOESIS_EVIDENCE variable writes review screenshots to a test directory. Tested textless, malformed, duplicated, two-column, rotated, Unicode and revised PDFs. Verified byte-identical downloads, rejection of swapped PDFs, three anchored claims after restore, keyboard focus and edition mismatch. Crossref rate-limit recovery used a mock. |
| Recovery | Aborted an IndexedDB write, retried, reloaded an unsaved draft, resumed a note, checked a two-tab conflict with a second save during comparison and verified both projects. Imported a real Stage 1 example backup and tested the old storage key in an isolated profile. |
| Browser performance | 10,000 records, 50 rendered rows per page, ten filter-to-assertion times from 11 to 17 ms. Board with 500 placements and 1,000 connections at 100% zoom, 24 distinct sampled updates, 30.0 samples/s and 33.5 ms largest sample gap. Continuous drag sent 42.1 inputs/s during the final run and 58.5 in the previous run. Memoized tile content and browser offscreen rendering reduce work. No demonstrated increase in pan rate over Stage 1. |
| Accessibility | No axe violations reported in 12 sampled states. Exercised keyboard selection, Escape and focus restoration, phone controls, zoomed PDF rendering, light and dark layouts, and CSS widths down to 320 px. [Narrow view](docs/reader-320.png). |
| `npm audit --audit-level=moderate` | Zero known vulnerabilities reported. |

## Boundaries and rollback

There is no hosted data service, account, new telemetry or deployment. Only the code, synthetic fixtures and project documentation belong in the private repository. No real user study took place. Complex PDF ordering, assistive technology, actual device testing, native 200% and 400% zoom, long-duration storage exhaustion, field frame rates and production workloads remain open checks. The tests cover local portions of AC02–07 and AC17–19. They do not establish production readiness.

Export each affected project first. The Stage 1 ZIP is preserved separately. In the same profile, database `visual-research-desk` and object store `workspace`, Stage 2 reads `current` once if `stage2` is absent. Subsequent writes go to `stage2` and separate recovery records. Stop the server and run the Stage 1 ZIP at the same address to see the pre-upgrade snapshot. Stage 1 cannot open schema 2 backups. Returning to Stage 2 resumes the new snapshot. Edits made to Stage 1 after migration require explicit JSON transfer.

**Paused for review before Stage 3.**

---

# Stage 1 · Historical record

Build 0.1.0, 23 December 2026. The handoff began as 17 files and a checksum list. The 17 hashes matched. The historical instructions remain private background. The current owner selected NOESIS, requested a staged build and asked for a pause after the first working stage.

## What changed

The first runnable stage combines M0 feasibility checks with local portions of F01–08. Review the [canvas](docs/canvas.png), [brief](docs/preview.png), [evidence reader](docs/evidence.png), [phone list](docs/phone.png) and [dark canvas](docs/dark.png). The source is in src, with browser and domain tests in tests. The included dist is the tested build. No data was published. The sole remote API exercise used a public paper DOI.

## Verification record

Windows, AMD Ryzen 7 7730U, Node 24.22.0, npm 11.19.1, Playwright Chromium 161.0.8219.4 against the local built assets. All tests use isolated profiles and synthetic or built-in data. Measurements are lab observations.

| Check | Observed result |
| --- | --- |
| npm ci --ignore-scripts --no-fund | Installed locked packages in a clean project directory |
| npm run format and npm run build | Passed strict TypeScript and Vite. The bundler warns about Lucide client directives. This is a browser-only build. Main JS 118.79 KB gzip. PDF and Markdown chunks load on demand. |
| npm test | 4 passed. Three anchors including Unicode, edition mismatch, relations, invalid backup paths, duplicate DOI, unsafe URL and 10,000 records. Final short-text scan 21.6 ms, earlier run 35.7 ms. |
| npm run e2e -- --reporter=list | 6 passed in 20.7 s. Imported a two-page PDF, saved a passage on page two, connected a note, inserted a citation, exported and restored a backup and checked the quote. Verified drag, undo, resize, repeated placements, edit propagation, removal, reload, search, malformed and textless PDFs, Markdown duplicate, conflicts and scale. |
| axe through Playwright | No reported violations in five tested states. These cover light and dark boards, an open reader, phone list and source form. Width checks at 320, 360, 390, 768, 1024, 1280 and 1440 CSS pixels. Selected keyboard actions and reduced motion tested. |
| Board fixture | 500 placements, 1,000 connections. Automated pan sampling rose from 15.8 to 30.0 updates per second after caching the scene. Final 24 distinct samples had a 33.5 ms maximum gap. Continuous drag sent 58.5 inputs per second. The harness includes driver overhead and cannot certify field frame rate. |
| Optional Crossref lookup | HTTP 200. The browser populated the title of 10.1073/pnas.1817561116. No credentials used. |
| npm audit --audit-level=moderate | Reported zero known vulnerabilities. A direct request for the private transcript on the review server returned 404. |

## Known limits and recovery

- Single browser profile. No sign-in, network tenancy, synchronization or encrypted vault. A stale tab keeps its draft in memory, blocks further saves and offers a project export. Export any affected drafts, reload, then restore and reconcile manually. Workspace writes are serialized with version checks. Session undo is bounded to 60 entries.
- PDF import saves extracted page text with a file hash. Page order, line breaks and complex layouts may affect selection. No original PDF storage, OCR, page geometry or edition replacement. Maximum 25 MB, 200 pages, 2.5 million characters. Text and image files are capped at 5 MB. JSON restore accepts up to 64 MB. Large working sets need further memory and storage testing.
- Citations point to locally saved text. Manual metadata and permission to reuse excerpts remain the author's responsibility. CSL-JSON uses literal authors and basic type mapping. No structured rich-text editor, live Zotero, AI answering, computation, maps, 3D, collaboration or public publishing. The chart is a fixed study illustration.
- No formal WCAG certification, assistive technology review, physical phone, cross-browser, 200%/400% zoom, user study, tenant security, deployment, production load or disaster recovery sign-off. The local tests do not close the full handoff gates AC01–22.
- This is the first schema. There was no previous application to migrate. Before changing builds, export each private project. Stop the local server and retain the build ZIP. Reopen this build on the same address and profile, or restore JSON into a separate project. Restoring keeps object IDs scoped to a new project and leaves the original in place.

**Review checkpoint** — Follow the [README walkthrough](README.md). Stage 2 was subsequently authorized by the owner.
