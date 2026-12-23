import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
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
const port = 5183;
const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const asset = path === "/" ? "/index.html" : path;
  const type = mime[extname(asset)];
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
      "cache-control": "no-cache",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "x-robots-tag": "noindex, nofollow",
    });
    res.end(req.method === "GET" ? body : undefined);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
server.listen(port, address, () =>
  console.log("NOESIS is ready at http://127.0.0.1:5183/"),
);
