import {
  atlasSource,
  observation,
  siteCitation,
  counties,
} from "../src/atlasModel.ts";
import { readerStyle } from "./readerStyle.mjs";
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon =
  '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 10h15m-6-6 6 6-6 6"/></svg>';
const link = (path, label, cls = "") =>
  '<a class="go ' + cls + '" href="' + path + '">' + esc(label) + icon + "</a>";
const brand =
  '<a href="/" aria-label="NOESIS workspace home" class="brand"><img alt="" src="/mark.svg" width="30" height="30">NOESIS</a>';
const ref = (code) => ({
  kind: "Atlas",
  label: siteCitation(observation(code, 42, "F")),
});
const ranked = counties
  .map((c) => ({ name: c.name, value: c.tenths[42] / 10 }))
  .sort((a, b) => b.value - a.value);
export const example = {
  title: "Where was the Bay Area hottest in July 2024?",
  paragraphs: [
    {
      text: "Solano County had the highest mean daily high at 96.7 °F [source 1]. San Francisco had the lowest at 74.6 °F [source 2]. That puts the two counties 22.1 °F apart.",
      refs: [ref("06095"), ref("06075")],
    },
    {
      text: "Alameda County averaged 90.2 °F [source 1]. That makes it a useful place to start a shade study, but the county figure cannot tell us which sidewalk was hottest.",
      refs: [ref("06001")],
    },
    {
      text: "Before choosing a street, compare shade at different hours and measure heat along the actual routes. Include a second site with similar foot traffic to help separate the effects of shade from those of location.",
      refs: [],
    },
  ],
};
function page(
  origin,
  path,
  title,
  description,
  main,
  article = false,
  review = false,
) {
  const url = esc(origin + path);
  const clean = esc(title);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${clean}</title>
 <meta name="description" content="${esc(description)}"><link rel="canonical" href="${url}">
 <meta property="og:title" content="${clean}"><meta property="og:description" content="${esc(description)}">
 <meta property="og:url" content="${url}"><meta property="og:site_name" content="NOESIS">
 <meta property="og:type" content="${article ? "article" : "website"}"><meta property="og:image" content="${origin}/promenade.jpg">
 <meta property="og:image:alt" content="Concept illustration of a tree-lined promenade"><meta name="twitter:card" content="summary_large_image">
 <link rel="icon" href="/mark.svg"><style>${readerStyle}</style></head><body${review ? ' class="proof"' : ""}>
 <a class="skip" href="#content">Skip to content</a>
 <header>${brand}<nav aria-label="Reader">${article ? '<a href="/preview/">Overview</a>' : '<a href="/preview/bay-area-heat">Example brief</a>'}${link("/", "Open workspace", "outline")}</nav></header>
 <main id="content">${main}</main><footer>${brand}<span>Local preview · Search indexing disabled</span>${link("/?account", "Local accounts")}</footer></body></html>`;
}
export function renderHome(origin) {
  const main = `<section class="hero"><div class="pitch">
 <h1>Write a brief your readers can check.</h1>
 <p>Connect papers, notes and data on a research canvas. Cite a finding in your brief and follow it back to the exact passage or observation.</p>
 ${link("/preview/bay-area-heat", "Read the example brief", "primary")}
 </div>
 <figure class="canvas" aria-label="How research becomes a brief">
 <svg viewBox="0 0 560 490" preserveAspectRatio="none" class="threads" aria-hidden="true"><path d="M176 132C245 132 223 242 309 242M152 149C152 235 100 215 100 322M423 264C423 344 348 396 272 396"/></svg>
 <div class="question"><small>Research question</small>Where should we study street shade?</div>
 <div class="photo"><img src="/promenade.jpg" alt="Afternoon light through trees along a pedestrian route"><small>AI illustration</small></div>
 <a href="/preview/bay-area-heat#source-3" class="sample"><small>Alameda · July 2024</small><strong>90.2 °F</strong><span>Mean daily high</span><small>NOAA NCEI ${icon}</small></a>
 </figure></section>
 <section class="walk"><div><p class="tag">Inside the example</p><h2>Nine counties, one question</h2></div>
 <div><p>Start with July temperatures in the Bay Area. Compare the counties in Atlas, then trace a number from the brief to its source and see what the data leaves open.</p><div class="links">${link("/?atlas", "Explore Atlas")} ${link("/preview/bay-area-heat#evidence", "Check a citation")}</div></div></section>
 <section class="walk"><div><p class="tag">Sharing a brief</p><h2>Decide what leaves the project</h2></div><div><p>Open a project in a local account. Under Share, choose Reader page to select paragraphs, check usage rights and see the reader’s view. Files, notes and account details stay in the workspace.</p>${link("/?account", "Open local accounts")}</div></section>`;
  return page(
    origin,
    "/preview/",
    "NOESIS – Visual Research Workspace for Cited Briefs",
    "Collect papers, connect evidence on a visual canvas and write a brief with citations your readers can check. Explore a worked Bay Area heat study.",
    main,
  );
}
function content(snapshot, markdown = false) {
  const refs = [];
  const paragraphs = snapshot.paragraphs.map(({ text, refs: local }) => {
    const base = refs.length;
    refs.push(...local);
    const literal = markdown ? markdownText(text) : esc(text);
    const sentence = literal.replace(/\[source (\d+)\]/g, (_, i) => {
      const n = base + Number(i);
      return markdown
        ? "[" + n + "]"
        : '<a class="cite" href="#source-' +
            n +
            '" aria-label="Source ' +
            n +
            '">[' +
            n +
            "]</a>";
    });
    return markdown ? sentence : "<p>" + sentence + "</p>";
  });
  return { refs, paragraphs };
}
function markdownText(text) {
  return text
    .replace(/[\\*_\x60<>#~!|]/g, "\\$&")
    .replace(/\[(?!source \d+\])/g, "\\[");
}
export function asMarkdown(snapshot) {
  const { refs, paragraphs } = content(snapshot, true);
  return (
    [
      "# " + markdownText(snapshot.title),
      ...paragraphs,
      ...(refs.length
        ? [
            "## Sources",
            ...refs.map(
              (r, i) =>
                i +
                1 +
                ". " +
                markdownText(r.label) +
                (r.quote ? "\n\n> " + markdownText(r.quote) : ""),
            ),
          ]
        : []),
    ].join("\n\n") + "\n"
  );
}
function chart() {
  return `<figure class="chart"><figcaption>Mean daily high <span>July 2024 · °F</span></figcaption>
 <table><thead><tr><th>County</th><th>Temperature (°F)</th></tr></thead><tbody>${ranked.map((r) => `<tr><th scope="row">${r.name}</th><td><i aria-hidden="true" style="--size:${((r.value - 70) / 30) * 100}%"></i>${r.value.toFixed(1)}</td></tr>`).join("")}</tbody></table>
 <small>Bars start at 70 °F. Source · NOAA NCEI nClimDiv, December 2026 release.</small></figure>`;
}
export function renderReport(origin, snapshot, slug) {
  const demo = slug === "bay-area-heat",
    proof = slug === "review",
    path = "/preview/" + slug;
  const { refs, paragraphs } = content(snapshot);
  const main = `<article><div class="byline">${demo ? "Worked example · Bay Area heat" : "Research brief"}</div>
 <h1>${esc(snapshot.title)}</h1>
 ${paragraphs.map((p, i) => p + (demo && i === 0 ? chart() : "")).join("")}
 ${demo ? '<div class="links">' + link("/?atlas", "Compare in Atlas") + link("/?shadows", "Test a street design") + "</div>" : ""}
 ${
   refs.length
     ? `<section id="evidence"><h2>Sources and method</h2>
 <ol>${refs.map((r, i) => `<li id="source-${i + 1}" tabindex="-1">${r.quote ? "<blockquote>" + esc(r.quote) + "</blockquote>" : ""}${esc(r.label)}</li>`).join("")}</ol>
 ${
   refs.some((r) => r.kind === "Atlas")
     ? '<p class="credit">County estimates cannot establish street conditions.' +
       ' <a href="' +
       atlasSource.url +
       '" rel="noreferrer">NOAA county files</a> · <a href="https://github.com/bilawalsidhu/gods-eye-view/tree/' +
       atlasSource.pack +
       '/src/data/local_data/us_census_counties" rel="noreferrer">Census boundaries via GodsEyeView</a></p>'
     : ""
 }</section>`
     : ""
 }
 ${proof ? "" : link(path + ".md", "Download Markdown", "outline")}</article>`;
  const desc = demo
    ? "A worked example comparing daily high temperatures across nine counties with linked NOAA observations, a ranked table and limits on interpretation."
    : "Read the reviewed brief “" + snapshot.title + "” in NOESIS.";
  return page(
    origin,
    path,
    snapshot.title + " – NOESIS",
    desc,
    main,
    true,
    proof,
  );
}
