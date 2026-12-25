# NOESIS · Stage 12 release review

**Go for trusted local review. Hold external launch.** Build 0.12.0, 25 December 2026. The project owner has not yet accepted this build. Local accounts are for one machine. The anonymous reader is an explicit, local release surface. Anyone using that service can discover active releases.

[Open NOESIS](http://127.0.0.1:5185/) · [Reader example](http://127.0.0.1:5185/preview/bay-area-heat) · [Sharing](STAGE-10-REVIEW.md) · [Reader rights](STAGE-11-REVIEW.md)

## Try it

Select Graph, open an item and use **Back** or **Esc**. Select the NOESIS mark or name to return to the active project’s starting view. The home view follows the viewport, Canvas on desktop and List below 768 px. From an account directory the mark returns to active projects. On sign-in and reader pages it links to the browser workspace.

The [Instagram reference](https://www.instagram.com/p/DgdDvT-DSzm/) informed the choice of [Animate UI](https://animate-ui.com/docs/primitives/animate-ui/highlight) for selection and press feedback and the adapted [shadcn/ui buttons](https://ui.shadcn.com/docs/components/radix/button) and alerts for actions and decisions. The phone navigation and graph details replace the current view. The wide-screen graph and PDF reader use adjacent columns. Tasks use the full page. An inline guide leaves the canvas unobstructed. System file pickers, explicit external source links and browser warnings for unsaved work remain available.

[Navigation](stage12-navigation.png) · [Graph at 320 px](stage12-graph.png) · [New note](stage12-note.png) · [Light](stage12-settings.png) · [Dark](stage12-dark.png) · [Phone settings](stage12-settings-phone.png)

## Reproduction

The feature revisions are 5bbf9f3 for sharing, 5068803 for reader pages and af5bdbc for navigation and recovery. The follow-up home control is covered by the interaction suite. See [CI for the latest commit](https://github.com/dhruvmx/NOESIS/actions) for independent Linux results. Use the [README commands](../README.md) from a clean checkout with Node 24.22.0 and Chromium. Set NOESIS_EVIDENCE to a writable directory outside the checkout for captures.

On Windows 11, the clean staged tree at af5bdbc passed npm ci --ignore-scripts --no-fund --prefer-offline, lint, typecheck, build, 49 unit tests, 13 integration checks and 86 Playwright cases. npm audit --audit-level=moderate reported zero findings. The build reports third-party module directive warnings. Replacing dialogs exposed four heading-order failures. Repaired the hierarchy and reran the affected reader, export and conflict tests. The initial load probe also assumed a desktop canvas on phones. It now waits for the visible list.

## Acceptance record

Pass applies to the observed local scope. Partial identifies remaining evidence. All test names below refer to files under [tests](../tests).

| Gate | Result and limits |
| --- | --- |
| AC01 | Pass. accounts.integration and accounts.spec check tenant separation, roles, archive and restore. |
| AC02 | Partial. stage2 and research cover durable PDF editions, malformed files, duplicates, retry and cancellation. No background import queue or fresh live DOI test in this run. |
| AC03 | Pass. stage2 exercises 10,000 records. graph and sharing cover backlinks and authorized search. |
| AC04 | Pass. stage2 and research verify page, occurrence, range, Unicode, old editions and missing quotes. |
| AC05 | Pass. research, stage2 and sharing cover edits, undo, tab conflicts and draft recovery. Disconnected account drafts remain in memory. |
| AC06 | Pass. research and scale check placement identity, movement, links, keyboard and 500 placements with 1,000 edges. |
| AC07 | Partial. Three locations, Markdown, CSL and private backups are covered. Portable backups include originals. Public reader exports use separate rights gates. Human review remains necessary. |
| AC08 | Partial. discovery tests and the [Stage 4 record](STAGE-4-REVIEW.md) cover public and simulated private libraries. A live consented private sandbox remains untested. |
| AC09 | Pass for provider fixtures and earlier public checks. discovery covers empty results, throttling, correction and outage. |
| AC10 | Pass for local extractive answers. answers and evidence verify citations, refusal of unsupported results, cancellation and explicit acceptance. External model evaluation is outside this release. |
| AC11 | Pass. data tests cover typed inputs, formulas, revisions, charts, safe CSV and stale results. Raw downloads retain source strings. |
| AC12 | Pass for the limited notebook runtime. notebook tests cover replay, cancellation, isolation and untrusted imports. |
| AC13 | Pass. atlas checks units, table, map and offline recovery. [Census boundaries via GodsEyeView and independent NOAA temperatures](STAGE-8-REVIEW.md) have separate provenance. |
| AC14 | Partial. shadow covers sensitivity and plan fallback. [Independent comparison](STAGE-9-REVIEW.md) is one example. No expert sign-off or physical low-end GPU study. |
| AC15 | Pass for versioned sharing. sharing tests cover two editors, retry, conflict, history and revoked reads. A disconnected tab may retain an earlier copy. |
| AC16 | Pass locally. pages tests cover anonymous HTML without scripts, permissions, selected snapshots, sitemap, download and withdrawal. No public indexing. |
| AC17 | Partial. keyboard walks from new project to PDF, citation and download. Interaction cases and axe check focus and controls. Physical screen reader and independent WCAG review remain open. |
| AC18 | Partial. Phone through desktop including 320 px reflow, touch, reduced motion and dark mode checked. Native browser zoom across platforms remains unverified. |
| AC19 | Partial. Local measurements below. Field percentiles, constrained network and device testing remain open. |
| AC20 | Partial. Account, file, notebook and origin protections covered by tests. Dependency review and audit cannot establish production security. Independent assessment required before hosting. |
| AC21 | Pass for project lifecycle. recovery.integration verifies restore, grants, sessions and removal of reader access. See [retention](04-local-accounts.md). Account erasure still requires operator intervention. |
| AC22 | Partial pending final CI and owner acceptance. Clean package install, database upgrade, previous client and rollback exercised. |

## Local performance and cost

Windows 11, Ryzen 7 7730U, 16 logical CPUs, approximately 14 GiB available to the OS, Chromium 161, loopback. Run `node tests/release-benchmark.mjs` with the local service running. Five fresh profiles at 390 × 844 gave lab p75 largest contentful paint of 116 ms for the introduction, 200 ms for the example and 208 ms for the workspace. Early layout shift sums were 0.0178, 0.0002 and 0 respectively. No field INP or ranking claims. Search p95 for 30 late matches among 10,000 synthetic items was 38 ms and the overview was 2 ms. The search response stops at 50. The clean board run recorded 24 distinct pan updates and 58.5 continuous drag inputs per second. Input sampling includes automation overhead. Initial scripts together were approximately 207 kB gzip. The previous main entry was 72.10 kB gzip, now 72.73 kB.

Local execution needs no subscription or paid model. Storage, backup media, maintenance and CI usage still have costs. See the [buyer experiment](STAGE-11-REVIEW.md). No paid demand, participant completion rate or independently validated time saving has been demonstrated.

## Recovery and rollback

Use `node server/snapshot.mjs` before upgrading. Secure the printed folder and a separate encrypted copy. For a drill run `node tests/recovery.integration.mjs <trusted-earlier-release-folder>`. It creates disposable accounts and workspaces. With the extracted Stage 9 server the schema 1 to 3 drill took 112 ms for snapshot and 535 ms for restore through login and verification. Stage 10 schema 2 to 3 took 165 ms and 521 ms. Both verified two byte-identical PDFs, project state, grants, history, invalidation of old sessions and absence of the anonymous page. These small fixtures do not estimate recovery time for a full disk.

Stop the service first. Keep the live database intact. Start the earlier build in a separate folder with NOESIS_DATA pointing at a working copy of its matching pre-upgrade backup. Follow [the recovery checks](04-local-accounts.md) and revalidate memberships and old grants. Export newer work before reverting. The separate `node tests/rollback.mjs <stage-11-dist-directory>` check recovered the edited reference, both PDFs, three original citations and an answer link in the previous client. Use a separate browser profile when testing. Never mix database files from different runs.

## Decision 05 · Defer F22 expansion

There is no observed paid demand for a plugin runtime, a supported public API or native capture. Keep the current examples and portable files. Revisit templates if repeated workflows emerge in consented trials. Evaluate API access only with a concrete integration, scope controls, versioning and revocation. Extensions require isolation and a permissions review. Native capture needs evidence of mobile capture failures plus a secure offline storage and synchronization design. Run the five-person usability exercise and accessibility review before a wider pilot. No participants were contacted.
