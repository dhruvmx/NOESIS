# Stage 6 · From a CSV to a cited result

[Open Data lab](http://127.0.0.1:5185/?data) after starting the [review build](../README.md). A browser workspace needs no account. Import adds data to the project named in the header. To keep this exercise separate, use **Add → New project** first.

## Which 20-minute route has the most shade?

The [practice file](../src/shade.csv) contains 18 invented walks across six fictional routes. It is original NOESIS test data, released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). That dedication applies only to this CSV. The numbers cannot establish a result about real routes, heat exposure or health.

1. Open **Data lab**. A project without datasets starts with a preview. If it already has a dataset, use **Import CSV → Try example**. Check the minutes on Shade and Walk and the one missing observation in Shade. The preview leaves your project unchanged.
2. Choose **Import dataset**. Compare the chart with its table. Orchard Park has three observations of 16, 17 and 18 minutes. The mean is 17. Canal path has 17, 12 and 13 minutes, giving 14. Station Lane has 6, 3 and a blank. Its mean is 4.5. Change **Missing measures** to **Use zero** and the mean becomes 3. Switch back to **Exclude**.
3. In **Filter rows**, select Period and enter `Noon`. Set the limit to 2. Check for 17 and 12 minutes. Return to **All rows** and a limit of 10. Open **Check with SQL** beneath the table to see the equivalent query and its parameters.
4. Choose **Save to canvas**. Open **Mean Shade by Route**. Choose Canal path under **Result to cite**, then **Cite result in brief**. Follow the numbered citation. The reader should select Canal path and show the same 14 minutes, three contributing rows, source, method and revision. You can cite two different results from one chart independently.
5. Try **Graph**. Open the saved chart and follow its outgoing **Derived from** link. Removing a connection changes the graph. The pinned dataset reference lives on the chart itself.

![Chart, settings and equivalent values](stage6-chart.png)

## Edit a value and preserve the evidence

In **Data lab → Table**, open **Add numeric column**. Name it Sun, give it the unit `min` and choose **Add column**. In the formula bar for E1 enter `=C1-B1` and choose **Fill down**. The first two results should be 11 and 8. The final missing shade observation stays missing. Set B1 to 0 and choose **Apply**. E1 changes to 20.

**Save revision 2** records this as a new dataset item. An unsaved grid draft stays in memory while you switch views. **Resume unsaved edits** returns to it. Reloading the page, changing sessions or closing the tab discards uncommitted work. The header save indicator covers committed project changes. Pending cell input stays in the table draft. Export includes saved revisions. The grid's Safe CSV action can also download an applied draft.

Check **Brief** and **Canvas** for the older revision warning. The old result stays at revision 1. Open it and choose **Rebuild in Data lab**. The rebuild compares the chart with its original inputs. Switch the revision selector to revision 2 to apply the same settings. Save a new chart if it is useful. Existing citations stay fixed. Ctrl or ⌘ + Z undoes the last project change and adding Shift redoes it.

![Editing a calculated column](stage6-grid.png)

## Grid and query reference

