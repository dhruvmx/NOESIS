# NOESIS · Review across stages 1–12

The starting point was the Frankensoftware ideas conversation and the original handoff. All 18 ZIP entries matched the local reference files byte for byte. The handoff records 11 messages and describes interactive elements and image galleries in text. Those descriptions support workflow comparisons. They cannot establish exact visual parity. The private transcript and original ZIP stay outside this repository.

The key question was whether a researcher can move one observation between views without retyping it or losing its source. The earlier Atlas could cite a county directly. Analysis still required preparing a separate CSV.

## Walk through the changes

1. Open Atlas. Choose July 2024, Celsius and San Francisco. Sort by county or high temperature without changing the selected county.
2. Expand **Analyze in Data lab** under the table. Choose all visible counties for the month or 60 months for San Francisco. The second option includes the full series even if the month view has a minimum temperature filter. Each value matches the displayed precision. San Francisco in July 2024 is 23.7 °C. FIPS 06075 stays text.
3. **Original in Atlas** returns to the selected county, month, temperature scale and minimum. Repeat the same import to reopen revision 1. The initial order in Data lab is descending by high for the month and chronological for the series.
4. Use **New notebook** to run and save an analysis, or **Save to canvas** to cite a chart row. Inspect the evidence manifest for dataset revision, unit, source releases, map pack identifier and Atlas selection. Corrections and formulas belong in later revisions. Verification reconstructs the original CSV from the bundled data. It checks internal consistency and cannot authenticate a backup's author.
5. In a note, select text and try Bold, Italic or Inline code. Control or Command with B or I toggles emphasis. Preview the rendered Markdown in place. In Brief, expand **Review source rights** under References. Check each citation before sharing. Brief and Export now show all distinct missing-source and stale-result warnings together.

## Coverage and boundaries

| Stage | Review and decision | Test area |
| --- | --- | --- |
| 1 | Kept the question, source, highlight, board, brief and export path. Added formatting, preview and a per-reference rights check. | research, domain |
| 2 | Kept PDF editions, exact anchors, draft recovery, keyboard navigation and undo. Scanned PDF OCR and a durable import queue remain outside this build. | stage2, keyboard, blocks |
| 3 | Recheck account access before saving Atlas data. Test a denied transfer and reopening an authorized one. Accounts remain local. | accounts, data |
| 4 | Retained discovery, Zotero import and graph exploration. A real private Zotero library still needs a consented trial. | discovery, graph |
| 5 | Retained selected-source extraction and evidence checks. The brief surfaces distinct citation problems together. | answers, evidence |
| 6 | Added typed Atlas inputs, verified originals, editable revisions and source metadata for cited charts. CSV and formula support remain bounded. Parquet and general SQL are separate work. | data, atlas |
| 7 | The same saved series is a pinned notebook input. Execution remains explicit and limited to the existing runtime. | notebook, atlas |
| 8 | Added sortable columns, month and county transfers and return navigation. The source remains a historical nine-county NOAA snapshot with Census boundaries via GodsEyeView. | atlas, data |
| 9 | Kept the shadow model, sensitivity checks, assumptions and accessible plan. It models a hypothetical site. Surveyed terrain and a general simulation engine remain out of scope. | shadow |
| 10 | Retained roles, conflict recovery and history. Transferring a table is an edit. Viewers can inspect the source. | sharing, accounts, data |
| 11 | Added private citation rights review. Publication still uses a separate restricted snapshot. No automatic publication, hosting or customer outreach. | pages, data |
| 12 | Check the built client and service together, restore a project and exercise rollback. Owner acceptance, field measurements, independent accessibility and security reviews remain open. | recovery, interaction, scale, rollback |

The [release review](STAGE-12-REVIEW.md) details AC01–22 and the remaining launch gates. F22 extensions, device capture and SDK work still require a separate decision. When changing builds, start the matching service and client together. An older service cannot preserve new Atlas selection metadata. Keep an original backup before opening projects with older software.

## Repeat the checks

Use Node 24 and the repository lockfile. Run `npm run lint`, `npm run typecheck`, `npm run build`, `npm test`, `npm run integration`, `npm run e2e -- --reporter=list` and `npm audit --audit-level=moderate`. The browser suite uses Chromium and an isolated local service. Run `node tests/rollback.mjs <previous-dist-directory>` with a separately preserved build.
