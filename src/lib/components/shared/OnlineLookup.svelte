<script lang="ts" module>
  /** Details taken from an online result; only the ones the user ticked. */
  export interface PickedDetails {
    cover?: string;
    title?: string;
    author?: string;
    narrator?: string;
    genre?: string;
    description?: string;
  }
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { LOOKUP_SOURCES, loadDescription, searchBooks, type OnlineBook } from "../../utils/bookLookup";
  import { narratorFromText } from "../../utils/bookMatch";
  import { descriptionState } from "../../utils/description";
  import CoverImage from "./CoverImage.svelte";

  /** Search online for a book, compare what's found, and choose which details to use. */
  let {
    current,
    onuse,
    onback,
  }: {
    current: { title: string; author: string; narrator: string; description: string; genres: string[] };
    onuse: (picked: PickedDetails) => void;
    onback: () => void;
  } = $props();

  // The search starts from the book's details but can be changed without affecting them
  // svelte-ignore state_referenced_locally
  let title = $state(current.title);
  // svelte-ignore state_referenced_locally
  let author = $state(current.author === "Unknown" ? "" : current.author);
  let books = $state<OnlineBook[]>([]);
  let searching = $state(false);
  let message = $state("");
  let selected = $state<OnlineBook | null>(null);
  let description = $state<string | null>(null);
  let loadingDescription = $state(false);
  let brokenCovers = $state(new Set<string>());
  let ticked = $state<Record<Field, boolean>>({ cover: false, title: false, author: false, narrator: false, genre: false, description: false });

  type Field = "cover" | "title" | "author" | "narrator" | "genre" | "description";

  // Only what the result has and the book doesn't already say
  let offers = $derived.by((): { field: Field; label: string; value: string }[] => {
    if (!selected) return [];
    const rows: { field: Field; label: string; value: string | null; now: string }[] = [
      { field: "title", label: "Title", value: selected.title, now: current.title },
      { field: "author", label: "Author", value: selected.author, now: current.author },
      { field: "narrator", label: "Narrator", value: narratorFromText(description), now: current.narrator },
      { field: "genre", label: "Genre", value: selected.genre, now: current.genres.find((g) => g.toLowerCase() === selected?.genre?.toLowerCase()) ? selected.genre! : "" },
      { field: "description", label: "Description", value: description, now: current.description.trim() },
    ];
    return rows.filter((r): r is typeof r & { value: string } => !!r.value && r.value !== r.now);
  });
  let hasCover = $derived(!!selected?.cover && !brokenCovers.has(selected.id));
  let anyTicked = $derived((hasCover && ticked.cover) || offers.some((o) => ticked[o.field]));

  async function search() {
    if (!title.trim() || searching) return;
    searching = true;
    message = "";
    books = [];
    selected = null;
    const result = await searchBooks(title, author);
    searching = false;
    books = result.books;
    if (!result.reachable) message = `Couldn't reach ${LOOKUP_SOURCES}. Check your connection and try again.`;
    else if (books.length === 0) message = "Nothing found. Try a shorter title, or leave out the author.";
    else select(books[0]);
  }

  async function select(book: OnlineBook) {
    selected = book;
    description = book.description;
    // Ticked to begin with: the cover, and whatever the book is missing
    ticked = {
      cover: true,
      title: !current.title.trim(),
      author: !current.author.trim() || current.author === "Unknown",
      narrator: !current.narrator.trim(),
      genre: current.genres.length === 0,
      description: ["missing", "placeholder"].includes(descriptionState(current.description)),
    };
    if (description !== null) return;
    loadingDescription = true;
    const loaded = await loadDescription(book);
    if (selected?.id !== book.id) return; // another result was chosen meanwhile
    description = loaded;
    loadingDescription = false;
  }

  function use() {
    if (!selected) return;
    const picked: PickedDetails = {};
    if (hasCover && ticked.cover) picked.cover = selected.cover!;
    for (const { field, value } of offers) if (ticked[field]) picked[field] = value;
    onuse(picked);
  }

  onMount(search);

  const fieldClass =
    "h-9 min-w-0 flex-1 rounded-lg border border-warm-200 bg-white px-3 text-[13px] text-warm-900 outline-none transition-colors placeholder:text-warm-500 hover:border-warm-300 focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100 dark:placeholder:text-neutral-400 dark:hover:border-neutral-600";
  const checkClass = "mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-accent-500)]";
</script>

