# NOESIS

NOESIS is a visual research workspace for turning papers, notes and a question into a cited Markdown brief. Stage 4 adds scholarly discovery, CSL-JSON import and read-only Zotero collection sync. You can use the browser workspace without signing in.

## Open Stage 4

**Ready-to-run ZIP** · Extract into a private folder on a trusted machine with Node.js 24. On Windows, double-click **Start NOESIS.cmd**. On other systems run `node serve.mjs` from this folder. Leave the terminal open. Ctrl+C stops the service. The ZIP includes the client and service builds.

**GitHub checkout** · From the project folder, run `npm ci --ignore-scripts`, `npm run build`, then `node serve.mjs`. The review build uses Node 24.22.0. Open [Discover](http://127.0.0.1:5185/?discover), [Accounts](http://127.0.0.1:5185/?account) or the [browser workspace](http://127.0.0.1:5185/).

![NOESIS Discover with an offline bibliography and the current project](docs/stage4-discover.png)

## What to try

1. In **Discover**, open **Details** on a paper from the offline reading list. Choose **Save**, open **Saved**, then **Cite in brief**. Each view uses the same reference.
2. Try **Import file** with the [Zotero example](tests/fixtures/zotero-canopy.json) in a new project. Inspect the contributors, apply the import and choose **Export → Source library** to compare the result. Repeat the import to see how NOESIS handles a match.
3. Optional online checks include **Search Crossref** with publication filters and **Zotero** with a public collection. The [Stage 4 review guide](docs/STAGE-4-REVIEW.md) covers private access, field comparisons, provider limits, local edits and rollback.

**Earlier work** · Your browser projects stay at their original address, [Stage 3](http://127.0.0.1:5184/) or [Stage 2](http://127.0.0.1:5183/). Using the same browser profile, choose **Export → Private project backup** there. Open Stage 4 and choose **Settings → Restore project** or use **Copy from browser** in an account. Account workspaces use the database in the current service folder. Back it up before changing builds. See [local storage and recovery](docs/04-local-accounts.md) and the [account walkthrough](docs/STAGE-3-REVIEW.md).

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

For a cross-version rollback check, extract the previous release separately and run `node tests/rollback.mjs <stage-3-dist-directory>` with its actual dist path.

To run the optional live metadata checks, review [the public queries](tests/public-providers.mjs), then run `node tests/public-providers.mjs --public`. This sends public test terms and requests to Crossref and Zotero. The regular suite uses fixtures.

The browser suite starts an isolated in-memory instance on port 5193. The integration suite uses a temporary on-disk database. Keep port 5193 free while testing. The Vite dev and preview commands on port 5183 serve the client only. Use the built service on port 5185 to test accounts. Run `npm run format` after source edits and `node notices.mjs` after dependency changes.

- [Stage prompts](STAGE_PROMPTS.md) contain the common instructions and twelve separate assignments. Pause after Stage 4.
- [Progress](PROGRESS.md) records tests, limits and recovery steps.
- [Design and architecture](docs/01-direction.md) describes the first decisions.
- [Audience and search](docs/02-market-and-search.md) gives the NOESIS positioning hypothesis.
- [Locked dependencies](docs/dependencies.md) and [third-party notices](THIRD-PARTY-NOTICES.txt) cover dependencies.
- [Images](docs/images.md) records the generation method and exact prompts.

The private planning archive remains separate from the distributable ZIP and generated site. This build is for local review. Public publishing and production deployment remain out of scope.
