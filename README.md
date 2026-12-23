# NOESIS

NOESIS is a visual research workspace for turning papers, notes and a question into a cited Markdown brief. Stage 3 adds local accounts, workspace permissions, private PDF storage and recovery. You can keep using the browser workspace without signing in.

## Open Stage 3

**Ready-to-run ZIP** · Extract into a private folder on a trusted machine with Node.js 24. On Windows, double-click **Start NOESIS.cmd**. On other systems run `node serve.mjs` from this folder. Keep the terminal open. Ctrl+C stops the service. The ZIP includes the client and service builds, so no package installation is needed.

**GitHub checkout** · From the project folder, run `npm ci --ignore-scripts`, `npm run build`, then `node serve.mjs`. The review build uses Node 24.22.0. Open [Accounts](http://127.0.0.1:5184/?account) or [Browser workspace](http://127.0.0.1:5184/).

![Local NOESIS sign-in](docs/account-entry.png)

## What to try

1. **Create a local account** and store your password safely. The service has no email reset. Choose **Copy from browser** and inspect the audience and files. Creating an account never transfers a project.
2. Choose a browser project or open the included [field study](src/field-study.json). Copy the project and follow a citation. **Manage access** lets the owner grant read or edit access to another existing account on the same machine.
3. Follow the [Stage 3 review guide](docs/STAGE-3-REVIEW.md) to try two accounts, a simultaneous edit, recovery, trash and rollback. The [storage decision](docs/04-local-accounts.md) explains the security boundary, retention and full backup procedure.

**Coming from Stage 2** · Open the [original address](http://127.0.0.1:5183/) in the same browser profile with its server running. Choose **Export → Private project backup**. In the new account directory choose **Copy from browser** and open that file. Browser storage is separate by port. The original remains in place.

**Privacy** · Account data lives in `.noesis/workspace.sqlite` beneath the service working directory by default. The database and exports are unencrypted. Keep them out of shared folders, version control and public servers. Browser projects are visible to anyone using the same browser profile. Everyone in a shared workspace can export its material. The service listens on loopback only. Original links and optional DOI lookup can contact outside sites.

## Browser-only walkthrough

[Try the PDF example](http://127.0.0.1:5184/?example=pdf). Choose **Open PDF example** to create a separate project. Follow **[1]** to the right column, **[2]** to a rotated page and **[3]** to a revised edition. The field notes are fictional. The [Stage 2 review](docs/STAGE-2-REVIEW.md) describes the reader, drafts and backup format.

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

For a cross-version rollback check, extract the previous release separately and run `node tests/rollback.mjs <stage-2-dist-directory>` with its actual dist path.

The browser suite starts an isolated in-memory instance on port 5193. The integration suite uses a temporary on-disk database. Keep port 5193 free while testing. The Vite dev and preview commands on port 5183 serve the client only. Use the built service on port 5184 to test accounts. Run `npm run format` after source edits and `node notices.mjs` after dependency changes.

- [Stage prompts](STAGE_PROMPTS.md) contain the common instructions and twelve separate assignments. Pause after Stage 3.
- [Progress](PROGRESS.md) records tests, limits and recovery steps.
- [Design and architecture](docs/01-direction.md) describes the first decisions.
- [Audience and search](docs/02-market-and-search.md) gives the NOESIS positioning hypothesis.
- [Locked dependencies](docs/dependencies.md) and [third-party notices](THIRD-PARTY-NOTICES.txt) cover dependencies.
- [Images](docs/images.md) records the generation method and exact prompts.

The private planning archive remains separate from the distributable ZIP and generated site. This build is for local review. Public publishing and production deployment remain out of scope.
