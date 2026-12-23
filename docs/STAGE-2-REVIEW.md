# NOESIS · Stage 2 review

## Follow the evidence

1. Start the [local build](../README.md) and [open the example](http://127.0.0.1:5183/?example=pdf). Choose **Open PDF example**. This adds one independent project. The documents and observations are synthetic.
2. Follow **[1]**. “Shade follows the curb.” appears twice. Only the west column should be marked. Press Escape and check that focus returns to **[1]**.
3. Open **[2]** to check the rotated page and accented text. Use the zoom menu. Open **[3]** to read the revised wording in Edition 2. Download the original from either edition using the arrow in the PDF toolbar.
4. Open **See source**, choose a page and drag across the typeset words. Alternatively focus **Page text** and use Shift with the arrow keys. Review the selection and add an interpretation. Saving makes a separate highlight. Quoted text stays fixed.
5. On a source, use **Edit item** to correct author, year, URL, citation title or rights. Check **Metadata history**. Revisions are separate source items. Editing the metadata of an edition changes how that edition appears in references. Choose **Add revised PDF** to attach a changed file. The earlier source stays available.
6. In **Brief → Edit**, change between **Blocks** and **Markdown**. Move a paragraph, insert a citation and preview it. Heading, subheading, paragraph, quotation and simple bullet blocks keep one Markdown source. Complex or fenced content falls back to a Markdown block. The numbered markers in the editor refer to items. Preview and export number references by first appearance.
7. Under **Export**, the Markdown brief contains authored text and references. CSL-JSON contains library metadata. The evidence manifest lists cited editions, locations, rights notes and omissions. The private backup includes imported PDFs and images. Treat that file as private. **Settings → Restore project** imports it under a new project identity. The reader checks PDF bytes, extracted text and edition identities. A changed anchor appears as unresolved.

## Interruptions and recovery

- Start a note with **N**, type something, close it and reopen the same form in this tab. Resume or discard the draft. Unsubmitted note drafts rely on session storage. This protection does not extend to every dialog.
- Open the workspace in another tab using the same browser profile. Change the brief in one tab, wait for **Saved**, then make a different change in the other. Use **Compare changes**. **Keep both** forks each differing local project into the latest workspace. **Load saved workspace** drops the unsaved side. If a third change intervenes, compare again. No automatic text merge occurs.
- On a storage failure, export each affected project before leaving the tab. Retry after resolving the storage problem. A separate local draft snapshot and a session copy of the current brief provide fallback when storage is available. A full disk or blocked browser storage can prevent both writes. Clearing local data can destroy every local copy. Stale draft records can remain in browser storage if their tab is closed unresolved.
- Keep the same address, port and browser profile. Stage 2 copies the previous workspace once. Stage 1 retains a separate snapshot. Export before changing versions. Older imported PDFs only contain the text Stage 1 stored. Their missing original bytes cannot be recreated.

## Five-person usability study

**Sessions completed · 0 of 5.** No participants contacted. Automated tests are separate.

Recruit five consenting participants across research, writing and visual organization experience. Include keyboard and small-screen use. Offer a fresh temporary browser profile and the provided fictional [original PDF](../tests/fixtures/walk-1.pdf) and [revision](../tests/fixtures/walk-2.pdf). Never ask for personal research. Explain that participation is voluntary, participants may stop at any time and no recording is needed. Request consent for anonymous task notes only. Clear the test profile after each session.

Read the following task without coaching.

> Create a project about shade on this street. Save the observation about the west curb from the first document. Connect a note about where you would place a bench. Write one sentence using that observation as evidence. Add the revision and show which document your sentence used. Give me a readable brief and a private copy you can restore.

Start timing when the task is read. Stop after export. Observe wrong turns, assistance, confidence in the exact column and edition, and whether the participant understands which file contains private material. Then ask what they expected, where they hesitated and what they would change. Record a participant code, input method, elapsed time, independent completion, errors, help and one anonymous observation. Use no names. Aim for at least four independent completions within eight minutes. Treat lost work or a wrong citation as a blocker. Retest consequential fixes.

## Scope of evidence

- [Brief](review-brief.png) · [Cited page](review-reader.png) · [Source selection](reading.png) · [Rotated text](rotated.png) · [Phone in dark mode](reader-390.png) · [Blocks](blocks.png) · [Comparison](compare.png).
- PDF limits are 25 MiB, 200 pages and 2.5 million extracted UTF-16 code units per file, with 60 MiB of PDF data per project. Text and image files are limited to 5 MiB. Select up to 10,000 code units per highlight. JSON restore is capped at 128 MiB. The export warning uses an estimate. Browser quota and RAM may impose lower limits. At most 10,000 items, 10,000 placements and 30,000 links per project. Use smaller projects for complex layouts.
- Selection uses PDF.js text runs, DOM ranges and stored offsets. Tables, ligatures, unusual fonts, bidirectional text, embedded scans and unconventional reading order can still affect mapping. Check the original. Image-only files need external OCR. There is no OCR or OCR confidence score in this build.
- Keyboard and automated accessibility checks cover sampled states. Screen reader review, real touch devices, native browser zoom, cross-browser support and production hardware remain unverified. See [verification](../PROGRESS.md) for the measured scope.

## How the references informed this stage

Reviewed all five galleries in the original project discussion, 26 tile positions including repeated references, and the workspace wireframe. The two spatial and mode galleries inform the canvas and future map, simulation and data views. The product gallery and six environment rows informed the side-by-side document and reading pane. The final gallery informed the compact list, contextual controls, keyboard path and project sidebar. The wireframe informed the violet selection, quiet surface, toolbar and right-hand context panel. The screen uses NOESIS components. No third-party screenshot was packaged. Map, laboratory and simulation work remains for later stages.
