import { cleanTitle, mainTitle, matchBook } from "./bookMatch";
import { descriptionState, htmlToPlainText } from "./description";
import { mainAuthor } from "./people";

/**
 * Looks books up online by title and author. Apple Books comes first: it lists
 * audiobooks, with square covers and descriptions. Open Library covers what Apple
 * doesn't sell; its covers are of printed books, so they're portrait.
 */

export interface OnlineBook {
  id: string;
  source: "Apple Books" | "Open Library";
  title: string;
  author: string;
  year: string | null;
  genre: string | null;
  cover: string | null;
  /** Smaller cover for lists */
  thumb: string | null;
  /** Null when it has to be fetched separately (see loadDescription) */
  description: string | null;
}

export interface LookupResult {
  /** Best match first */
  books: OnlineBook[];
  /** False when neither service could be reached (e.g. offline) */
  reachable: boolean;
}

interface Query {
  title: string;
  author?: string;
}

export const LOOKUP_SOURCES = "Apple Books and Open Library";
// Popular classics have dozens of recordings; keep room for both services
const MAX_APPLE = 14;
const MAX_OPEN_LIBRARY = 6;

const knownAuthor = (author?: string) => (author && author.trim().toLowerCase() !== "unknown" ? mainAuthor(author) : "");

/** Fewer results than this and the search is repeated without the subtitle. */
const ENOUGH_RESULTS = 5;

// Apple allows about 20 searches a minute; past that it refuses for a while
const APPLE_PER_MINUTE = 18;
let appleCalls: number[] = [];

async function appleTurn(): Promise<void> {
  for (;;) {
    const now = Date.now();
    appleCalls = appleCalls.filter((t) => now - t < 60_000);
    if (appleCalls.length < APPLE_PER_MINUTE) {
      appleCalls.push(now);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 60_000 - (now - appleCalls[0]) + 50));
  }
}

/** The user's store, e.g. "GB": editions and covers differ between countries. */
function storeCountry(): string {
  const region = /-([A-Za-z]{2})\b/.exec(navigator.language)?.[1];
  return region?.toUpperCase() ?? "US";
}

interface AppleBook {
  collectionId: number;
  collectionName?: string;
  artistName?: string;
  releaseDate?: string;
  primaryGenreName?: string;
  artworkUrl100?: string;
  description?: string;
}

/** Null when Apple couldn't be reached. */
async function searchApple(term: string, country: string): Promise<OnlineBook[] | null> {
  try {
    await appleTurn();
    const params = new URLSearchParams({ media: "audiobook", entity: "audiobook", limit: "25", country, term });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) return null;
    const { results = [] }: { results?: AppleBook[] } = await res.json();
    return results
      .filter((r) => r.collectionName)
      .map((r) => {
        // The size is part of the address; the server scales to whatever is asked for
        const sized = (px: number) => r.artworkUrl100?.replace(/\/\d+x\d+bb\./, `/${px}x${px}bb.`) ?? null;
        return {
          id: `apple-${r.collectionId}`,
          source: "Apple Books",
          title: r.collectionName!.replace(/\s*\((un)?abridged\)/gi, "").trim(),
          author: r.artistName ?? "",
          year: r.releaseDate?.slice(0, 4) ?? null,
          genre: r.primaryGenreName && !/^audiobooks?$/i.test(r.primaryGenreName) ? r.primaryGenreName : null,
          cover: sized(1000),
          thumb: sized(200),
          description: r.description ? htmlToPlainText(r.description) : null,
        };
      });
  } catch {
    return null;
  }
}

interface OpenLibraryDoc {
  key: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
}

