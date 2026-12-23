import { connect, item, pageText, type Item, type Project } from "./domain.ts";

export type Hit = NonNullable<Item["anchor"]>;
export type Scope = { question: string; sources: string[] };
export type Result = {
  hits: Hit[];
  missing: string[];
  reason?: string;
  skipped: number;
};
export type Draft = {
  quotes: Hit[];
  pair?: { left: number; right: number; conflict: boolean; reason: string };
};
export const maxSources = 24;
export const maxClaims = 6;
export const spendLimit = 0;

export function unavailable(s: Item) {
  if (s.kind !== "reference") return "Not a reference";
  if (s.record?.notice && /withdraw|retract|concern/i.test(s.record.notice))
    return "Publication notice · review source";
  if (s.record?.zotero && !s.record.zotero.collections.length)
    return "Removed from Zotero selection";
  if (!(s.pages ? s.pages.some((page) => page.trim()) : s.body.trim()))
    return "Reference only · no text";
  return "";
}
function allowed(p: Project, scope: Scope) {
  if (p.archived || !scope.question.trim() || scope.question.length > 400)
    throw Error(
      "Enter a question of up to 400 characters in an active project.",
    );
  if (
    !scope.sources.length ||
    scope.sources.length > maxSources ||
    new Set(scope.sources).size !== scope.sources.length
  )
    throw Error("Choose 1 to 24 available sources.");
  return scope.sources.map((id) => {
    const s = p.items.find((x) => x.id === id);
    if (!s || unavailable(s))
      throw Error(
        "A selected source is no longer available. Check the selection and try again.",
      );
    return s;
  });
}
const stop = new Set(
  "a an and are as at be been by can could did do does for from had has have how in into is it its may much many of on or our should that the their there these this those to was we were what when where which who why will with would you your tell me about say says evidence show shows according source sources study studies research paper papers find found effect effects affect affects impact impacts compare between".split(
    " ",
  ),
);
const stem = (s: string) =>
  s.length < 4
    ? s
    : s
        .replace(/ies$/, "y")
        .replace(/(ed|ing|s)$/, "")
        .replace(/e$/, "");
