# NOESIS

A visual research workspace for turning papers, notes and a question into a cited Markdown brief. Stage 2 runs entirely on the local machine, apart from opening original links and an optional DOI lookup.

## Review Stage 2

[Try the PDF example](http://127.0.0.1:5183/?example=pdf) with the local server running. Choose **Open PDF example** to create a separate project. Follow **[1]** to the right column, **[2]** to a rotated page and **[3]** to a revised edition. The field notes are fictional. You can reopen this walkthrough from **Settings → Try the PDF example**.

![NOESIS desktop citation reader](docs/review-reader.png)

The [review guide](docs/STAGE-2-REVIEW.md) covers unsaved drafts, comparisons, portable backups, the test script and current limits. Stage 3 awaits owner review.

## Open the build

For a **GitHub checkout**, first run `npm ci --ignore-scripts` and `npm run build` with Node 24, then `node serve.mjs`.

For the **ready-to-run ZIP** on Windows with Node.js 24, extract the archive, double-click **Start NOESIS.cmd**, and keep the terminal open. If a server is already running, use [Open NOESIS](http://127.0.0.1:5183/). On other platforms, run `node serve.mjs` from this folder. The ZIP’s dist directory is ready to serve. Use Ctrl+C in the server terminal to stop it.

Use the same browser profile and address each time. IndexedDB stores project contents in this browser. No login, hosted storage, analytics or background upload. Anyone with access to that browser profile can see this workspace. Clearing site data or changing the browser, host or port affects access to it. Export a project backup before moving or clearing the browser.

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
npm run build
npm test
npx playwright install chromium
npm run e2e
```

The browser suite can start its own local server. Stop the running server before using `npm run dev` on the same port. Run `npm run format` after source edits and `node notices.mjs` after dependency changes.

- [Stage prompts](STAGE_PROMPTS.md) contain the common instructions and twelve separate assignments. Pause after Stage 2.
- [Progress](PROGRESS.md) records tests, limits and recovery steps.
- [Design and architecture](docs/01-direction.md) describes the first decisions.
- [Audience and search](docs/02-market-and-search.md) gives the NOESIS positioning hypothesis.
- [Locked dependencies](docs/dependencies.md) and [third-party notices](THIRD-PARTY-NOTICES.txt) cover dependencies.
- [Images](docs/images.md) records the generation method and exact prompts.

The private planning archive remains separate from the distributable ZIP and generated site. This build is for local review. Public publishing, account isolation and production deployment belong to later stages.
