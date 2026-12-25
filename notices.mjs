import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
const lock = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
const notices = [],
  inventory = [
    "Package | Version | Declared license | Scope",
    "--- | --- | --- | ---",
  ];
for (const [path, p] of Object.entries(lock)) {
  if (!path) continue;
  const name = path.split("node_modules/").at(-1);
  inventory.push(
    [
      name,
      p.version,
      p.license,
      p.dev ? "Development" : "Application or optional runtime",
    ].join(" | "),
  );
  if (p.dev || !existsSync(path)) continue;
  const base = name.startsWith("@napi-rs/canvas-")
    ? "node_modules/@napi-rs/canvas"
    : path;
  const license = readdirSync(base).find((n) => /^license/i.test(n));
  if (
    !license &&
    ["@tesseract.js-data/eng", "tr46"].includes(name) &&
    p.license === "MIT"
  ) {
    const { author } = JSON.parse(readFileSync(path + "/package.json", "utf8"));
    notices.push(
      name +
        " " +
        p.version +
        "\nAuthor: " +
        author +
        "\n" +
        readFileSync("docs/shadcn-license.txt", "utf8").replace(
          /Copyright \(c\) 2023 shadcn/,
          "Copyright (c) " + author,
        ),
    );
    continue;
  }
  if (!license && name === "idb-keyval" && p.license === "Apache-2.0") {
    notices.push(
      name +
        " " +
        p.version +
        " · Jake Archibald\n" +
        readFileSync("node_modules/tesseract.js-core/LICENSE", "utf8"),
    );
    continue;
  }
  if (!license) throw Error("No notice found for " + name);
  notices.push(
    name + " " + p.version + "\n" + readFileSync(base + "/" + license, "utf8"),
  );
}
writeFileSync(
  "docs/dependencies.md",
  "# Locked packages including optional platforms\n\n" +
    inventory.join("\n") +
    "\n",
);
notices.push(
  "shadcn/ui · adapted Button and Alert components\n" +
    readFileSync("docs/shadcn-license.txt", "utf8"),
);
notices.push(
  "English OCR trained data · Tesseract contributors · Apache 2.0\nhttps://github.com/tesseract-ocr/tessdata_fast\n" +
    readFileSync("node_modules/tesseract.js-core/LICENSE", "utf8"),
);
writeFileSync(
  "THIRD-PARTY-NOTICES.txt",
  notices
    .join("\n\n")
    .replace(/[ \t]+$/gm, "")
    .trimEnd() + "\n",
);
