# Stage 5 · Review an answer and explore its connections

The [startup guide](../README.md) covers both the built ZIP and a Git checkout. Ask sources and Graph work without a NOESIS account. The example applications use local data. If another project is open, switch to **Urban heat & walking** in the sidebar to follow the first walkthrough.

## From a question to a citation

1. Open [Ask sources](http://127.0.0.1:5185/?ask). Leave both example sources checked. Choose **When was canopy cooling greatest?** and **Find passages**. You can submit the question with Ctrl or ⌘ plus Enter.
2. Look for the reference to 40% cover. Open the numbered source under the passage. NOESIS shows the exact saved text, its source and revision. For a PDF the reader also marks the page region. Escape returns to the review. The sample contains a short abstract extract. Its page number is local to that saved extract.
3. Check the passages you want to quote. Choose **Draft answer**, then **Add to brief**. Follow the numbered link in the brief to verify that the same passage opens. An existing highlight at the identical location is reused. Undo with Ctrl or ⌘ plus Z. Exporting Markdown includes the accepted words and the numbered references.
4. Try **How many seats are on the ferry?** in this project. You should see insufficient evidence. Clear the sources or change the question and check that the previous answer disappears. **None answer this**, **Discard draft** and leaving the view drop unaccepted work.

![A local answer with its author, revision, page and character range](stage5-answer.png)

For a PDF check, [open the PDF example](http://127.0.0.1:5185/?example=pdf), choose **Ask sources**, select only edition 2 and ask **What shelters the café?**. Open the citation to check the awning passage and original PDF region. The example is fictional.

### Check a disagreement

In a new project, create two small text files or paste permitted text into two references. Use these fictional test sentences.

- North survey — Bus ridership increased 12% on the morning route.
- South survey — Bus ridership decreased 7% on the morning route.

Ask **What happened to bus ridership?**. Keep both passages in the draft. The directions differ, but distinct routes can produce different outcomes. Inspect both texts before deciding whether a contradiction is appropriate.

**Dismiss** removes the suggestion. **Connect as contradicting** saves the two exact highlights and the connection independently of the brief. **Add to brief** appends the selected extracts. Neither operation accepts the other on your behalf. Undo affects the last accepted change. In a read-only workspace, the draft stays available for inspection without save controls.

![Synthetic surveys with an unconfirmed disagreement](stage5-conflict.png)

### What this answer can establish

- Search is local and lexical. The browser normalizes words, applies simple English word-ending rules and ranks bounded text spans by query coverage and concentration. It initially favors different sources. The first three available matches are checked for review. Select up to six. Review omitted sources and change the wording if a synonym or a different language matters.
- The answer is an extractive draft. The text of each claim comes directly from a reviewed passage. Direction and negation cues can suggest a disagreement. A shared term can suggest a connection. These cues can misread scope, sarcasm, population, units or time periods. A match does not prove a claim, and a missing match does not prove a research gap.
- Up to 24 text-bearing references, 12 million characters in total, 400 characters per question and 800 per passage. Catalogue-only records, removed Zotero selections and records carrying a withdrawal, retraction or concern notice are unavailable. Changes to the selection invalidate pending drafts. A source outside the selection, mismatched revision, nonexistent page, invalid offset or mismatched quote fails the citation check.
- The local engine cannot execute instructions in documents or invoke tools. The search skips some common instruction-like strings. That filter is incomplete. Review unfamiliar material before copying it. Markdown control characters in accepted excerpts are escaped.
- No external model, key, paid request or background retry is enabled. The spending limit is zero. The model adapter tests use local doubles to exercise invalid references, cancellation, unapproved costs and failure. A live model has not been evaluated. Adding one requires a separate decision about transfer scope, provider, retention and cost.
- Account mode confirms the current workspace role and version on the local service before a search, draft, citation inspection or save. The search text stays in memory. A saved question and excerpts become project content visible to all workspace members. Removing upstream access does not erase earlier authorized copies, exports or existing brief text. Check rights before sharing.

## Explore the graph

Open the [current graph](http://127.0.0.1:5185/?graph) or [Shade atlas](http://127.0.0.1:5185/?example=graph). **Open graph example** creates a separate project in this browser with 12 fictional walks, 151 objects and 270 relationships. Its tagged notes, illustrative edit dates, observations and connections are for practice. You can archive this project through its project settings.

![Shade atlas with its item types, calendar and tag counts](stage5-atlas.png)

| Task | Controls |
| --- | --- |
| Inspect | Click a dot or visible title. The sidebar shows incoming backlinks, outgoing links, explanations, tags and references in the brief. **Open item** leads to the existing reader and editing tools. |
| Trace a connection | Follow a backlink. **Focus on neighbors** restricts the graph to the selected object and adjacent objects. **Ask this source** opens the evidence view with just that source selected. **View in graph** on a saved item returns to its graph inspector. |
| Find | Search titles, contributors, DOI, collections and tags. Enter opens the first match in the inspector. Choose an item type in the legend, select a tag or click a marked day. **Reset filters** restores the project. Tag and calendar counts describe the whole project. |
| Navigate | Drag the background to pan. Drag a point to move it temporarily. Use the wheel or zoom controls. **Fit graph** resets the view and transient positions. On graphs with at least 600 items, drag pans at up to 200% zoom. Zoom in further to move an individual point. |
| Keyboard | Ctrl or ⌘ plus K opens commands. Search for Graph. Focus the map and use arrow keys to step through items. Enter opens the selected item. Escape dismisses the selection. Plus, minus and 0 control zoom. **Item index** gives a text alternative with 50 results per page and controls to reveal more. |
| Small screens | Open the graph sidebar with the panel button or tap an item. Use **Overview** for dates and tags. Collapse the panel to return to the map. |

Color indicates type. The radius increases with link count. The graph uses the current project's objects and saved connections, including sources outside the canvas. Multiple canvas placements share one point. A brief citation appears in the inspector. The graph does not create extra relationships from proximity. At large scales labels are selectively hidden. Use the item index or zoom to find individual items.

## Reference review and boundaries

The original gallery's ninth image was the Obsidian graph. Reviewing the gallery and the phase notes highlighted missing graph navigation, backlinks, a tag browser, edit-date filtering and switching directly from a graph source to cited reading. The reference's central network, persistent collections and contextual inspector informed this implementation. The graph and its covers are rendered locally. The private chat and external screenshots are excluded from the project.

The calendar reflects each item's latest recorded update in local time. It does not reconstruct an edit history. The graph covers one project at a time and never combines accounts. The existing canvas remains the place for persistent spatial arrangement. Computation, general-purpose charts, notebooks, geographic exploration, 3D and publishing remain in their [scheduled stages](../STAGE_PROMPTS.md).

## Rollback

Stage 5 uses the Stage 4 data schema, account storage and port 5185. Keep a **Private project backup** before switching versions. For accounts, take a [service snapshot](04-local-accounts.md) and retain the original directory. Stop the current service before starting a different copy on the same port. Extract Stage 4 in a separate folder and test with a copy of the backup in a separate browser profile. The older reader can open the accepted text, highlight locations and saved links. Stage 5's graph and draft controls require the current build.

[Phone answer](stage5-phone.png) · [Phone graph](stage5-graph-phone.png) · [Seven-item graph](stage5-graph.png) · [Test record](../PROGRESS.md)
