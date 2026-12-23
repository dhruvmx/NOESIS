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
