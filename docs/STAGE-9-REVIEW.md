# Stage 9 · Street shadow study

[Open study](http://127.0.0.1:5185/?shadows) · [3D](stage9-study.png) · [Plan](stage9-plan.png) · [Table](stage9-table.png) · [Phone](stage9-phone.png)

How much of a footpath would be shaded if the building on its south side were taller? The three-dimensional view makes the wall height and setback visible together. Turn the camera to see the edge of its shadow. The overhead plan holds the building footprint fixed so you can judge the covered strip directly. The table gives the area even without graphics.

## Try it

1. In [Atlas](http://127.0.0.1:5185/?atlas) select Alameda, July 2024, then **Study shadows**. The mean daily high for that county and month is 90.2 °F. This is background information. Solar geometry uses the month and a representative latitude.
2. Leave the path 5 m from the wall. At solar noon on July 15 the 12 m baseline shades none of the path. The proposed 22 m building shades 32.0 m² of 72 m², or 44.4%. Switch between **Baseline** and **Proposal**. Toggle **Plan** for an overhead view. Both views face south with north toward the viewer.
3. Use the arrow keys on **Proposed height**. At 21 m the shaded share is 34.8%. At 23 m it is 54.0%. Try moving **Solar time** to 09:00. A finite wall can cast a long shadow and still leave one end of the path exposed. The printed north reach alone cannot describe the covered area.
4. Choose **Cite in brief**. Open its numbered citation, then **Open shadow study**. Check the inputs, date, method and result. Changing an input and saving produces a separate scenario. View angle and projection affect presentation only. A saved study preserves both heights, regardless of which one is visible.
5. Use **Export → Private project backup**, then restore in a new profile through **Settings → Restore project**. Return from the brief. The evidence manifest contains the source versions, units, model, inputs and calculated outputs.

## What is known and assumed

[Stage 8](STAGE-8-REVIEW.md) records the public data, locations, source terms and frozen releases. Each study uses a latitude rounded to 0.01° from the county's approximate main polygon centroid. The county mean temperature never enters the shade calculation.

The building is an assumed opaque, flat-roofed rectangular prism, 24 m east to west and 10 m deep. The path is a parallel 24 m by 3 m rectangle with both ends aligned. Setback is measured from the wall to the near path edge. The ground is level. No building survey, address, personal location, parcel source or third-party 3D asset is involved. Facade and road markings are illustrative.

The available inputs cover 4–36 m of proposed height, 1–12 m of setback and 09:00–15:00 in 15-minute solar-time increments. The sensitivity rows intentionally extend one metre on either side of the selected height. Solar noon is the meridian crossing. It can differ substantially from 12:00 on a clock.

### Model noesis-shade-1

Use the [NOAA Global Monitoring Laboratory solar equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) for the fractional year and declination at noon on day 15 of the selected month. Account for leap years and hold that declination constant for the day. Apparent solar time is an input, so the calculation needs no longitude or time-zone conversion. Hour angle in degrees is minutes after solar noon divided by four. The code converts to radians before trigonometry.

Let the unit vector toward the sun be (E, N, U) in local east, north and up axes. A roof point at height H projects to the ground with displacement (−HE/U, −HN/U). For positive north reach R, define k = |E/N|. At north distance y the shaded length on this particular aligned strip is max(0, 24 − ky). The upper limit b is the smallest of R, setback + 3 and 24/k, taking 24/k as unbounded at noon. If b exceeds setback a, the shaded square metres equal (b − a) × (24 − k × (a + b) / 2). Otherwise the result is zero.

The visible shadow is a swept footprint clipped to the scene, then to the path. A 3D orthographic projection transforms the vertices and permits camera rotation. The numeric table uses the integral above, independent of rendering. Neither projection requires WebGL, GPU acceleration, a remote model or a paid tile provider.

### Checks and limits

- A 6 m wall at latitude 45° under equinox noon sun has a 6 m shadow. At a 5 m setback it covers exactly 24 m². At a height of 5 m coverage falls to zero.
- An independent grid of 480 by 240 rays from the path to the wall checks 56 morning, noon and afternoon cases. All were within 0.17 m² of the integral. The grid checks shadow clipping given the same sun direction. It does not independently certify the solar ephemeris.
- Tests also cover solstice declination, leap year, east/west symmetry and 27,000 combinations of the nine locations, sixty months, twenty-five time steps and two setback extremes. The last check compares four heights for monotonicity and physical bounds.
- This is a direct sunlight estimate at one instant. Terrain, cloud, vegetation, adjacent obstructions, reflection, refraction and the solar disc are excluded. A different day, site or obstruction can materially change the result. To assess temperature, measure shade, wind, radiation and surface or air temperature at the site. To assess walking, collect pedestrian counts and compare similar sites and time periods. No field validation or independent professional review has taken place.
- Run `node tests/geo-perf.mjs` after a build with Playwright Chromium installed and port 5197 available. It uses temporary memory-only data, GPU disabled, a 390 by 844 viewport and normal and 4× throttled CPU. It checks 60 updates per view after warmup and reports time to the next animation-frame callback. Hardware, concurrent load and browser scheduling affect these numbers. This does not measure physical display latency.

## Independent solar check

The [NOAA solar approximation](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) uses representative latitude and time. To check the default example independently I sampled [NASA JPL Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html) at 37.65° N, 122° W, sea level, without atmospheric refraction. This longitude is an assumed reference for comparing solar noon. It is independent of any user's coordinates. The [reproducible query](https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%2710%27&CENTER=%27coord%40399%27&COORD_TYPE=%27GEODETIC%27&SITE_COORD=%27-122,37.65,0%27&OBJ_DATA=%27NO%27&MAKE_EPHEM=%27YES%27&EPHEM_TYPE=%27OBSERVER%27&START_TIME=%272024-07-15%2019%3A55%27&STOP_TIME=%272024-07-15%2020%3A35%27&STEP_SIZE=%271m%27&QUANTITIES=%274%27&ANG_FORMAT=%27DEG%27&APPARENT=%27AIRLESS%27&CSV_FORMAT=%27YES%27) covers July 15, 2024 at one-minute intervals near local solar noon. At 20:14 UTC the Sun was nearly due south, at an azimuth of 179.92°.

| 22 m building with 5 m setback | NOESIS | JPL elevation substituted at noon |
| --- | ---: | ---: |
| Solar elevation | 73.942° | 73.688° |
| North reach | 6.33 m | 6.44 m |
| Area in shade | 31.98 m² | 34.52 m² |
| Share of path | 44.4% | 47.9% |

The right column uses the JPL elevation with a due-south sun and the same wall and path. The 0.25° solar elevation difference shifts the shadow edge by about 11 cm in this example. That changes the share by **3.5 percentage points**. This is one sensitivity check. It cannot establish a general error bound. Both calculations agree that the 12 m baseline leaves this path in full sun.

## Rollback

Back up browser projects and the account database before changing versions. Schema 6 is reserved for projects with studies. Schemas 1–5 remain readable. Schema 5 is sufficient for Atlas-only projects. The service checks versions and rejects changes to saved geographic inputs. Stop the service before switching versions. Use Stage 8 commit `c9058a6`, a separate folder and the pre-upgrade account snapshot or compatible browser backup. Keep projects containing studies in Stage 9 or newer. Never reuse a live database with older code.