| Task | Behavior |
| --- | --- |
| Import | UTF-8 CSV or tab-separated text up to 512 KiB, 2,000 data rows, 20 columns including calculated columns, 512 characters per raw field. Headers must be unique. Choose comma, semicolon or tab, and a decimal point or comma. Omit thousands separators. Quoted delimiters, line breaks and doubled quotes are supported. |
| Mapping | Choose Text or Number. The importer recognizes units in square brackets. Check inferred types and units, especially identifiers, year columns and decimal commas. Blank or whitespace-only fields and the chosen marker are missing. An empty marker disables extra matches. Changing parsing options resets the mapping. |
| Navigation | Click or tap a cell. Use arrows, Home, End, Page Up or Page Down. Ctrl + Home and Ctrl + End move to the ends of the table. The grid renders 40 data rows at a time. Shift + arrows extends the selection. **Copy** or Ctrl or ⌘ + C copies tab-separated cell values with active prefixes protected. |
| Editing | Enter or F2 focuses the formula bar. Enter applies, Escape cancels pending input. Edits accept up to 256 characters. Fill down overwrites the remaining column in the preview and shifts relative row numbers. Inspect the preview before saving. |
| Formulas | Numeric cells accept arithmetic, parentheses, unary signs, cell references A1–T2000, comparisons, SUM, AVERAGE, MIN, MAX and IF. Example expressions include `=AVERAGE(B1:B3)` and `=IF(B1>5,1,0)`. Use decimal points and commas between arguments. Both IF branches are validated and evaluated. No arbitrary scripts, macros or network functions. |
| Missing values | Arithmetic with missing values yields missing. Range functions skip them. An empty range of observations yields missing. The chart always skips missing group keys. Count counts included rows. Missing measures are excluded unless you select zero for a numeric measure. |
| Units and precision | Matching labels are required for addition, subtraction, ranges and comparisons between measured cells. Numeric literals can supply thresholds or offsets. A unitless multiplier scales a quantity. Dividing equal units cancels them. Label conversions and compound units are unsupported. Cells use finite binary floating point within ±10¹². Charts round to 12 significant digits for display. Use text for precise identifiers. |
| Limits | Up to 80 tokens per expression, 40 nested cell references, 250,000 numeric reads in a grid calculation, 100 revisions in a family. A project check has a combined budget of one million cell visits and query rows. Account change sets share a four million budget. The browser stops a worker after five seconds. Reduce ranges or split large projects when a limit is reached. |
| Query | One typed condition, group, mean/sum/minimum/maximum/count, stable ordering and a limit of 1–30 groups. Exact case-sensitive text comparisons use equality or inequality. Numeric comparisons also support ordered bounds. Ties preserve first appearance among included rows. The chart and table use the same result. |
| Independent check | **Check with SQL** shows a parameterized read-only SQLite equivalent. Map typed cells after edits to positional columns A–T in a table named `cells`, with a 1-based `row_no`. Use SQL NULL for missing cells. Bind the values in the displayed order. The browser runs the bounded plan locally. It does not accept arbitrary SQL. |

## Export, sharing and recovery

**Table → Original file and steps** shows the original mapping, changes, formulas and attribution. **Safe CSV** quotes cells, prefixes formula-like text with an apostrophe and writes numeric results with decimal points. Import it as comma-separated UTF-8. Spreadsheet products differ in how they interpret text and can change it when resaving. **Download raw CSV** retains the original UTF-8 content and can contain active formulas. Inspect unfamiliar files in a plain text editor. Treat the project backup as private.

**Export → Brief with references** includes accepted results and their sources. **Evidence manifest** includes chart and source IDs, row positions, method, rights and stale status. It can contain filter terms. **Private project backup** includes every raw revision, change, chart, brief and other project assets. Use **Settings → Restore project** in another profile. The verifier recalculates stored values and rejects mismatches before creating a copy. This checks internal consistency. It cannot authenticate an author's observations or protect against a coordinated rewrite of inputs and outputs.

Account imports and edits use the running loopback service. Every workspace member can read and export the files. Viewers can inspect and recalculate charts without saving edits. Editors and owners can save. Check project and workspace selection before importing private files. The example and browser-only work require no external data service.

## Rollback

Before switching builds, keep a private export and follow the [account snapshot procedure](04-local-accounts.md). Stage 6 reads older backups. Projects without datasets still export as schema 2. New datasets require schema 3. Keep Stage 6 available to reopen them. Use the separate Stage 5 installation with a pre-upgrade account snapshot and a different browser profile or port. Avoid opening new data in older clients. Never overwrite the active service database during testing. For a readable fallback, keep a Markdown brief and safe table exports.

[Import](stage6-import.png) · [Canvas](stage6-canvas.png) · [Reader](stage6-reader.png) · [Phone chart](stage6-phone-chart.png) · [Phone table](stage6-phone-grid.png) · [Verification record](../PROGRESS.md)
