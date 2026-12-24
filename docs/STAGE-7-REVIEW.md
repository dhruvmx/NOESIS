# NOESIS · Review the notebook

[Open Notebook](http://127.0.0.1:5185/?notebook) with the built service running. Use a private browser profile and fictional inputs for the review. Choose **Notebook** in the sidebar if you are already in an account.

## Repeat a result

1. Start in a project without a dataset. The practice notebook uses [18 fictional walks](../src/shade.csv) released under CC0. It initially lives in memory. For a project with data, **Data lab → New notebook** opens the selected revision. Choose **Reset example → Replace cells** after switching to a dataset with different columns.
2. Choose **Run all**, or press Ctrl/⌘ + Enter from a code cell. Check the first log. Seventeen rows have a shade observation, including values from all three time periods. The total is 180 minutes, so the mean is 180 ÷ 17, approximately **10.58823529 minutes**. The missing evening observation at Station Lane does not count as zero.
3. Compare the second cell with the three Canal path observations, 17, 12 and 13 minutes. Their mean is **14 minutes**. The Station Lane mean is **4.5 minutes** from two walks. The fictional survey illustrates missing data and does not measure real routes.
4. Choose **Save run & data**. For an existing project dataset this reads **Save run**. Wait for **Saved**. Inspect **Run record** for the time, runtime and fingerprints. The graph links the snapshot to the source revision. Each save creates a separate snapshot. Editing a cell, the input or the seed marks earlier output stale. **Save draft** saves code without the old results.
5. Select **Export snapshot → Download snapshot**. The JSON includes this saved notebook, its code, logs, results, the selected input and earlier revisions in its dataset family, including raw CSV, field mappings, credits and transformations. It creates a new replay question and excludes unrelated papers, notes, tags, unsaved changes and account information. Treat the file as private. **Export → Private project backup** includes the entire project.
6. In a second browser profile use **Settings → Restore project**, select the JSON and choose **Restore as new project**. Open **Notebook**. Saved output initially says **Not rerun**. No cell runs during import. Click **Run all** for the bundled example. **Reproduced** requires the same environment, input, code, seed, ordered values and log text, including truncation flags. Elapsed times may vary. A difference needs investigation.
7. In **Data lab → Table**, set B1 to zero and save revision 2. The old snapshot still uses revision 1. Choose the new revision in Notebook and run the example. Market Street falls from 8 to **5 minutes**. Saving preserves both snapshots.

![Saved shade analysis](stage7-results.png)

## Check the interactions

- **Add** expands in the page. Tab to the first action. Use ←, →, Home or End to move between actions. Escape returns to Add. Settings, forms and the reader open along the right edge. Close or Escape restores the previous focus when the control still exists.
- Edit the notebook and choose **Graph**. The inline warning lets you keep editing or discard changes. Escape keeps the draft. Export, resetting code and raw CSV downloads also require an explicit choice. Reloading or closing the browser with unsaved edits can still trigger its built-in leave-page protection.
- Try the operating system's reduced motion preference, a narrow window and **Settings → Appearance → Dark**. The interface uses [Animate UI](https://animate-ui.com/docs/primitives/animate-ui/highlight) for the selected view and press feedback, [Motion](https://motion.dev/docs/react-accessibility) for the animation runtime, and locally adapted shadcn/ui [Button](https://ui.shadcn.com/docs/components/radix/button) and [Alert](https://ui.shadcn.com/docs/components/radix/alert) components. The project retains its fonts, colors, icon set and layout. The dependencies and license notices travel with the application.

[Phone](stage7-phone.png) · [Inline warning](stage7-inline.png) · [Action row](stage7-actions.png) · [Settings](stage7-panel.png) · [Empty editor](stage7-editor.png) · [Error recovery](stage7-error.png)

## Authoring limits

**Only run the bundled example or code you wrote yourself.** An owner or editor can run their own cells during this session. Viewers can inspect and export. A custom notebook reopened from storage after reload or imported from another workspace is read-only. The built-in example must match the local template exactly, including the field letters. No file can grant itself permission to run. Keep original custom code separately if you need to edit it later. Unsaved edits only live in the current view.

Each run starts a new synchronous JavaScript environment. Cells share declarations in order. Use `fields` for metadata, `rows` for typed values and `null` for missing values. `numbers("B")` returns numeric values. `unit("B")` returns the column unit. `groups("A", "B")` skips missing keys or measures. `emit("Mean", mean(numbers("B")), unit("B"))` records a finite number. `print("Checked")` writes a log. A seeded generator makes `Math.random()` repeatable. Dates, packages, asynchronous tasks, files and network calls are unavailable to cells.

| Limit | Value |
| --- | --- |
| Cells | 6, up to 4,096 characters each |
| Typed input | 1 MiB, UTF-8 JSON |
| Execution | 2 seconds of elapsed guest time, 5-second outer watchdog for the isolated frame |
| Guest memory | 8 MiB heap, 256 KiB stack |
| Per cell | 24 results and 12 log entries, with visible truncation |
| Seed | Integer from 0 to 4,294,967,295 |

To check cancellation in a disposable notebook, put `while (true) {}` in the first cell and press **Stop** during execution. Let a second attempt time out. Try `fetch("https://example.invalid/")` to check the missing network API. Reset to the example and run again. A failed run can show partial output. It never commits that output as a successful run.

## Isolation and outstanding review

The app materializes a single selected table in the existing calculation worker. The parent loads the pinned local worker bundle without credentials and checks the worker fingerprint. An [opaque sandboxed frame](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox) accepts one parent message over a dedicated channel. Its policy permits the hashed launcher, a blob worker and WebAssembly, with network connections disabled. The [worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers#content_security_policy) starts [QuickJS via WebAssembly](https://github.com/justjake/quickjs-emscripten). Only typed fields, rows, code and the seed enter this isolated run. The application validates outputs before rendering text or numbers. The service validates saved code and input fingerprints without evaluating cells.

A fingerprint can detect inconsistencies. It cannot authenticate the author or verify a claimed answer. An imported result can be fabricated. Inspect the source and reproduce it before relying on it. All authorized workspace members can read saved code, inputs, results and logs. Never put credentials in them.

The memory budget covers the guest, excluding browser process overhead, WebAssembly buffers and table preparation. Scheduling, engine defects, side channels, hostile input, browser differences, cancellation under heavy load and dependency integrity still require an independent security review. Keep untrusted execution disabled. Use the built local service for the review. Development and hosted servers can enforce different frame policies.

## Restore or roll back

Before changing versions, export a private project backup and preserve the account service's data directory with the service stopped. Keep the Stage 6 build and its original profile or a separate copy. Stage 7 accepts earlier formats. Projects with notebooks use schema 4 and need Stage 7. Projects containing tables without notebooks still export as schema 3. Other current projects export as schema 2. Use a separate profile and service folder to restore a compatible backup in Stage 6. Never open the only updated database with an older client.
