# NOESIS · Follow-up to the twelve-stage review

Run the matching server and client together. Use Node 24, `npm ci --ignore-scripts`, `npm run build`, then `npm start`. The local [landing page](http://127.0.0.1:5185/preview/) links to the existing [workspace](http://127.0.0.1:5185/). Existing projects remain on the same origin. An older running service cannot serve all the new assets.

## 1. Discover

The default catalogue is a dated [Crossref REST](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) metadata snapshot. Its initial 4,235 DOIs came from 15 bibliographic queries. Topics are retrieval labels and can overlap. This is a sample of results, not a ranking of research quality. Each record carries its own retrieval time. The catalogue contains bibliographic metadata only. Review rights before using full text.

Filter the loaded catalogue by author, title, journal, DOI or topic. Choose a sort and jump pages. Search Crossref separately for live results. Indexing, filtering and sorting run in a browser worker. Searches include publication years. Only the requested page returns to the main thread. Saving uses the existing identity, duplicate and citation workflow. Zotero collection filtering preserves selected rows and lists their names even when the filter hides them.

Refresh or extend the sample with `npm run catalog -- "industrial design" "open science"` and rebuild. The importer filters invalid metadata and limits large author lists. It merges by DOI and does not remove older entries. Review provider errors and check notices before using records in a release.

### MongoDB

The optional application adapter reads only a dedicated public catalogue. It never copies the private SQLite workspace into MongoDB. A chat plugin session cannot supply permanent runtime credentials to a deployed app.

Use a read-only database identity limited to one reviewed collection. Set `NOESIS_MONGODB_URI`, `NOESIS_MONGODB_DATABASE` and `NOESIS_MONGODB_COLLECTION` in the server environment. Install the locked dependencies before enabling this option. Keep credentials out of the client, repository and screenshots. Documents must use the same public metadata structure as data/catalog.json with an additional Boolean `public` set to true. Only Crossref records are accepted. The service checks metadata, removes duplicate DOIs and limits the response to 10,000 input documents and 16 MB before serialization. It caches successful requests for five minutes. A failed connection shows a labelled snapshot fallback and allows another database attempt after 15 seconds. Run `npm run catalog:check` in the configured server environment for an explicit read-only check. It reports counts only and exits unsuccessfully when the database cannot supply a valid catalogue. It never substitutes the bundled snapshot. The driver was checked against a simulated MongoDB endpoint with the full catalogue. Validate live access against the intended cluster before relying on this setting.

## 2. Import and recovery

Select multiple files in a browser project. The queue processes up to 20 files totalling 60 MiB, checks duplicates and imports accepted files in one edit. **Save queue locally** explicitly retains copies in IndexedDB until cleared. Reopen the same project and choose Import image or document → Resume queue. Clear stored copies on shared devices. Account projects do not offer this queue. It resumes by rechecking files when reopened. It does not run while the browser is closed.

For an individual scanned PDF, select **Recognize scanned PDF**. English OCR runs in a local Tesseract worker, up to 20 pages. Check every page before saving. Only the corrected transcript is added in this mode. Keep the scan separately. Citations point to the transcript, without original scan coordinates.

## 3. Data lab

Flat Parquet imports convert to CSV using hyparquet in a worker. Keep the binary original. CSV limits apply after conversion. Unsupported nested columns, compression or large rows may require preprocessing. Verify dates, identifiers, numeric precision, units and missing values in the preview.

In a saved dataset choose **SQL**. Run one SQLite SELECT against `observations` in an isolated worker. The view uses the selected revision and shows transient output. Query text and results are not saved to the notebook. A five-second execution limit and result limits apply. Use the chart or notebook workflow for reproducible saved work.

## 4. Terrain

Open Terrain below the Atlas table. The mesh and numeric table share 33 × 33 elevation samples around each county label. Choose a north–south offset and inspect the corresponding west–east transect. The default vertical scale exaggerates relief by three. Select 1× for equal horizontal and vertical scale before projection.

Rebuild with `python tools/prepare_terrain.py` and Pillow. [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/) use the [Terrarium format](https://github.com/tilezen/joerd/blob/master/docs/formats.md). [Source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) includes USGS 3DEP, SRTM and GMTED2010. Samples are rounded to metres and spaced approximately 240 m apart. They are unsuitable for site engineering. The shadow model still uses a hypothetical level street.

## 5. Landing and public release

The [CloakGPT reference](https://www.cloakgpt.ca/) informed the short introduction, paired calls to action and hands-on demo. NOESIS uses its own existing typography, colours, research examples and script-free controls. Header and footer branding on the landing page link to the landing page. Open workspace remains a separate action. The data and citations come from the same source as the worked example. Set the starting county and calendar month in data/study.json. The first year describes the source dataset and must stay synchronized with it. Release labels, year options, temperature comparisons and chart bounds derive from the data. Local preview pages remain excluded from indexing.

To stage a static site, configure distinct bare HTTPS origins in `NOESIS_SITE_ORIGIN` and `NOESIS_WORKSPACE_ORIGIN`. Run `npm run site` after building. It creates a new public-site directory and refuses to overwrite an existing directory. The allowlist contains two HTML pages, sitemap, robots file, font, illustration and mark. It never opens an account database. Confirm that the workspace origin actually offers the linked features, review the example rights and decide on hosting before publishing.

## Remaining external checks

A live MongoDB plugin connection and a consented private Zotero library require access. Public DNS, hosting, customer trials, hardware assistive technology, field performance, independent security review, surveyed terrain and owner acceptance remain open. Existing local fixtures and automated checks cannot establish these outcomes. Device capture, an extension SDK and broader simulation tools remain separate scope decisions.
