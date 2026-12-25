import { crossrefRecord } from "../src/providers.ts";
import { writeFile, readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
const subjects = process.argv.slice(2);
if (!subjects.length)
  throw Error("Supply search topics as individual arguments.");
const target = new URL("../data/catalog.json", import.meta.url);
const records = new Map(
  JSON.parse(
    await readFile(target, "utf8").catch((e) => {
      if (e.code === "ENOENT") return "[]";
      throw e;
    }),
  ).map((v) => [v.entry.DOI.toLowerCase(), v]),
);
for (const subject of subjects) {
  const params = new URLSearchParams({
    "query.bibliographic": subject,
    rows: String(Number(process.env.NOESIS_ROWS || 300)),
    select:
      "DOI,title,author,editor,published,container-title,type,volume,issue,page,update-to",
    filter: "type:journal-article,has-abstract:true",
  });
  try {
    const response = await fetch("https://api.crossref.org/works?" + params, {
      signal: AbortSignal.timeout(50000),
    });
    if (!response.ok) {
      process.exitCode = 1;
      console.error(subject, response.status);
      if (response.status === 429) break;
      continue;
    }
    const fetched = new Date().toISOString();
    const { message } = await response.json();
    let n = 0;
    for (const row of message.items) {
      try {
        const info = crossrefRecord(row, fetched);
        if (
          !info.entry.issued ||
          !info.entry.title ||
          info.notice ||
          !info.entry.author?.length ||
          info.entry.author.length > 24
        )
          continue;
        records.set(info.entry.DOI.toLowerCase(), { ...info, subject });
        n++;
      } catch (e) {
        if (e.name !== "ZodError") throw e;
      }
    }
    console.log(subject, n, records.size);
    if (n)
      await writeFile(target, JSON.stringify([...records.values()]) + "\n");
  } catch (e) {
    process.exitCode = 1;
    console.error(subject, e.message);
  }
  await delay(1200);
}
