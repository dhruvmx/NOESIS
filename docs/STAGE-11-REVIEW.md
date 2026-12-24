# Stage 11 · A brief with a reader’s view

Version 0.11.0 · 25 December 2026 · Local review only

[Overview](http://127.0.0.1:5185/preview/) · [Worked example](http://127.0.0.1:5185/preview/bay-area-heat) · [Desktop](stage11-overview-1440.png) · [Phone](stage11-overview-360.png) · [Temperature comparison](stage11-example-360.png)

## Review the workflow

1. Choose the Alameda observation on the overview. It leads to the third citation in a nine-county comparison. Check the source, unit, date and method. Download the example as Markdown. The promenade is an AI illustration. The temperatures and boundaries use the [Stage 8 sources](STAGE-8-REVIEW.md).
2. In a local account, save a brief with paragraphs separated by blank lines. Open **Workspaces → Share → Reader page** for that project. Only a workspace owner can create or withdraw a page.
3. Enter a separate reader title. Select the paragraphs you have permission to share. Open each cited source. Check both accuracy and rights. Preview, check the acknowledgment and choose **Release locally**.
4. Copy the link into a signed-out browser on the same machine. Edit the draft and revisit the page. Only the reviewed snapshot should appear. Withdraw and reload the HTML, Markdown and [sitemap](http://127.0.0.1:5185/sitemap.xml). Both routes should return 404 and the entry should disappear. Anyone who downloaded a copy can keep it.

## What can leave the workspace

The server reconstructs an allowlist using the saved revision. It verifies the preview fingerprint and acknowledgment when saving. The snapshot carries the new title, explicitly selected plain text and permitted citations. Select up to 25 of the first 200 paragraphs, maximum 2,400 characters each, ten citations per paragraph and 64,000 bytes total. A change requires a new review. Archive and trash withdraw the page.

Atlas citations include the measured aggregate and any labeled scenario assumptions. An excerpt needs an exact source anchor, a public citation title, a quote of up to 500 characters and a source marked CC0, CC0 1.0 or Public domain. Image files, illustrations, charts, raw data, notebooks, attachments and unresolved citations stay excluded. The example chart uses the cleared public county data. A rights label is an assertion by the author. Automated checks catch common contact details and links but cannot recognize every name, confidential fact or unauthorized quotation. Review the text and source labels manually.

The HTML has no client script, cookies or analytics. Public routes read the snapshot table or static example, set no-store and request no indexing. The canonical origin is the local server. Metadata follows the [Open Graph protocol](https://ogp.me/). The [sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) lists only the two public examples and active reader URLs. An internet site would need a separately reviewed host, stable URLs and a new [indexing decision](https://developers.google.com/search/docs/crawling-indexing/block-indexing). No ranking or external launch is implied.

## Buyer experiment

Ask qualified independent consultants, analysts at small research teams and a student or academic comparison group to complete the same citation task within eight minutes. Use a permitted paper. After a week, record repeat use and ask the budget holder **“Would you authorize a one-month pilot for one researcher at US$25 this month?”** Record yes, no or requires approval. Compare actual authorized pilots per qualified participant and contribution after support time and provider cost. A verbal yes is a lead. Require at least two funded pilots in a cohort and positive contribution before proposing expansion. The price and threshold are hypotheses. No outreach, charging, tracking or demand measurement has taken place. See the [audience plan](02-market-and-search.md).

## Verification and recovery

Run `npm run build`, `npm run integration` and `npm run e2e -- tests/pages.spec.mjs`. The first Windows Chromium run passed 12 integration and three browser checks, including script-free browsing, selection invalidation, signed-out access, withdrawal, keyboard skip links and axe. Layout widths ranged from 320 to 1,440 CSS pixels. At 360 px on loopback the initial overview transferred 730,086 bytes with 104 ms first contentful paint. The example transferred 51,916 bytes with 56 ms paint. These single lab samples predate stylesheet formatting and say nothing about field percentiles.

Before upgrade, stop the service. If a database exists, run `node server/snapshot.mjs` and store its backup privately. Startup migrates versions 1 and 2 to schema 3. Backups omit sessions and released pages. To roll back, stop the service, retain the upgraded directory separately and run the prior build with a fresh private data directory containing only the matching pre-upgrade workspace.sqlite. Sign in and recheck files, roles, revocations and grants. Later edits require a separate export. Never reopen schema 3 with a previous server.
