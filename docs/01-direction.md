# Stage 1 design decision

The product name is NOESIS. The current audience hypothesis is professionals who repeatedly turn documents into cited client briefs. Evidence must stay usable for students and independent creators. The first test is whether a reader can check a specific sentence without asking its author where it came from.

## Proposed layout

```
NOESIS              | project dropdown     canvas / list / brief     export   add
Search and library  |       website ———— question ———————— visual
Projects            |          |            |                 |
Collections         |       note        passage ——————————— chart
Settings and help   | undo / redo        tools                      zoom
```

A single question anchors a visual argument. Use DM Sans for controls and research titles, Georgia for verbatim extracts. Align prose to the left. Use white paper #ffffff, neutral canvas #f8f9fb, ink #22232c, violet action #6541cf, lavender selection #efebff and pale yellow #fff4c8 for handwritten observations. Use a restrained dot grid and curved connections. Shorten the view to a list on narrow screens, with the same objects and actions available by keyboard. Inspectors open on request.

The early wireframe in the handoff dedicated space to an assistant. A persistent assistant has no task in this local phase. Give that width to the connections and use a contextual reader. The handoff palette is a proposal. The wireframe's violet gives the question a visible place among warm architectural references. The two generated city images illustrate scale and street design. Neither can establish facts about a particular place.

## Stage scope and acceptance

A user creates a project, adds a reference and a text source, extracts an exact passage, writes a note, connects it, places and moves it on a board, cites it in a brief and exports a readable copy. Reopen from storage and verify the same passage. Try invalid input, duplicate imports, undo and a stale tab. Review the empty project, populated canvas, reader, search and phone layout. Capture evidence and pause. This stage spans the M0 experiments and a local implementation of parts of F01–F08. Full M1 includes accounts and further quality work.

## Architecture decision 001

Use React and strict TypeScript with Vite, one module per major view, a validated portable project schema and IndexedDB for a single browser profile. No hosted services or API keys. This minimizes setup and keeps the prototype useful for real private drafts. The storage key is independent of the working brand. HTTP links are metadata. An explicit public DOI lookup is the only external data call. The board stores positions separately from content. A passage references read-only source text, page, revision and offsets. Verify the quote again before export. Keep placement edits reversible. Write changes in atomic transactions and surface version conflicts.

Compared with React Flow (MIT 13.1.0), a small DOM board with SVG curves gives direct control of ports, placement semantics and keyboard movement without bringing a graph editor into the reading experience. Reconsider React Flow for complex routing or large graphs after measurement. A Markdown editor with preview keeps authoring and export aligned. A structured editor such as Tiptap would require citation nodes and paste/serialization tests. Consider that in stage 2. No dependency on shader or animation packages is justified for this board. Reviewed the four preferred references for fit. No code copied.

The private handoff is archived under private-reference and excluded from Git and web builds. Work from the current prompts and progress. Interim numbers, example names, model choices, approvals and prior requests inside the transcript are background.