<form
  class="flex gap-2 border-b border-warm-200 px-6 py-3 dark:border-neutral-800"
  onsubmit={(e) => {
    e.preventDefault();
    search();
  }}
>
  <input bind:value={title} type="text" placeholder="Title" aria-label="Title to search for" class={fieldClass} />
  <input bind:value={author} type="text" placeholder="Author (optional)" aria-label="Author to search for" class={fieldClass} />
  <button type="submit" disabled={searching || !title.trim()} class="btn-secondary h-9 w-24 shrink-0 rounded-lg border text-[13px] font-medium text-warm-700 disabled:opacity-50 dark:text-neutral-200">
    {searching ? "Searching…" : "Search"}
  </button>
</form>

<div class="flex h-[440px] min-h-0 shrink">
  {#if !selected}
    <p class="m-auto px-6 text-center text-[13px] text-warm-600 dark:text-neutral-400" role="status">
      {searching ? `Searching ${LOOKUP_SOURCES}…` : message}
    </p>
  {:else}
    <ul class="w-[46%] shrink-0 overflow-y-auto border-r border-warm-200 p-2 dark:border-neutral-800" aria-label="Results">
      {#each books as book (book.id)}
        <li>
          <button
            onclick={() => select(book)}
            aria-pressed={selected.id === book.id}
            class="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors {selected.id === book.id ? 'bg-warm-800/[0.08] dark:bg-white/[0.09]' : 'hover:bg-warm-800/[0.04] dark:hover:bg-white/[0.05]'}"
          >
            <span class="h-14 w-14 shrink-0 overflow-hidden rounded-md bg-warm-200 dark:bg-neutral-800">
              {#if book.thumb && !brokenCovers.has(book.id)}
                <CoverImage cover={book.thumb} loading="lazy" onerror={() => (brokenCovers = new Set(brokenCovers).add(book.id))} />
              {/if}
            </span>
            <span class="min-w-0 flex-1">
              <span class="line-clamp-2 text-[13px] font-medium leading-snug text-warm-900 dark:text-white">{book.title}</span>
              <span class="mt-0.5 block truncate text-[12px] text-warm-600 dark:text-neutral-400">{book.author}</span>
              <span class="block truncate text-[12px] text-warm-600 dark:text-neutral-400">{[book.year, book.source].filter(Boolean).join(" · ")}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>

    <div class="min-w-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4 text-[13px]">
      <p class="text-[12px] text-warm-600 dark:text-neutral-400">Tick what to use. You can still change it before saving.</p>
      {#if hasCover}
        <label class="flex cursor-pointer gap-3">
          <input type="checkbox" bind:checked={ticked.cover} class={checkClass} />
          <span>
            <span class="font-medium text-warm-900 dark:text-white">Cover</span>
            <span class="mt-1.5 block h-36 w-36 overflow-hidden rounded-lg bg-warm-200 ring-1 ring-black/5 dark:bg-neutral-800 dark:ring-white/10">
              <CoverImage cover={selected.cover!} alt="Cover of {selected.title}" onerror={() => selected && (brokenCovers = new Set(brokenCovers).add(selected.id))} />
            </span>
          </span>
        </label>
      {/if}
      {#each offers as offer (offer.field)}
        <label class="flex cursor-pointer gap-3">
          <input type="checkbox" bind:checked={ticked[offer.field]} class={checkClass} />
          <span class="min-w-0">
            <span class="font-medium text-warm-900 dark:text-white">{offer.label}</span>
            <span class="mt-0.5 block whitespace-pre-line leading-relaxed text-warm-700 dark:text-neutral-300">{offer.value}</span>
          </span>
        </label>
      {/each}
      {#if loadingDescription}
        <p class="text-warm-600 dark:text-neutral-400">Loading description…</p>
      {:else if !hasCover && offers.length === 0}
        <p class="text-warm-600 dark:text-neutral-400">This result has nothing to add.</p>
      {/if}
    </div>
  {/if}
</div>

<div class="flex items-center justify-end gap-2 border-t border-warm-200 bg-warm-100 px-6 py-3.5 dark:border-neutral-800 dark:bg-neutral-950">
  <button onclick={onback} class="btn-secondary h-9 rounded-lg border px-4 text-[13px] font-medium text-warm-700 dark:text-neutral-200">Back</button>
  <button onclick={use} disabled={!anyTicked} class="btn-primary h-9 rounded-lg px-5 text-[13px] font-semibold disabled:opacity-50">Use ticked details</button>
</div>
