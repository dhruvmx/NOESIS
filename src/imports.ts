import { item, web, type Item } from "./domain.ts";
export function doiValue(value: string) {
  const doi = value
    .trim()
    .replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, "");
  return /^10\.\d{4,9}\/\S+$/i.test(doi) && doi.length <= 300 ? doi : "";
}
export async function crossref(doi: string, signal: AbortSignal) {
  const result = await fetch(
    "https://api.crossref.org/works/" + encodeURIComponent(doi),
    {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      credentials: "omit",
      redirect: "error",
    },
  );
  if (!result.ok)
    throw new Error(
      result.status === 429
        ? "Crossref is busy. Try again later or enter the title."
        : "No match at Crossref. Check the DOI or enter the title.",
    );
  const m = (await result.json()).message;
  if (!m?.title?.[0] || m.DOI.toLowerCase() !== doi.toLowerCase())
    throw Error("Check the DOI and enter the title manually.");
  return {
    title: String(m.title[0]).slice(0, 400),
    author: (m.author || [])
      .map(
        (a: { family: string; given: string; name: string }) =>
          a.name || [a.given, a.family].filter(Boolean).join(" "),
      )
      .join(", ")
      .slice(0, 800),
    year: String(m.published?.["date-parts"]?.[0]?.[0] || "").slice(0, 30),
  };
}
export function reference(
  input: string,
  title: string,
  body: string,
  author: string,
  year: string,
) {
  const doi = doiValue(input),
    url = doi ? "https://doi.org/" + doi : input.trim();
  if (!web(url) || url.length > 2048)
    throw Error(
      "Enter an http or https URL, or a DOI such as 10.1073/pnas.1817561116.",
    );
  return item("reference", title.trim() || new URL(url).hostname, body, {
    url,
    author,
    year,
    doi,
    rights:
      "Reference only. Check the publisher’s terms before sharing excerpts.",
  });
}
export async function parseFile(
  file: File,
  signal: AbortSignal,
  progress: (s: string) => void,
): Promise<Item> {
  const pdf = /\.pdf$/i.test(file.name);
  if (file.size > (pdf ? 25 : 5) * 1024 * 1024 || !file.size)
    throw Error(
      "Choose a nonempty PDF up to 25 MB or a text file or image up to 5 MB.",
    );
  const title = file.name.replace(/\.[^.]+$/, "").trim() || file.name;
  const bytes = await file.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const digest = Array.from(new Uint8Array(hash))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
  const extra = {
    digest,
    file: file.name,
    rights: "Local import. Check rights before sharing.",
  };
  signal.throwIfAborted();
  if (pdf) {
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-")
      throw Error("Invalid PDF header. Choose a valid PDF file.");
    const { extract } = await import("./pdf");
    const pages = await extract(bytes, signal, progress);
    return item("reference", title, "", {
      ...extra,
      pages,
      pdf: file.slice(0, file.size, "application/pdf"),
      edition: 1,
    });
  }
  if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      throw Error("Choose a valid PNG, JPEG or WebP file.");
    const bitmap = await createImageBitmap(file);
    bitmap.close();
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    return item("image", title, "", { ...extra, image });
  }
  if (!/\.(md|txt|markdown)$/i.test(file.name))
    throw Error("Choose PDF, Markdown, TXT, PNG, JPEG or WebP.");
  const body = new TextDecoder("utf-8", { fatal: true })
    .decode(bytes)
    .replace(/\r\n?/g, "\n");
  if (!body.trim() || body.includes("\0") || body.length > 2_500_000)
    throw Error("Use plain UTF-8 text up to 2.5 million characters.");
  return item("reference", title, "", { ...extra, pages: [body] });
}
export function duplicate(i: Item, pool: Item[]) {
  return pool.find(
    (s) =>
      (i.digest && i.digest === s.digest) ||
      (i.doi && i.doi.toLowerCase() === s.doi?.toLowerCase()) ||
      (i.url && s.url && new URL(i.url).href === new URL(s.url).href),
  );
}
