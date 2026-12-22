/**
 * Book descriptions are plain text. Each line break marks a new paragraph,
 * which is how they're typed in the metadata editor (pressing Enter).
 */
export function descriptionParagraphs(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t ]+/g, " ").trim())
    .filter((line) => line.length > 0);
}

/**
 * What a stored description is worth. Audio files often carry something else in
 * the tag it's read from: a chapter name, a publisher, a web address
 * ("placeholder"), or the start of the real text, as some tags only hold about
 * 255 characters ("cut-off").
 */
export function descriptionState(text: string | null | undefined): "missing" | "placeholder" | "cut-off" | "ok" {
  const clean = text?.trim() ?? "";
  if (!clean) return "missing";
  if (/^https?:\/\/\S+$/i.test(clean)) return "placeholder";
  if (clean.length < 60 && clean.split(/\s+/).length < 6) return "placeholder";
  if (clean.length >= 240 && clean.length <= 256 && !/[.!?…]["'”’)\]]*$/.test(clean)) return "cut-off";
  return "ok";
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
};

/**
 * Turn an HTML description (as Apple Books returns) into plain text, keeping
 * paragraph and line breaks as newlines.
 */
export function htmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
      if (code[0] === "#") {
        const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .replace(/\n{2,}/g, "\n")
    .trim();
}
