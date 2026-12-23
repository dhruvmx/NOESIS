# Evidence and dependency notes

## Example project

The [EPA overview](https://www.epa.gov/heatislands/what-are-heat-islands) informs the website card. Its card body is an original summary, so a selection there refers to the saved summary. A URL alone never downloads a page.

The paper is Ziter, Pedersen, Kucharik and Turner (2019), [Scale-dependent interactions between tree canopy cover and impervious surfaces reduce daytime urban heat during summer](https://doi.org/10.1073/pnas.1817561116), PNAS 116, 7575–7580. The short passage is transcribed from the abstract on the first page of the [author-hosted paper](https://www.carlyziter.com/uploads/5/3/4/6/53462323/ziter_etalpnas2019_urbanheat.pdf). The precise character offsets apply to that stored excerpt. The sample library contains only that passage plus metadata. It does not bundle the paper.

The example chart uses the authors' estimates on PDF page 3 in the paragraph discussing figure 2 E–H. For the change from 0% to 100% impervious cover, the modeled mean increases in daytime air temperature at 10, 30, 60 and 90 m radii were 0.5, 0.7, 1.0 and 1.3 °C respectively. The chart represents the Madison study's reported estimates. It neither measures walkability nor supplies a live feed. The fieldwork plan is a proposed exercise. See [image records](images.md) for both generated illustrations.

## Local dependencies

The [lock inventory](dependencies.md) contains exact versions and reported SPDX labels, including optional platforms. Notices are in [THIRD-PARTY-NOTICES.txt](../THIRD-PARTY-NOTICES.txt). Review again for a future distribution model.

| Library | Pin | License | Decision |
| --- | --- | --- | --- |
| [React and React DOM](https://react.dev/learn/build-a-react-app-from-scratch) | 19.3.1 | MIT | Client workspace |
| [Vite](https://vite.dev/guide/) | 8.4.5 | MIT | Builds static assets for the private review |
| [TypeScript](https://www.typescriptlang.org/docs/handbook/react.html) | 7.1.2 | Apache-2.0 | Strict checking |
| [Lucide React](https://lucide.dev/license) | 1.96.0 | ISC package, additional credits in notice | UI icons |
| [DM Sans](https://fontsource.org/fonts/dm-sans/use) | 5.3.1 | OFL-1.1 | Locally served Latin variable face, system fallback |
| [PDF.js](https://mozilla.github.io/pdf.js/examples/) | 6.5.438 | Apache-2.0 | Deferred browser worker for page text |
| [React Markdown](https://github.com/remarkjs/react-markdown) | 10.1.0 | MIT | Deferred rendering, raw HTML skipped and remote images suppressed |
| [Zod](https://zod.dev/) | 4.6.7 | MIT | Startup-independent project restore validation |
| [Playwright and axe](https://playwright.dev/docs/accessibility-testing) | 1.66.1 and 4.14.1 | Apache-2.0 and MPL-2.0 | Development checks only |
| [Prettier](https://prettier.io/docs/install) | 3.10.3 | MIT | Development formatting |

The app uses browser [IndexedDB transactions](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB) and a small loopback Node file server. The [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) is called only from the DOI lookup button. It sends a public DOI in the URL and standard network metadata. It requests no credentials and saves only selected reference fields. Check [current access policies](https://www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/) before scaling. No user library connection, content extraction from remote sites or external model request occurs.
