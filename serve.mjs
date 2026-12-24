import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { extname } from "node:path";
const mime = {
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".jpg": "image/jpeg",
  ".css": "text/css",
  ".woff2": "font/woff2",
};
const address = "127.0.0.1";
const port = Number(process.env.NOESIS_PORT || 5185);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Choose a local port between 1024 and 65535.");
const { createApi } = await import("./server-build/api.mjs");
const api = createApi({
  directory: process.env.NOESIS_DATA || ".noesis",
  origin: "http://" + address + ":" + port,
});
const fonts = await readdir(new URL("./dist/assets/", import.meta.url));
const font = fonts.find((f) =>
  /^dm-sans-latin-wght-normal-[\w-]+\.woff2$/.test(f),
);
const server = createServer(async (req, res) => {
  if (req.url.startsWith("/api/")) return api.handle(req, res);
  const path = req.url.split("?")[0];
  if (
    path === "/preview" ||
    path.startsWith("/preview/") ||
    path === "/sitemap.xml"
  ) {
    try {
      return api.reader(req, res);
    } catch {
      res.writeHead(500);
      res.end("Page temporarily unavailable.");
      return;
    }
  }
  const asset =
    path === "/"
      ? "/index.html"
      : path === "/reader.woff2" && font
        ? "/assets/" + font
        : path;
  const type =
    asset === "/bay.json" ? "application/json" : mime[extname(asset)];
  if (
    req.headers.host !== address + ":" + port ||
    !["HEAD", "GET"].includes(req.method) ||
    !/^\/(assets\/)?[a-zA-Z0-9_.-]+$/.test(asset) ||
    !type
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  try {
    const body = await readFile(new URL("./dist" + asset, import.meta.url));
    res.writeHead(200, {
      "content-type": type,
      "cache-control": asset === "/bay.json" ? "no-store" : "no-cache",
      "x-content-type-options": "nosniff",
      "x-frame-options":
        asset === "/notebook-frame.html" ? "SAMEORIGIN" : "DENY",
      ...(asset === "/notebook-frame.html"
        ? {
            "content-security-policy":
              "frame-ancestors 'self'; sandbox allow-scripts",
          }
        : {}),
      "x-robots-tag": "noindex, nofollow",
    });
    res.end(req.method === "GET" ? body : undefined);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
server.requestTimeout = 60000;
server.headersTimeout = 10000;
server.on("close", api.close);
server.listen(port, address, () =>
  console.log("NOESIS is ready at http://127.0.0.1:" + port + "/"),
);