/** Null when Open Library couldn't be reached. */
async function searchOpenLibrary({ title, author }: Query): Promise<OnlineBook[] | null> {
  try {
    const params = new URLSearchParams({ title, limit: "12", fields: "key,title,author_name,cover_i,first_publish_year" });
    if (author) params.set("author", author);
    const res = await fetch(`https://openlibrary.org/search.json?${params}`);
    if (!res.ok) return null;
    const { docs = [] }: { docs?: OpenLibraryDoc[] } = await res.json();
    return docs
      .filter((d) => d.title)
      .map((d) => {
        const cover = (size: "M" | "L") => (d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-${size}.jpg` : null);
        return {
          id: d.key,
          source: "Open Library",
          title: d.title!,
          author: d.author_name?.slice(0, 3).join(", ") ?? "",
          year: d.first_publish_year ? String(d.first_publish_year) : null,
          genre: null,
          cover: cover("L"),
          thumb: cover("M"),
          description: null,
        };
      });
  } catch {
    return null;
  }
}

/** Open Library keeps descriptions apart from its search results. */
export async function loadDescription(book: OnlineBook): Promise<string | null> {
  if (book.description !== null || book.source !== "Open Library") return book.description;
  try {
    const res = await fetch(`https://openlibrary.org${book.id}.json`);
    if (!res.ok) return null;
    const { description } = await res.json();
    const text: unknown = typeof description === "string" ? description : description?.value;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  } catch {
    return null;
  }
}

function rank(query: Query, books: OnlineBook[]): OnlineBook[] {
  return books
    .map((book) => ({ book, match: matchBook(query, book) }))
    .filter((r) => r.match.plausible)
    .sort((a, b) => b.match.score - a.match.score)
    .map((r) => r.book);
}

/** Search for `query`, keeping results that match `wanted` (the same book, with its full title). */
async function findOnApple(query: Query, wanted: Query): Promise<LookupResult> {
  const term = [query.title, query.author].filter(Boolean).join(" ");
  const country = storeCountry();
  const local = await searchApple(term, country);
  const books = rank(wanted, local ?? []);
  if (books.length > 0 || country === "US") return { books, reachable: local !== null };
  // Not sold there (or no such store): the US one has the most
  const us = await searchApple(term, "US");
  return { books: rank(wanted, us ?? []), reachable: local !== null || us !== null };
}

/** The searches to try for a book: its full title, then without the subtitle. */
function searches(title: string, author?: string): Query[] {
  const known = knownAuthor(author);
  const short = mainTitle(title);
  return [cleanTitle(title), ...(short ? [short] : [])].map((t) => ({ title: t, author: known }));
}

/** Everything that plausibly is this book, for the user to choose from. */
export async function searchBooks(title: string, author?: string): Promise<LookupResult> {
  const queries = searches(title, author);
  const wanted = queries[0];
  const found = new Map<string, OnlineBook>();
  let reachable = false;
  for (const query of queries) {
    const [apple, openLibrary] = await Promise.all([findOnApple(query, wanted), searchOpenLibrary(query)]);
    reachable ||= apple.reachable || openLibrary !== null;
    for (const book of [...apple.books.slice(0, MAX_APPLE), ...rank(wanted, openLibrary ?? []).slice(0, MAX_OPEN_LIBRARY)]) {
      if (!found.has(book.id)) found.set(book.id, book);
    }
    if (found.size >= ENOUGH_RESULTS) break;
  }
  // The sort is stable, so equally good matches keep Apple's square covers first
  return { books: rank(wanted, [...found.values()]), reachable };
}

/**
 * A cover and description to fill in without asking. Only from results whose
 * title and author both match, since nobody checks these.
 */
export async function findDetails(
  title: string,
  author: string,
  needs: { cover: boolean; description: boolean },
): Promise<{ cover: string | null; description: string | null; reachable: boolean }> {
  const queries = searches(title, author);
  const wanted = queries[0];
  const certain = (books: OnlineBook[]) => books.filter((b) => matchBook(wanted, b).certain);
  let cover: string | null = null;
  let description: string | null = null;
  let reachable = false;
  const done = () => (!needs.cover || cover !== null) && (!needs.description || description !== null);
  const take = (book: OnlineBook, text: string | null) => {
    cover ??= book.cover;
    if (description === null && descriptionState(text) === "ok") description = text;
  };

  for (const query of queries) {
    const apple = await findOnApple(query, wanted);
    reachable ||= apple.reachable;
    for (const book of certain(apple.books)) take(book, book.description);
    if (done()) break;

    const docs = await searchOpenLibrary(query);
    reachable ||= docs !== null;
    const matches = certain(rank(wanted, docs ?? []));
    for (const book of matches) take(book, null);
    if (needs.description && description === null && matches[0]) take(matches[0], await loadDescription(matches[0]));
    if (done()) break;
  }
  return { cover, description, reachable };
}
