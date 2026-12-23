# Stage 2 · Ready for owner review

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
