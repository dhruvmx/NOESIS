import {
  atlasSource,
  initialCounty,
  initialMonth,
  releaseDate,
  observation,
  siteCitation,
  counties,
  when,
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
const workspaceBrand =
  '<a href="/" aria-label="NOESIS workspace home" class="brand"><img alt="" src="/mark.svg" width="30" height="30">NOESIS</a>';
const month = initialMonth;
const period = when(month);
const ref = (code) => ({
  kind: "Atlas",
  label: siteCitation(observation(code, month, "F")),
});
const ranked = counties
  .filter((c) => c.tenths[month] != null)
  .map((c) => ({ code: c.code, name: c.name, value: c.tenths[month] / 10 }))
  .sort((a, b) => b.value - a.value);
const hottest = ranked[0],
  coolest = ranked.at(-1),
  focus = ranked.find((c) => c.code === initialCounty) ?? hottest;
export const example = {
  title: `Where was the Bay Area hottest in ${period}?`,
  paragraphs: [
    {
      text: `${hottest.name} County had the highest mean daily high at ${hottest.value.toFixed(1)} °F [source 1]. ${coolest.name} had the lowest at ${coolest.value.toFixed(1)} °F [source 2]. That puts the two counties ${(hottest.value - coolest.value).toFixed(1)} °F apart.`,
      refs: [ref(hottest.code), ref(coolest.code)],
    },
    {
      text: `${focus.name} County averaged ${focus.value.toFixed(1)} °F [source 1]. That makes it a useful place to start a shade study, but the county figure cannot tell us which sidewalk was hottest.`,
      refs: [ref(focus.code)],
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
  const brand = article
    ? workspaceBrand
    : '<a href="/preview/" aria-label="NOESIS home" class="brand"><img alt="" src="/mark.svg" width="30" height="30">NOESIS</a>';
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
 <header>${brand}<nav aria-label="Reader">${article ? '<a href="/preview/">Overview</a>' : '<a href="#demo">Demo</a><a href="/?discover">Discover</a><a href="#faq">FAQ</a>'}${link("/", "Open workspace", "outline")}</nav></header>
 <main id="content">${main}</main><footer>${brand}<span>Local preview · Search indexing disabled</span>${link("/?account", "Local accounts")}</footer></body></html>`;
}
export function renderHome(origin) {
  const main = `<section class="intro"><div class="pitch">
 <h1>Write a brief <em>worth checking.</em></h1>
 <p>Bring papers, notes and data together on one canvas. Follow each claim back to the passage or measurement behind it.</p>
 <div class="actions">${link("/", "Start researching", "primary")} ${link("#demo", "Try the demo", "outline")}</div>
 </div></section>
 <fieldset id="demo" class="demo"><legend>Explore a research project</legend>
 <input type="radio" name="scene" id="board" checked><label for="board">Canvas</label>
 <input type="radio" name="scene" id="numbers"><label for="numbers">Data</label>
 <input type="radio" name="scene" id="brief"><label for="brief">Brief</label>
 <div class="stage">
 <div class="boardPane"><figure class="canvas" aria-label="How research becomes a brief">
 <svg viewBox="0 0 560 490" preserveAspectRatio="none" class="threads" aria-hidden="true"><path d="M176 132C245 132 223 242 309 242M152 149C152 235 100 215 100 322M423 264C423 344 348 396 272 396"/></svg>
 <div class="question"><small>Research question</small>Where should we study street shade?</div>
 <div class="photo"><img src="/promenade.jpg" alt="Afternoon light through trees along a pedestrian route"><small>AI illustration</small></div>
 <a href="/preview/bay-area-heat#source-3" class="sample"><small>${focus.name} · ${period}</small><strong>${focus.value.toFixed(1)} °F</strong><span>Mean daily high</span><small>NOAA NCEI ${icon}</small></a>
 </figure><div class="demoCopy"><small>01 / Research canvas</small><h2>Start with a question.</h2><p>Choose the temperature card to see the underlying source, or switch to Data to compare the counties.</p>${link("/?discover", "Find papers")}</div></div>
 <div class="dataPane">${chart()}<div class="demoCopy"><small>02 / Data lab</small><h2>Test the comparison.</h2><p>${hottest.name} and ${coolest.name} were ${(hottest.value - coolest.value).toFixed(1)} °F apart. Does a county average tell us where a pedestrian needs shade?</p>${link("/?atlas", "Inspect the map")}</div></div>
 <div class="briefPane"><div class="excerpt"><h2>${esc(example.title)}</h2>${content(example).paragraphs.slice(0, 2).join("").replaceAll('href="#source-', 'href="/preview/bay-area-heat#source-')}</div><div class="demoCopy"><small>03 / Cited brief</small><h2>Show your evidence.</h2><p>Follow a numbered citation to inspect the measurement and its limitations.</p>${link("/preview/bay-area-heat", "Read the example brief")}</div></div>
 </div></fieldset>
 <section class="walk"><div><p class="tag">Inside the example</p><h2>${ranked.length} counties, one question</h2></div>
 <div><p>Start with ${period} temperatures in the Bay Area. Compare the counties in Atlas, then trace a number from the brief to its source and see what the data leaves open.</p><div class="links">${link("/?atlas", "Explore Atlas")} ${link("/preview/bay-area-heat#evidence", "Check a citation")}</div></div></section>
 <section class="walk"><div><p class="tag">Sharing a brief</p><h2>Decide what leaves the project</h2></div><div><p>Open a project in a local account. Under Share, choose Reader page to select paragraphs, check usage rights and see the reader’s view. Files, notes and account details stay in the workspace.</p>${link("/?account", "Open local accounts")}</div></section><section id="faq" class="questions"><h2>Common questions</h2><details><summary>Do I need an account?</summary><p>You can start in your browser. Create a local account to share a project with other accounts on the same service.</p></details><details><summary>Can I take my research with me?</summary><p>Export your brief as Markdown, save your bibliography as CSL-JSON or download a private project backup including the originals.</p></details></section>`;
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
  const floor = Math.floor(coolest.value / 10) * 10;
  const ceiling = Math.max(floor + 10, Math.ceil(hottest.value / 10) * 10);
  return `<figure class="chart"><figcaption>Mean daily high <span>${period} · °F</span></figcaption>
 <table><thead><tr><th>County</th><th>Temperature (°F)</th></tr></thead><tbody>${ranked.map((r) => `<tr><th scope="row">${r.name}</th><td><i aria-hidden="true" style="--size:${((r.value - floor) / (ceiling - floor)) * 100}%"></i>${r.value.toFixed(1)}</td></tr>`).join("")}</tbody></table>
 <small>Bars start at ${floor} °F. Source · NOAA NCEI nClimDiv, ${releaseDate} release.</small></figure>`;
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
