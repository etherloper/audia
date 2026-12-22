/**
 * Deciding whether an online result is really the book being looked up. Search
 * services pad their results with loosely related books, so nothing is offered
 * (or filled in automatically) without checking its title and author.
 */

/** Take out what file names and shops add to a title: "(Unabridged)", "[64k]", "01 - ". */
export function cleanTitle(title: string): string {
  const clean = title
    .replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}/g, " ")
    .replace(/\b(un)?abridged\b/gi, " ")
    .replace(/^\s*\d{1,3}\s*[-–.]\s+/, "")
    .replace(/[,:–-]?\s*\b(book|volume|vol\.?)\s+\d+(\.\d+)?\s*$/i, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s,:–-]+$/, "")
    .trim();
  return clean || title.trim();
}

function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !["the", "a", "an"].includes(w));
}

/** 0–1: how much two word lists have in common. */
function overlap(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const rest = [...b];
  let shared = 0;
  for (const w of a) {
    const i = rest.indexOf(w);
    if (i >= 0) {
      rest.splice(i, 1);
      shared++;
    }
  }
  return (2 * shared) / (a.length + b.length);
}

const segments = (title: string) => title.split(/:\s+|\s+[-–—]\s+/).filter((s) => words(s).length > 0);

/** The title without its subtitle, or null if it has none. Subtitles often differ between editions. */
export function mainTitle(title: string): string | null {
  const parts = segments(cleanTitle(title));
  return parts.length > 1 ? parts[0].trim() : null;
}

/**
 * Are two subtitles rewordings of each other, as between a book's UK and US
 * editions? Strict, since books in a series share a main title too: most of the
 * telling words must agree, and every number.
 */
function sameSubtitle(a: string[], b: string[]): boolean {
  const telling = (parts: string[]) => words(parts.join(" ")).filter((w) => !["of", "and", "for", "to", "in", "on", "with"].includes(w));
  const [x, y] = [telling(a), telling(b)];
  const numbers = (list: string[]) => list.filter((w) => /\d/.test(w)).sort().join(" ");
  const shared = (overlap(x, y) * (x.length + y.length)) / 2;
  return numbers(x) === numbers(y) && shared >= 3 && overlap(x, y) >= 0.6;
}

/** 0–1: how alike two titles are. A subtitle or series name on just one of them doesn't count against it. */
export function titleScore(a: string, b: string): number {
  const [x, y] = [cleanTitle(a), cleanTitle(b)];
  const whole = overlap(words(x), words(y));
  const [xs, ys] = [segments(x), segments(y)];
  const same = (one: string, many: string[]) => many.some((s) => overlap(words(one), words(s)) === 1);
  if (xs.length === 1 && ys.length > 1 && same(x, ys)) return Math.max(whole, 0.95);
  if (ys.length === 1 && xs.length > 1 && same(y, xs)) return Math.max(whole, 0.95);
  if (xs.length > 1 && ys.length > 1 && same(xs[0], ys.slice(0, 1)) && sameSubtitle(xs.slice(1), ys.slice(1))) return Math.max(whole, 0.95);
  return whole;
}

/** 0–1: how much of the wanted author's name appears in the result's. Order and extra people don't matter. */
export function authorScore(wanted: string, found: string): number {
  const want = words(wanted).filter((w) => w.length > 1);
  const have = new Set(words(found));
  return want.length === 0 ? 0 : want.filter((w) => have.has(w)).length / want.length;
}

/**
 * The narrator, when a description says so ("Narrated by Ray Porter"). Neither
 * service lists narrators separately, so this is the only place to find one.
 */
export function narratorFromText(text: string | null | undefined): string | null {
  const name = "(?:\\p{Lu}\\.|\\p{Lu}[\\p{L}'’-]+)";
  const match = new RegExp(`\\b(?:[Nn]arrated|[Rr]ead|[Pp]erformed) by (${name}(?: ${name}){1,3})`, "u").exec(text ?? "");
  return match?.[1] ?? null;
}

export interface Match {
  score: number;
  /** Close enough to offer in a list */
  plausible: boolean;
  /** Close enough to fill in without asking */
  certain: boolean;
}

export function matchBook(wanted: { title: string; author?: string }, found: { title: string; author: string }): Match {
  const title = titleScore(wanted.title, found.title);
  const known = !!wanted.author?.trim() && wanted.author.trim().toLowerCase() !== "unknown";
  const author = known ? authorScore(wanted.author!, found.author) : 0;
  return {
    score: title * 2 + author,
    plausible: title >= 0.6 && (!known || author >= 0.5 || title >= 0.95),
    certain: title >= 0.95 && known && author >= 0.5,
  };
}
