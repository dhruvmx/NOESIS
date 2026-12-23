// Keep original source slices so untouched Markdown never goes through a serializer.
export type BlockType =
  "Paragraph" | "Heading" | "Subheading" | "Quote" | "Bullets" | "Markdown";
export type Block = { kind: BlockType; body: string; separator: string };
export const markers: Record<BlockType, string> = {
  Paragraph: "",
  Heading: "## ",
  Subheading: "### ",
  Quote: "> ",
  Bullets: "- ",
  Markdown: "",
};
export function blocks(text: string): Block[] {
  const chunks = text.split(/(\r?\n(?:[ \t]*\r?\n)+)/);
  // Explicit raw mode protects constructs which may span paragraph boundaries.
  if (/^(?: {0,3}(?:```|~~~)| {4}|\t)/m.test(text) || chunks.length > 500)
    return [{ kind: "Markdown", body: text, separator: "" }];
  const out: Block[] = [];
  for (let n = 0; n < chunks.length; n += 2) {
    const raw = chunks[n];
    let kind: BlockType = "Paragraph";
    if (raw.startsWith("## ") && !raw.includes("\n")) kind = "Heading";
    else if (raw.startsWith("### ") && !raw.includes("\n")) kind = "Subheading";
    else if (raw.split("\n").every((s) => s.startsWith("> "))) kind = "Quote";
    else if (raw.split("\n").every((s) => s.startsWith("- "))) kind = "Bullets";
    else if (/^[#>*+\-|]|^\d+\. /m.test(raw)) kind = "Markdown";
    const body = raw
      .split("\n")
      .map((l) => l.slice(markers[kind].length))
      .join("\n");
    out.push({ kind, body, separator: chunks[n + 1] || "" });
  }
  return out;
}
export function joinBlocks(items: Block[]) {
  return items
    .map(
      (b) =>
        b.body
          .split("\n")
          .map((l) => markers[b.kind] + l)
          .join("\n") + b.separator,
    )
    .join("");
}
export function toDisplay(s: string, ids: string[]) {
  return s.replace(/\[\[cite:([\w-]+(?::[1-9]\d?)?)\]\]/g, (token, id) =>
    ids.includes(id) ? "[^" + (ids.indexOf(id) + 1) + "]" : token,
  );
}
export function fromDisplay(s: string, ids: string[]) {
  return s.replace(/\[\^([1-9]\d*)\]/g, (token, n) =>
    ids[+n - 1] ? "[[cite:" + ids[+n - 1] + "]]" : token,
  );
}
