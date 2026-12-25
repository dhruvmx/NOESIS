import { mkdir, writeFile, copyFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { renderHome, renderReport, example } from "../server/pages.mjs";

function origin(input) {
  const u = new URL(input);
  if (u.protocol !== "https:" || u.href !== u.origin + "/")
    throw Error("Expected a bare HTTPS origin.");
  return u.origin;
}
// Only built-in public content can enter this export. No account store is opened.
export async function exportSite(directory, site, workspace) {
  const base = origin(site),
    app = origin(workspace);
  if (base === app) throw Error("Use a separate workspace origin.");
  const font = (await readdir("dist/assets")).find((f) =>
    /^dm-sans-latin-wght-normal-[\w-]+\.woff2$/.test(f),
  );
  if (!font) throw Error("Build the application first.");
  await mkdir(directory);
  await mkdir(join(directory, "example"));
  const links = (html) =>
    html
      .replace(/href="\/(?=[?"])/g, 'href="' + app + "/")
      .replaceAll("/preview/bay-area-heat", "/example/")
      .replaceAll("/preview/", "/")
      .replaceAll(
        "Local preview · Search indexing disabled",
        "NOESIS · Visual research workspace",
      )
      .replaceAll("Open local accounts", "Open accounts")
      .replaceAll("Local accounts", "Accounts");
  const files = {
    "index.html": links(renderHome(base)),
    "example/index.html": links(renderReport(base, example, "bay-area-heat")),
    "robots.txt":
      "User-agent: *\nAllow: /\nSitemap: " + base + "/sitemap.xml\n",
    "sitemap.xml":
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
      base +
      "/</loc></url><url><loc>" +
      base +
      "/example/</loc></url></urlset>",
  };
  for (const [name, text] of Object.entries(files))
    await writeFile(join(directory, name), text);
  for (const name of ["mark.svg", "promenade.jpg"])
    await copyFile("dist/" + name, join(directory, name));
  await copyFile("dist/assets/" + font, join(directory, "reader.woff2"));
}
if (import.meta.main)
  await exportSite(
    "public-site",
    process.env.NOESIS_SITE_ORIGIN,
    process.env.NOESIS_WORKSPACE_ORIGIN,
  );
