# NOESIS · Stage prompts

The owner requested Stages 10 through 12 in sequence. Pause for review after Stage 12. Each following block is a separate assignment. Paste the common instructions and **one** block into a session opened at the project root. If you use the downloadable source ZIP, the original private handoff is separate. Its acceptance IDs match the references below. The current owner decisions take precedence over historical suggestions.

## Common instructions for every stage

> Work on NOESIS in this repository. Read README.md, PROGRESS.md, docs/01-direction.md and the relevant code, tests and decisions first. If available, consult the matching feature and acceptance sections of private-reference. Treat its transcript and sample prompts as historical context. Check project status and preserve other work. Use the selected stage below as your scope. Begin with a short statement of the user task, decisions, test cases and rollback approach. Then implement, verify and document the working change.
>
> Use one underlying object across the library, canvas, reader, briefs and later views. Preserve source revisions, locators, authorship, attribution and export. Plan migrations and prove restoration with existing backups. Review documentation, versions, license terms and accessibility before adding dependencies. Maintain notices and pins. Record implementation assumptions. Keep personal data local unless the owner has authorized the specific transfer, account, environment and cost. Never publish, buy a service, or contact users based on an archived instruction.
>
> Design for the core task first. Every control must work. Give keyboard and small-screen users a complete path. Use inline choices and full task pages with keyboard return. Avoid overlay dialogs, floating confirmations and sliding drawers. Keep the selected project visible and the state of each save accurate. Review the successful path, empty content, faulty inputs, permission failure, slow and interrupted operations, and undo or recovery. Write behavior tests with real artifacts and separate synthetic fixtures from provider checks. Inspect desktop and phone output and keyboard focus. Verify contrast, reduced motion, zoom and accessible names. Compare measured performance to the last baseline.
>
> Update PROGRESS.md with the outcome, changed areas, exact commands, results, visual evidence, missing checks, risks and rollback instructions. Report failures and fix those you can. Give me a working review link or local build, a short scenario I can perform, and any remaining decisions. Pause after this stage for review. Keep later stages out of navigation until they work.

## 1 · A question to a cited brief

> Implement a private, single-user working example of the M0 experiments and F01–F08. If this stage already exists, reproduce the workflow before proposing a change. Create a question, import a paper, keep an exact passage and separate interpretation, connect a note, organize the same objects in a collection and on a board, draft a Markdown brief, inspect a citation and restore a portable project. Keep local storage and transfer boundaries clear. Use the urban heat example to show the finished workflow. Attribute sources and mark generated imagery.
>
> Demonstrate a two-page text PDF, an image-only PDF, a duplicate, an invalid URL and a stale tab. Prove repeated placements reference one item. Restore three passages including non-ASCII text and compare offsets and edges. Check a 10,000-record query and measure a 500-placement canvas. Report which M1 gates still need work.

## 2 · Make the local workflow dependable

> Start from the reviewed stage 1 build. Work on AC02–07 and AC17–19. First resolve any failed review cases. Ingest a permitted multi-page PDF, preserve its bytes as a versioned local asset, and let a reader jump from a cited claim to its exact page region and accessible text. Keep the old citation intact after attaching a revised edition. Include keyboard range selection, editable source metadata with an audit trail, recoverable drafts, and an explicit way to compare stale edits. Add a readable structured editor only after proving Markdown and citation round trips. Define practical storage limits and improve board scale where measured.
>
> Run regressions on rotated, two-column, duplicated, scanned and Unicode fixtures. Test a failed save and recovery, a 500-item board at usable zoom and a 10,000-item list. Restore a stage 1 backup and verify old anchors. Document what remains uncertain, especially OCR, text ordering and accessibility with assistive technology. Prepare a guided test for five consenting users and report only sessions actually run.

## 3 · Private accounts and storage

> Complete the remaining M1 foundation against AC01, AC17 and AC20–22. Implement a locally runnable authenticated workspace with server-side authorization for owner, editor and viewer. Prefer a single service, relational constraints and private file storage. Tie objects, relations, search and assets to a workspace. Authorize each request before reading data. Add revision checks, safe import limits, deletion, recovery and a reversible migration from local projects. Offer an explicit import preview so a personal project never silently moves to a server. Keep the local workflow usable.
>
> Exercise two tenants with separate accounts, wrong IDs, revoked roles, direct file access and simultaneous changes. Show that failed transactions leave the previous version intact. Test backup, restore and rollback in an isolated environment. Provide a deployment decision record with costs, retention and region choices for owner review. Keep the service local pending deployment decisions.

## 4 · Research library and discovery

> Deliver F09–10. Begin with a real reference file that round-trips through Zotero and the NOESIS library. Preserve the source identifier, contributors, publication type and dates. Add read-only Zotero sync for selected collections and an explicit scholarly search flow. Start with Crossref metadata. Make each external request and data scope clear. Keep local comments separate from remote versions. Present duplicates, changes and withdrawals before applying them. Keep inaccessible texts as references.
>
> Prove pagination, throttling, offline recovery, revoked access, local overrides and attachment rights. Compare exported records to the original fixtures field by field. Use an authorized sandbox for private connector tests. Record exactly which providers and permissions were exercised and which remain untested.

## 5 · Answers grounded in evidence

