# Stage 8 · Bay Area heat

[Open Atlas](http://127.0.0.1:5185/?atlas) · [Desktop](stage8-atlas.png) · [Phone](stage8-phone.png)

Which Bay Area counties saw the highest monthly average of daily maximum temperatures? July 2024 ranges from 74.6 °F in San Francisco to 96.7 °F in Solano. Select a county in either view. Try the year, month, temperature threshold and conversion to Celsius. Keyboard users can tab to an outline and use Space or Enter. The table is available even if graphics or the local boundary file are unavailable.

Choose **Cite in brief**. Follow the numbered reference and choose **Open in Atlas**. Check the method, county, month, release and units. Saving the same observation to the canvas reuses the same item. Export a private backup and restore it in a fresh profile. The evidence manifest retains the original tenths of °F and the input versions.

## Source register

* The owner confirmed [bilawalsidhu/gods-eye-view](https://github.com/bilawalsidhu/gods-eye-view/tree/0aabd433da6e157d7a03b3877767c32d4594dda0). Its [license](https://github.com/bilawalsidhu/gods-eye-view/blob/0aabd433da6e157d7a03b3877767c32d4594dda0/LICENSE) covers code. The [catalog](https://github.com/bilawalsidhu/gods-eye-view/blob/0aabd433da6e157d7a03b3877767c32d4594dda0/DATA_SOURCES.md) gives source-specific terms. We use one pack, [US Census Bureau counties](https://github.com/bilawalsidhu/gods-eye-view/tree/0aabd433da6e157d7a03b3877767c32d4594dda0/src/data/local_data/us_census_counties), credited to the Bureau via GodsEyeView. NOESIS decodes the pack independently. No repository application code or texture is included. Forecasts would mix time bases with historical estimates. Transport feeds and individual tracks are irrelevant to this question. No imagery, live APIs or commercial map tiles are used.
* [US Census Bureau](https://www2.census.gov/geo/tiger/GENZ2025/shp/cb_2025_us_county_5m.zip) 2025 cartographic boundaries at 1:5,000,000. The pack identifies public-domain US government data. The original ZIP matches the pack's SHA-256. All nine GEOIDs and names match its DBF. The local SVG uses generalized, delta-decoded shapes in a local equirectangular projection near 38° N. Some small islands are omitted. Outlines are for orientation. Labels and representative latitudes use approximate main polygon centroids. Do not use these outlines for parcel measurements.
* Independent [NOAA NCEI nClimDiv county data](https://www.ncei.noaa.gov/monitoring-content/data/us/climdiv/monthly/current/) from the December 7, 2026 release. The [county format and method](https://www.ncei.noaa.gov/monitoring-content/data/us/climdiv/monthly/current/county-readme.txt) describe area weighting from an interpolated nominal 5 km grid. Element 27, California climate state 04 joined to Census state 06 by three-digit county code. Each of 540 entries covers a month in 2021–25. Daily maximums are averaged across the month. NOAA may revise estimates, especially the most recent two years. Missing -99.99 stays null. Temperature bands operate on source tenths before conversion, display rounds to one decimal. These are county estimates, with no claim about any particular street. [NOAA data use](https://psl.noaa.gov/data/obs/download/DownloadUsage.html) · US government public-domain data, with agency credit and no endorsement implied.
* Downloads cost $0. No access key, per-view charges, tracking, external tile request or third-party cache. Only the pinned extracts ship. The optional boundary request is same-origin, omits credentials, bypasses caching and checks its digest. HTTP 429 disables manual retry until Retry-After expires. There is no automatic retry. A changed file fails closed and leaves the table available.

## Rebuild

Save the following inputs in a separate folder. The rolling NOAA directory can retire dated files. Keep the exact file for regeneration. The repository includes both finished extracts for offline use.

| Local name | Input | SHA-256 |
| --- | --- | --- |
| gev8.json | [counties.json](https://raw.githubusercontent.com/bilawalsidhu/gods-eye-view/0aabd433da6e157d7a03b3877767c32d4594dda0/src/data/local_data/us_census_counties/counties.json) | b6d5d1dc631cfe0dcdf784b518a2fd59ef34fc8022d06d7cf318619419b62c8a |
| official8.zip | [Census ZIP](https://www2.census.gov/geo/tiger/GENZ2025/shp/cb_2025_us_county_5m.zip) | faec522080681e79be5be435c981009a77891206ff8a7f1d142f3bf5da9ebd74 |
| noaa8.txt | [climdiv-tmaxcy-v1.0.0-20261207](https://www.ncei.noaa.gov/monitoring-content/data/us/climdiv/monthly/current/climdiv-tmaxcy-v1.0.0-20261207) | 1d729201336f9f57a061460497392fb5c33fe77a18f0e81e24fce3f6290cb31a |

Run `python tools/prepare_bay.py INPUT_DIRECTORY` using Python 3.10 or newer, then `git diff -- data/bay.json public/bay.json` and `npm test`. Retain this release and validation logic when adding another vintage. A new file with different inputs requires a separately versioned import.

## Rollback

Back up before upgrading. An observation uses schema 5 and requires Stage 8 or later. Older projects retain their previous backup schema. Stop the local service before switching versions. For Stage 7 use commit `736ba36`, its original database copy, and a pre-upgrade browser profile or compatible backup. Keep new geographic projects separately for the current app. No destructive database migration is needed.
