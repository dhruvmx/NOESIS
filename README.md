# NOESIS

[Follow-up guide](docs/EXPANSION.md) · Discover catalogue, MongoDB configuration, import queue, OCR, Parquet, SQL, terrain and landing-page export.

NOESIS is a visual research workspace for turning papers, notes and a question into a cited Markdown brief. Explore five years of county temperatures in Atlas and test the shadow of a hypothetical building. Send a filtered month or a county’s full series to Data lab, run a notebook and cite a chart row in your brief. See the [12-stage audit](docs/POST-STAGE-AUDIT.md). You can use the browser workspace without signing in.

## Get started

Install Node.js 24 or newer, then run `npm ci --ignore-scripts`, `npm run build` and `npm start` from this folder. Open [the landing page](http://127.0.0.1:5185/preview/) or [the workspace](http://127.0.0.1:5185/). Run `npm run doctor` to check your local setup. Stop the service with Ctrl+C.

The service is designed for a trusted local machine. The example project and geographic data are starting examples. You can create your own project and import your own sources.

## Run the review package

**Ready-to-run ZIP** · Extract into a private folder on a trusted machine with Node.js 24. On Windows, double-click **Start NOESIS.cmd**. On other systems run `node serve.mjs` from this folder. Leave the terminal open. Ctrl+C stops the service. The ZIP includes the client and service builds.

**GitHub checkout** · From the project folder, run `npm ci --ignore-scripts`, `npm run build`, then `node serve.mjs`. The review build uses Node 24.22.0. Open [NOESIS](http://127.0.0.1:5185/preview/), [Workspace](http://127.0.0.1:5185/), [Street shadow study](http://127.0.0.1:5185/?shadows), [Atlas](http://127.0.0.1:5185/?atlas), [Notebook](http://127.0.0.1:5185/?notebook), [Data lab](http://127.0.0.1:5185/?data), [Ask sources](http://127.0.0.1:5185/?ask), [Graph](http://127.0.0.1:5185/?graph), [Discover](http://127.0.0.1:5185/?discover) or [Accounts](http://127.0.0.1:5185/?account). Stages 4–12 share port 5185. Run just one service there at a time.

![The NOESIS introduction and a linked Alameda temperature observation](docs/stage11-overview-1440.png)

## Review the release

[Stage 12 checks, limits and rollback](docs/STAGE-12-REVIEW.md) · [Phone navigation](docs/stage12-navigation.png) · [Graph details](docs/stage12-graph.png) · [Settings](docs/stage12-settings-phone.png)

Select the **NOESIS** name or icon to return to this project’s home view. That is Canvas on larger screens and List below 768 CSS pixels. Open **Settings** to switch themes. **Back** or **Esc** returns you to the workspace. Try **Ctrl K** or **⌘ K** for search. On phones, navigation and graph details use the full available width. The graph and PDF reader keep their split layouts on wide screens. Confirmations appear beside the work. The browser can still warn about unsaved work when you leave.

This release is for local review. Keep a verified backup before upgrading an existing account database. Schema 3 changes how local reader pages are stored. [Check the upgrade steps](docs/04-local-accounts.md).

## Review a reader page

[Explore the introduction](http://127.0.0.1:5185/preview/) and [read the example brief](http://127.0.0.1:5185/preview/bay-area-heat). In an account, choose **Share → Reader page** to review individual paragraphs. [Run the publishing checks](docs/STAGE-11-REVIEW.md) before sharing. Released pages are visible to anyone using the local service.

## Review shared projects

From [Accounts](http://127.0.0.1:5185/?account) choose **Share** beside a single project. Invite an existing local account as viewer or editor. **Manage access** gives broader access to the entire workspace. [Follow the two-profile review](docs/STAGE-10-REVIEW.md) to compare changes, inspect history and revoke a grant.

## Review the shadow study

Choose **Atlas → Study shadows**. Compare the 12 m baseline and the proposed 22 m building. Switch between **3D** and **Plan**, adjust the solar time and read the table below. **Cite in brief** saves both designs with the county observation. Follow the numbered citation to reopen the exact scenario. The model describes shadow geometry. It cannot predict local temperature or pedestrian activity. See the [Stage 9 guide](docs/STAGE-9-REVIEW.md) for calculations, checks and rollback. Studies require Stage 9 or later for restore.

![July 2024 heat across nine Bay Area counties](docs/stage8-atlas.png)

## Review Atlas

Select **San Francisco**, switch to Celsius and choose **Cite in brief**. Open the numbered citation and choose **Open in Atlas**. Check that you return to 23.7 °C in July 2024. The [Stage 8 guide](docs/STAGE-8-REVIEW.md) covers sources, assumptions and rollback. Geographic observations require Stage 8 or later for restore.

![The shade analysis with two code cells, results, log, input fields and a saved run](docs/stage7-results.png)

## Review Notebook

1. In a project without tables, open **Notebook**. Select **Run all**. The two cells analyze 18 fictional walks. The log shows 17 usable observations. Canal path averages 14 minutes of shade. With your own dataset, you can also start from **Data lab → New notebook**.
2. Choose **Save run & data**, then **Export snapshot**. Keep the file private. It includes the original data, earlier revisions, code, results and logs. In another browser profile, use **Settings → Restore project → Restore as new project**.
3. Open **Notebook** and press **Run all**. Check that **Reproduced** appears and inspect **Run record**. See the [Stage 7 guide](docs/STAGE-7-REVIEW.md) for keyboard controls, limits and rollback.

Only run the included example or code you wrote yourself. Custom code from an import or a previous session stays read-only pending an independent security review. Saving a snapshot preserves it for inspection. Running a cell never saves it automatically.

![The shade survey with a chart, query settings and supporting table](docs/stage6-chart.png)

## Review Data lab

1. In **Data lab**, check the preview for the fictional shade survey or choose your own file. **Import dataset** keeps the original CSV and its mapping in the open project. Use **Import CSV → Try example** if this project already has a dataset.
2. Compare the mean shade for Canal path with its three observations. **Save to canvas**, open the chart, choose Canal path and select **Cite result in brief**. Follow the new citation to inspect its 14-minute mean and source revision.
3. Return to **Data lab → Table**, edit a value and save a new revision. The old chart and brief flag the earlier result. The [Stage 6 review guide](docs/STAGE-6-REVIEW.md) covers formulas, query limits, the CC0 practice CSV, backup and rollback.

A private project backup includes all raw dataset revisions. Keep it private. Projects with datasets require Stage 6 or later for restore. Projects with notebooks require Stage 7. **Safe CSV** exports computed values. **Download raw CSV** can contain spreadsheet formulas.

## Ask sources and Graph

1. In **Urban heat & walking**, open **Ask sources**. Choose **When was canopy cooling greatest?**, then **Find passages**. Open the source location before choosing **Draft answer**. **Add to brief** saves the quotations and links to the exact text. Search and drafting run in the browser with external models disabled.
2. Open **Graph**. Select **Item index → Cooling and tree cover**. Inspect the backlinks and the reference it came from. **Focus on neighbors** isolates this part of the project. Moving a dot leaves the canvas layout in place.
3. [Open the larger graph example](http://127.0.0.1:5185/?example=graph) to create a separate fictional field notebook. Filter by tag, last edit date or item type. See the [Stage 5 review guide](docs/STAGE-5-REVIEW.md) for keyboard controls, checks, limits and rollback.

## Research library

1. In **Discover**, open **Details** on a paper from the offline reading list. Choose **Save**, open **Saved**, then **Cite in brief**. Each view uses the same reference.
2. Try **Import file** with the [Zotero example](tests/fixtures/zotero-canopy.json) in a new project. Inspect the contributors, apply the import and choose **Export → Source library** to compare the result. Repeat the import to see how NOESIS handles a match.
3. Optional online checks include **Search Crossref** with publication filters and **Zotero** with a public collection. The [Stage 4 review guide](docs/STAGE-4-REVIEW.md) covers private access, field comparisons, provider limits, local edits and rollback.

**Earlier work** · Your browser projects stay at their original address, [Stage 3](http://127.0.0.1:5184/) or [Stage 2](http://127.0.0.1:5183/). Using the same browser profile, choose **Export → Private project backup** there. Open Stage 12 and choose **Settings → Restore project** or use **Copy from browser** in an account. Account workspaces use the database in the current service folder. Back it up before changing builds. See [local storage and recovery](docs/04-local-accounts.md) and the [account walkthrough](docs/STAGE-3-REVIEW.md).

**Privacy** · The loopback service stores accounts in `.noesis/workspace.sqlite` by default. Keep unencrypted databases and exports private. People sharing the browser profile have access to its browser projects. All workspace members can read and export saved references and local comments. Opening an original, submitting a DOI or Crossref query, listing Zotero collections and checking selected collections contact external services. The offline list and file preview work locally. Zotero keys stay in memory in the connector view.

## Browser-only walkthrough

[Try the PDF example](http://127.0.0.1:5185/?example=pdf). Choose **Open PDF example** to create a separate project. Follow **[1]** to the right column, **[2]** to a rotated page and **[3]** to a revised edition. The field notes are fictional. The [Stage 2 review](docs/STAGE-2-REVIEW.md) describes the reader, drafts and backup format.

![NOESIS desktop citation reader](docs/review-reader.png)

## Five-minute review

1. On the example canvas, open the purple highlight. Inspect the passage, its interpretation and the linked paper. The images are generated illustrations. The temperature chart is a fixed example from a published study. Source links and page references are in [the evidence notes](docs/03-evidence.md).
2. Choose **Brief → Preview** and activate the second citation. It should return to the same text. Use **Edit** and **Cite** to insert additional references. The editor uses numbered markers, and export numbers sources in order of appearance.
3. Choose **Add → New project**. Name a project and enter a question. Use **Add → Import a file** with a text PDF or Markdown document. Select a passage in the reader, write your interpretation and choose **Save highlight**. New PDF imports retain the original file and extracted page text. Read-only page text supports keyboard selection. Text and Markdown files store their decoded contents.
4. Press **N** to write a note. Open it, choose **Connect**, and select the highlight. Drag items to arrange them. Use the arrow keys for movement, Alt plus arrows for resizing and **0** to fit. **List** offers the same items without spatial navigation.
5. Cite an item in a brief. Use **Export** to download Markdown, CSL-JSON, a metadata manifest or a private JSON backup. **Settings → Restore project** creates a separate copy. Check an old citation after restoring.

**Ctrl/⌘ K** searches active projects and commands. The archive is reversible. Undo and redo history lasts for this session. Brief edits save automatically. Unsubmitted note drafts can be resumed in this tab. Item forms save to the project on submission.

## Development

Use Node 24 and npm with the provided lockfile. Run the following from this directory.

```sh
npm ci --ignore-scripts
npm run lint
npm run typecheck
npm run build
npm test
npm run integration
npx playwright install chromium
npm run e2e
```

For a cross-version rollback check, extract the previous release separately and run `node tests/rollback.mjs <stage-11-dist-directory>` with its actual dist path.

To run the optional live metadata checks, review [the public queries](tests/public-providers.mjs), then run `node tests/public-providers.mjs --public`. This sends public test terms and requests to Crossref and Zotero. The regular suite uses fixtures.

With the local service running, use `node tests/release-benchmark.mjs` to measure the introduction, example, canvas and an isolated 10,000-item search. Run `node tests/recovery.integration.mjs <prior-release-folder>` against a trusted earlier build to verify migration and recovery in a temporary directory.

The browser suite starts an isolated in-memory instance on port 5193. The integration suite uses a temporary on-disk database. Keep port 5193 free while testing. The Vite dev and preview commands on port 5183 serve the client only. Use the built service on port 5185 to test accounts and notebook isolation. With a running review service, `node tests/data-benchmark.mjs` measures an import, grid navigation, heap usage and cancellation in a temporary browser. Run `npm run format` after source edits and `node notices.mjs` after dependency changes.

- [Stage prompts](STAGE_PROMPTS.md) contain the common instructions and twelve separate assignments. Stages 10–12 were requested together.
- [Progress](PROGRESS.md) records tests, limits and recovery steps.
- [Design and architecture](docs/01-direction.md) describes the first decisions.
- [Audience and search](docs/02-market-and-search.md) gives the NOESIS positioning hypothesis.
- [Locked dependencies](docs/dependencies.md) and [third-party notices](THIRD-PARTY-NOTICES.txt) cover dependencies.
- [Images](docs/images.md) records the generation method and exact prompts.

The private planning archive remains separate from the distributable ZIP and generated site. This build is for local review. Public publishing and production deployment remain out of scope.