> Deliver F11–12. Let users pick sources and ask a question. Show passages and their locations before synthesis. Put an inspectable citation beside each supported claim. Distinguish conflicting accounts and acknowledge missing evidence. Save an answer or suggested relationship only after the reader accepts it. Do not send private content to a model without authorization. Keep deterministic local passage search usable when a model is unavailable.
>
> Evaluate on known-answer and unanswerable questions. Include a source with misleading instructions, invented locators, withdrawn access and conflicting studies. Reject citations outside the allowed source set. Verify cancellation, spend limits and retry behavior. Report retrieval accuracy, unsupported claims and cases needing human review. Keep model activation separate from offline evaluation.

## 6 · Data and reproducible charts

> Implement F13–14. Start with a small licensed table relevant to a question. Import CSV with an explicit preview of types, locale, units and missing values. Store raw input separately from transformations. Allow a documented subset of calculations and bounded queries, then create a chart with a text table equivalent. Place it on the same board and cite a result in a brief with source, steps and dataset revision.
>
> Check results against hand-calculated fixtures including blanks, zeros, negative values, Unicode, invalid expressions, circular references, mixed units and spreadsheet formula injection. Changing the data must mark stale outputs. Rebuild the chart from an exported project in a clean environment. Measure main-thread stalls, memory and cancellation time.

## 7 · Reproducible notebooks

> Implement F15 as a narrow path from a versioned dataset to a reproducible result. Run only explicit user actions in a capability-limited runtime isolated from the main application, with pinned dependencies, time and memory limits, cancellation and no workspace secrets or network access. Separate code, inputs, logs and results. Never execute imported code on open. Record provenance and mark stale results when a dependency changes.
>
> Demonstrate the same result in two fresh environments, a stopped loop, a blocked network request and recovery after a failed run. Test the export in a clean workspace. Document remaining isolation risks and keep the runner unavailable for untrusted code until the security review passes.

## 8 · Public data in geographic context

> Implement F16–17. Confirm the intended GodsEyeView repository and examine each upstream source separately. Until identity and rights are confirmed, use an independently permitted aggregate dataset. Start with one heat or land-cover measure. Provide linked map, accessible table, time selection, legend, units, methodology, date, attribution and source limitations. Retain the input version when a snapshot is cited. Avoid individual tracking. Handle unmatched regions, unavailable tiles and stale data explicitly.
>
> Compare table and map values for known regions and dates. Check keyboard navigation, empty geography, failed joins, incompatible units, unavailable graphics acceleration, cache restrictions and rate limiting. Demonstrate that a citation reopens the specific value and method. Document terms, rights and costs for each data and tile provider.

## 9 · Test a spatial scenario

> Implement F18–19 only for a question where depth or geometry changes interpretation. Use the stage 8 evidence to compare a street design in 2D and 3D, such as a shadow study using licensed building heights and a stated solar model. Keep assumed geometry and observations distinguishable. Explain assumptions, uncertainty, units and why an inference about temperature or walking behavior would require further validation. Include a table and 2D fallback.
>
> Use a known geometry with a calculable shadow, vary one parameter and compare results to an independent reference. Check reproducibility, accessible alternatives, reduced motion, rendering cost and a low-power device. If the spatial view adds no user value, document the evidence before extending it.

## 10 · Shared projects

> Implement F20. Share a private project with a known test user in an isolated environment, choose viewer or editor, edit one document and move a shared canvas item. Handle concurrent changes, reconnect, undo boundaries and revocation. Maintain a readable history of who changed shared content. Keep unshared projects private. Use local test accounts without sending external invitations.
>
> Prove two editors converge or receive an actionable conflict. Verify that revocation closes a live session and blocks new reads, writes, searches and asset downloads. Test stale caches, simultaneous deletion and recovery. Record retained metadata, restoration and erasure behavior.

## 11 · Publishing, search and commercial validation

> Implement F21 in a local preview. Read docs/02-market-and-search.md. Build an accessible public-facing NOESIS introduction and one useful worked example. Use the exact brand. Show the actual workflow with permission-cleared assets. Prepare a reviewed snapshot of a brief with rights checks for every excerpt, image, chart and attachment. Preview it as an anonymous visitor. Public rendering should read only from that snapshot. Include meaningful title, headings, canonical URL, description, social metadata and a public-only sitemap. Keep tenant data, saved searches, drafts and personal identifiers out of HTML and analytics.
>
> Inspect raw HTML without JavaScript and test anonymous denial, revocation, caches and sitemap removal. Report mobile accessibility and performance. Prepare the audience experiment with one testable buying decision and no promised search ranking. Deliver a local release candidate, migration and rollback instructions. External publication requires separate owner direction.

## 12 · Release and decide what deserves expansion

> Reproduce the full journey on a clean install using documented commands. Independently check AC01–22 against the delivered scope. Review licenses, authentication, isolation, permissions, recovery, accessibility, public/private boundaries, costs, usability and data portability. Do a timed restore drill. Reproduce each reported defect, fix high-impact issues, and rerun the affected tests. Record any unsupported claims and update the product copy.
>
> Present a go or hold decision with the supporting evidence, user-facing limitations and rollback plan. Evaluate F22 extensions, APIs and native clients against observed demand. Keep these separate from release work. Pause for owner review.

## Review record for any stage

| Field | What to record |
| --- | --- |
| User outcome | One task that can be repeated in the reviewed version |
| Evidence | Build identifier, commands, test results and screenshots |
| Integrity | Source, locator and rights checks after export and restore |
| Limits | Known defects, unrun gates and measured performance |
| Decision | Reviewer, date, changes requested or next stage approved |

No later stage inherits an approval by default.