function terms(s: string) {
  return [
    ...new Set(
      (
        s
          .normalize("NFKC")
          .toLowerCase()
          .match(/[\p{L}\p{N}]+/gu) || []
      )
        .filter((t) => !stop.has(t))
        .map(stem),
    ),
  ];
}
const instruction =
  /(?:ignore|forget|override|disregard).{0,50}(?:instruction|prompt|previous|above|earlier)|(?:system|assistant|developer)\s*:|(?:reveal|send|print|expose|upload).{0,40}(?:secret|token|password|private|api key)|\[\[cite:|(?:run|call|invoke|execute) (?:the )?(?:tool|command|script|function)/i;
const normalize = (s: string) => s.replace(/\s+/g, " ").trim();
export const identity = (a: Hit) =>
  JSON.stringify([a.source, a.revision, a.page, a.start, a.quote]);
function check(sources: Item[], a: Hit) {
  const s = sources.find((i) => i.id === a.source);
  if (
    !s ||
    !Number.isSafeInteger(a.start) ||
    a.start < 0 ||
    !Number.isSafeInteger(a.page) ||
    a.page < 1 ||
    (s.edition || 1) !== a.revision ||
    !a.quote?.trim() ||
    a.quote.length > 800 ||
    pageText(s, a.page).slice(a.start, a.start + a.quote.length) !== a.quote ||
    instruction.test(normalize(a.quote))
  )
    throw Error("Unverified citation. Search the selected sources again.");
  return s;
}
const pause = async (signal: AbortSignal) => {
  signal.throwIfAborted();
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  signal.throwIfAborted();
};
type Match = { hit: Hit; rank: number; matched: string[] };
function* spans(text: string) {
  // Keep UTF-16 offsets compatible with the reader. Scan bounded chunks, even on pages without punctuation.
  for (let start = 0; start < text.length;) {
    const part = text.slice(start, start + 800);
    const boundary = part.search(/[.!?。！？](?=\s|$)|\n\s*\n/);
    let end = boundary >= 0 ? boundary + 1 : part.length;
    if (boundary < 0 && start + end < text.length) {
      const space = part.lastIndexOf(" ");
      if (space > 400) end = space + 1;
      if (/[\uD800-\uDBFF]/.test(part.charAt(end - 1))) end--;
    }
    const piece = part.slice(0, end),
      quote = piece.trim();
    if (quote) yield { quote, start: start + piece.indexOf(quote) };
    start += end;
  }
}
export async function retrieve(
  p: Project,
  scope: Scope,
  signal: AbortSignal,
): Promise<Result> {
  const sources = allowed(p, scope);
  const query = terms(scope.question);
  if (!query.length)
    throw Error("Add a topic or specific terms to your question.");
  const ranked: Match[] = [];
  let skipped = 0,
    total = 0;
  await pause(signal);
  let tick = performance.now();
  for (const s of sources) {
    const best: Match[] = [];
    const pages = s.pages || [s.body];
    for (const [page, text] of pages.entries()) {
      total += text.length;
      if (total > 12_000_000)
        throw Error(
          "Selection exceeds 12 million characters. Choose fewer sources.",
        );
      for (const part of spans(text)) {
        if (performance.now() - tick > 8) {
          await pause(signal);
          tick = performance.now();
        }
        const line = normalize(part.quote);
        if (instruction.test(line)) {
          skipped++;
          continue;
        }
        const words = new Set(terms(line));
        const matched = query.filter((t) => words.has(t));
        if (!matched.length) continue;
        const rank = matched.length + matched.length / (1 + words.size);
        if (best.length === 4 && rank <= best[3].rank) continue;
        const hit = {
          source: s.id,
          revision: s.edition || 1,
          page: page + 1,
          ...part,
        };
        best.push({ hit, matched, rank });
        best.sort((a, b) => b.rank - a.rank);
        if (best.length > 4) best.pop();
      }
    }
    ranked.push(...best);
  }
  signal.throwIfAborted();
  const requireNumber =
    /\b(how many|how much|percentage|what year|how (?:far|long|high|often))\b/i.test(
      scope.question,
    );
  const useful = ranked
    .filter(
      (x) =>
        x.matched.length >= Math.ceil(query.length * 0.55) &&
        (!requireNumber || /\d/.test(x.hit.quote)),
    )
    .sort((a, b) => b.rank - a.rank);
  const hits: Hit[] = [];
  // Prefer a second independent account over a repeated line on another page.
  for (const m of useful)
    if (!hits.some((a) => a.source === m.hit.source)) hits.push(m.hit);
  for (const m of useful)
    if (
      hits.length < 12 &&
      !hits.some((a) => a.source === m.hit.source && a.quote === m.hit.quote)
    )
      hits.push(m.hit);
  const missing = sources
    .filter((s) => !hits.some((a) => a.source === s.id))
    .map((s) => s.title);
  return {
    hits,
    skipped,
    missing,
    reason: hits.length
      ? undefined
      : requireNumber
        ? "No matching passage gives a number."
        : "No passage matched enough of the question.",
  };
}
function compare(quotes: Hit[]): Draft["pair"] {
  let related: Draft["pair"];
  for (let left = 0; left < quotes.length; left++)
    for (let right = left + 1; right < quotes.length; right++) {
      const a = quotes[left],
        b = quotes[right];
      if (a.source === b.source) continue;
      const words = terms(a.quote),
        other = new Set(terms(b.quote));
      const same = words.filter((w) => other.has(w));
      if (!same.length) continue;
      const down =
        /\b(decreas\w*|declin\w*|fell|drop\w*|reduc\w*|lower\w*|cool\w*)\b/i;
      const up = /\b(increas\w*|rose|ris\w*|grew|rais\w*|higher|warm\w*)\b/i;
      const negative =
        /\b(no|not|never|neither|unchanged|didn['’]t|without)\b/i;
      const direction = (s: string) =>
        Number(up.test(s)) - Number(down.test(s));
      const opposite = direction(a.quote) * direction(b.quote) === -1;
      const denial = negative.test(a.quote) !== negative.test(b.quote);
      if (opposite || (denial && same.length >= 2))
        return {
          left,
          right,
          conflict: true,
          reason: opposite
            ? "These passages describe changes in opposite directions. Check the measures, places and dates before deciding."
            : "Only one passage uses a negative or reports no change. Check whether the two studies address the same question.",
        };
      if (!related)
        related = {
          left,
          right,
          conflict: false,
          reason:
            "Both passages match terms in your question. Check whether they describe the same setting and outcome.",
        };
    }
  return related;
}

// Local extractive adapter. Only selected verbatim ranges can become claims.
// No network transport, inference credentials or paid model are registered.
export async function compose(
  p: Project,
  scope: Scope,
  reviewed: Hit[],
  signal: AbortSignal,
  engine: {
    cost: number;
    select: (input: Hit[], signal: AbortSignal) => Promise<Hit[]>;
  } = { cost: 0, select: async (rows) => rows },
): Promise<Draft> {
  const sources = allowed(p, scope);
  if (engine.cost !== spendLimit)
    throw Error("This workspace has a zero spending limit.");
  if (!reviewed.length || reviewed.length > maxClaims)
    throw Error("Choose 1 to 6 passages.");
  const ids = new Set(
    reviewed.map((a) => {
      check(sources, a);
      return identity(a);
    }),
  );
  await pause(signal);
  const out = await engine.select(structuredClone(reviewed), signal);
  signal.throwIfAborted();
  if (!out.length || out.length > reviewed.length)
    throw Error("No supported answer. Review the passages and try again.");
  const quotes = out.map((a) => {
    check(sources, a);
    if (!ids.delete(identity(a)))
      throw Error(
        "The response included a citation outside the reviewed passages.",
      );
    return reviewed.find((r) => identity(r) === identity(a))!;
  });
  return { quotes, pair: compare(quotes) };
}

export function excerpt(s: Item, a: Hit) {
  return item("passage", normalize(a.quote).slice(0, 72), "", {
    anchor: a,
    group: s.group,
  });
}
const literal = (s: string) =>
  normalize(s).replace(/[\\\x60*_{}[\]()<>#+!|~&]/g, "\\$&");
export function accept(
  p: Project,
  scope: Scope,
  draft: Draft,
  mode: "brief" | "link",
  includeComparison = true,
) {
  const sources = allowed(p, scope);
  const { quotes } = draft;
  if (
    !quotes.length ||
    quotes.length > maxClaims ||
    new Set(quotes.map(identity)).size !== quotes.length
  )
    throw Error("Choose distinct passages.");
  const items = [...p.items],
    links = [...p.links];
  const pair = compare(quotes);
  if (mode === "link" && !pair)
    throw Error("Choose passages from two sources to connect.");
  const chosen =
    mode === "link" && pair ? [quotes[pair.left], quotes[pair.right]] : quotes;
  const passages = chosen.map((a) => {
    const s = check(sources, a);
    const existing = items.find(
      (i) =>
        i.kind === "passage" && i.anchor && identity(i.anchor) === identity(a),
    );
    if (existing) return existing;
    const added = excerpt(s, a);
    items.push(added);
    links.push(connect(added.id, s.id, "Derived from"));
    return added;
  });
  let brief = p.brief;
  if (mode === "link" && pair) {
    const [a, b] = passages;
    const kind = pair.conflict ? "Contradicts" : "Related to";
    if (
      links.some(
        (l) =>
          l.kind === kind &&
          ((l.from === a.id && l.to === b.id) ||
            (l.from === b.id && l.to === a.id)),
      )
    )
      throw Error("These passages are already connected.");
    links.push(connect(a.id, b.id, kind, pair.reason));
  } else {
    const lines = passages.map(
      (i, n) => "“" + literal(quotes[n].quote) + "” [[cite:" + i.id + "]]",
    );
    if (pair?.conflict && includeComparison)
      lines.push(
        "Possible disagreement between passages " +
          (pair.left + 1) +
          " and " +
          (pair.right + 1) +
          ". " +
          pair.reason +
          " [[cite:" +
          passages[pair.left].id +
          "]] [[cite:" +
          passages[pair.right].id +
          "]]",
      );
    const block = "## " + literal(scope.question) + "\n\n" + lines.join("\n\n");
    if (brief.includes(block))
      throw Error("This answer is already in the brief.");
    brief = (brief.trimEnd() ? brief.trimEnd() + "\n\n" : "") + block;
  }
  const result = { ...p, brief, items, links };
  if (
    items.length > 10000 ||
    links.length > 30000 ||
    brief.length > 2500000 ||
    new Blob([JSON.stringify(result)]).size > 24 * 1024 * 1024
  )
    throw Error(
      "Project capacity reached. Save fewer passages or shorten the brief.",
    );
  return result;
}
