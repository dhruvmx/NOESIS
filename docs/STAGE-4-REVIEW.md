# Review Stage 4 · Research library and discovery

Open [Discover on this computer](http://127.0.0.1:5185/?discover) while the Stage 4 service is running. See [start instructions](../README.md) for an extracted ZIP or checkout. The local browser project works without a NOESIS or Zotero account.

## Try it offline first

1. Choose **Add → New project** and give it a question. In **Discover**, select **Import file** and choose [zotero-canopy.json](../tests/fixtures/zotero-canopy.json) from the extracted project. This is a real CSL-JSON export for a [2019 tree canopy paper](https://doi.org/10.1073/pnas.1817561116). Check **Details** for all four authors, publication date, journal, pages, DOI and source ID. Cancel once and confirm the library is unchanged.
2. Repeat, choose a local collection if desired and select **Apply changes**. Wait for **Saved**. Open **Export → Source library**. With just this reference, the JSON data should match the fixture field by field. Import the same file again. The existing record should be unchanged with nothing selected.
3. In **List**, open the source and choose **Edit item**. Give it a shorter local title and add a **Local comment**. Save, reopen the reference and cite it in the brief. Use **Export → Private project backup**, then **Settings → Restore project**. Inspect the comment and follow the citation in the separate restored copy.
4. In **Discover → Crossref**, use **Details** on a reading-list entry and choose **Save**. This curated list of four papers is packaged with the app. The little covers are original geometric illustrations. Opening the publisher link leaves the app.

![Preview of the original CSL file in a new project](stage4-import.png)

## Optional online checks

**Crossref** · Enter `urban heat street trees cooling`, set **Filters → Publication type** to **Journal article**, then choose **Search Crossref**. Adjust the year range, move to the next page and check the query and retrieval date. Each request includes the entered terms, publication filters, page information and requested fields. A DOI lookup in the reference form sends the entered DOI. Unsubmitted typing, project text and comments stay local.

Look for **Saved** on an existing reference, **Compare** on a possible match or **Review update** if a saved Crossref record differs. Inspect both columns before accepting changes. The offline list is a snapshot, so check its retrieval date before replacing a newer record. NOESIS shows corrections, concerns, retractions and withdrawals reported in applicable Crossref update metadata. It cannot establish a paper's current status from the absence of a notice. Verify important citations at the publisher.

**Public Zotero example** · Select **Zotero → Group**, enter `392292` for the [public test library](https://www.zotero.org/groups/392292), leave the key blank and choose **List collections**. Choose the row with collection key `MX9FK9GQ` on desktop, then **Check collections**. Public data can change. Inspect the destination, apply the selected references, wait for the save, then check the same collection again. If the versions are unchanged, the second check fetches no citation records. **Disconnect** ends the connection. The references remain available offline.

**Private Zotero** · Use only a library you have authority to read and copy into the chosen project. A NOESIS workspace can have other members who can read and export all of its contents, including comments. Choose Personal or Group, the numeric library ID and a dedicated read-only key restricted to that library. NOESIS checks key permissions with Zotero before listing the library. A write grant or a missing library grant is rejected. The key goes directly to Zotero in an HTTPS header. NOESIS holds it in memory while connected. Disconnect, leave this view or close the page to clear it. [Revoke the key at Zotero](https://www.zotero.org/settings/keys) to invalidate the grant itself.

## What changes on refresh

- **List collections** requests the collection directory for the chosen library. **Check collections** retrieves top-level item keys and versions for the exact selections, then citation metadata for new and changed records. Select subcollections separately. Refresh is manual. There are no Zotero writes, file downloads, publisher sign-ins or background checks.
- New references without notices are selected in a batch. Duplicates, changes, notices and removals need a decision. The preview compares the saved project with incoming data. **Keep local fields** retains edited title, author, year and link values while updating the underlying metadata. **Use incoming fields** replaces those values. Existing annotations, citation links, local comments and citation-title overrides remain. An existing Zotero link is protected from a different record.
- A missing membership can mean that someone moved the item. **Mark removed** records the absence from the checked collections and keeps the source and its citations. Memberships outside the selection stay in place. This is separate from a publisher withdrawal.
- On a timeout, offline error, inconsistent library revision or partial response, retry the check after the connection or library stabilizes. Respect the countdown when a provider asks for a delay. Revoked access clears the active connection. **Cancel preview** leaves the project unchanged. After applying a batch, use the project's undo command in this session or restore a backup as a separate copy.

![Simulated change to a Zotero title and the local override](stage4-changes.png)

## Scope and limits

| Area | Stage 4 behavior |
| --- | --- |
| File exchange | CSL-JSON arrays of 1–500 references, up to 5 MiB. Review pages contain 20 rows. Unsupported fields are reported. A malformed record rejects the batch before a save. Export from Zotero as CSL JSON for this path. |
| Record fidelity | [Supported bibliographic fields](../src/bibliography.ts) include original IDs, roles, dates, types and locators. CSL export reflects local edits. Replacing a structured author list with free text produces a literal author. Replacing a date with a year exports that year. Comments, sync state and project links belong to the private backup. |
| Matching | Zotero identity, DOI, URL, CSL ID or matching title and year can identify a candidate. File-local IDs and similar titles can collide. Inspect the comparison before linking two records. |
| Crossref | Six results per request, up to 9,996 results. Narrow the search beyond this limit. Unreadable results are counted separately. |
| Zotero | Directory pages of 100, up to 1,000 collections. Select 1–10 collections with up to 500 distinct top-level records per check. Changed records load in groups of 50. |
| Network | Both connectors use direct HTTPS GET requests, omit cookies and referrers, reject redirects and stop after 20 seconds or 6 MiB per response. Providers can see normal network information such as your IP address. |
| Rights | Metadata provides a reference only. Imported citation records omit notes, annotations, abstracts and attachment contents. Access to a record grants no additional permission to copy a paper. Add a PDF separately only if you have the necessary rights. |

## Verification boundaries

The [public provider script](../tests/public-providers.mjs) and isolated Chromium runs queried Crossref and a public Zotero group without credentials. The [contract tests](../tests/discovery.test.mjs) and [browser tests](../tests/discovery.spec.mjs) use fixtures for private grants, changed memberships, revocation, correction notices and throttling. No live private library, personal credentials or licensed full text were used. A consenting private sandbox remains the next check before relying on private sync.

The CSL file passed through the [official Zotero Translation Server](https://github.com/zotero/translation-server/tree/dc641b4e03bd0ac9060ece42e4b823301475afbd) in a separate local environment. NOESIS preserved all ten top-level fields and their nested values. A second import into Zotero assigned a new internal ID. Every other field, including the DOI, matched. An isolated Desktop launch was blocked by the environment. Desktop interaction and private Web API access remain unverified. The translator and its dependencies are outside the distribution.

Provider references include [Zotero Web API v3](https://www.zotero.org/support/dev/web_api/v3/basics), [Zotero synchronization](https://www.zotero.org/support/dev/web_api/v3/syncing), the [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) and [metadata terms](https://www.crossref.org/documentation/retrieve-metadata/rest-api/rest-api-metadata-license-information).

## Recovery and rollback

Before switching versions, keep a Stage 4 **Private project backup** and **Source library** export. Keep these files private. For accounts, take a full [service snapshot](04-local-accounts.md) with `node server/snapshot.mjs` from the service directory. Never use an older service to edit the only copy of a newer database.

To review the older application, extract the preserved Stage 3 ZIP into a separate folder. Use a separate data directory and restore a copy of the project backup. The older reader retains ordinary titles, brief edits, PDF files and citation locations. It can discard Stage 4 contributor structures, provider links, notices and local comments when saving. Keep the original Stage 4 files and restore them in Stage 4 to retain those fields. A browser workspace is tied to its original browser profile and port.

[Desktop view](stage4-discover.png) · [Dark phone view](stage4-phone.png) · [Verification record](../PROGRESS.md)
