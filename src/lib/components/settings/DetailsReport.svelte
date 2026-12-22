<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Book } from "../../types";
  import { detailsNeeded, libraryState, type DetailsResult } from "../../state/library.svelte";
  import { uiState } from "../../state/ui.svelte";
  import { descriptionState } from "../../utils/description";
  import CoverImage from "../shared/CoverImage.svelte";
  import EditMetadataModal from "../shared/EditMetadataModal.svelte";

  /** What the last "Find missing covers & descriptions" did, book by book. */

  let lookingUp = $state<Book | null>(null);
  let busy = $state(false);

  type Row = { result: DetailsResult; book: Book };

  // Read from the library as it is now, so books fixed or removed since drop out
  let rows = $derived(
    (libraryState.detailsReport ?? []).flatMap((result): Row[] => {
      const book = libraryState.getBook(result.bookId);
      return book ? [{ result, book }] : [];
    }),
  );
  let added = $derived(rows.filter((r) => r.result.added.length > 0));
  let suggested = $derived(rows.filter((r) => r.result.suggestion !== null));
  let notFound = $derived(
    rows.filter(({ result, book }) => {
      const needs = detailsNeeded(book);
      return result.suggestion === null && (needs.cover || needs.description || needs.fullerDescription);
    }),
  );

  function describeAdded({ added, previous }: DetailsResult): string {
    const what = added.map((a) => (a === "cover" ? "a cover" : "a description")).join(" and ");
    const old = added.includes("description") ? previous.description?.trim() : "";
    if (!old) return `Added ${what}`;
    return descriptionState(old) === "cut-off" ? "Replaced the cut-off description" : `Added ${what}, replacing “${old}”`;
  }

  function describeMissing(book: Book): string {
    const needs = detailsNeeded(book);
    const missing = [needs.cover ? "cover" : "", needs.description ? "description" : ""].filter(Boolean);
    return missing.length > 0 ? `No sure match for its ${missing.join(" or ")}` : "Description is cut off, and no fuller one was found";
  }

  async function run(action: () => Promise<void>) {
    busy = true;
    try {
      await action();
    } catch (e) {
      uiState.showToast("Couldn't save the change", { detail: e instanceof Error ? e.message : String(e), kind: "error" });
    } finally {
      busy = false;
    }
  }

  const button = "btn-secondary flex h-8 items-center whitespace-nowrap rounded-lg border px-3 text-[13px] font-medium disabled:opacity-50";
  const muted = "text-[13px] leading-snug text-warm-600 dark:text-neutral-400";
</script>

{#snippet row(book: Book, text: string, actions: Snippet, extra?: Snippet)}
  <li class="flex flex-wrap items-start gap-x-4 gap-y-2 py-2.5">
    <span class="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-warm-200 dark:bg-white/[0.08]">
      {#if book.cover_art}<CoverImage cover={book.cover_art} loading="lazy" />{/if}
    </span>
    <div class="min-w-0 flex-1 basis-[180px]">
      <button onclick={() => uiState.navigateToBook(book.id)} class="block max-w-full truncate text-left text-[14px] font-medium underline-offset-2 hover:underline">{book.title}</button>
      <p class={muted}>{text}</p>
      {@render extra?.()}
    </div>
    <div class="flex shrink-0 gap-2">{@render actions()}</div>
  </li>
{/snippet}

<div class="mt-2 space-y-6" role="region" aria-label="Results of the last search">
  <div class="flex items-center justify-between gap-4">
    <p class="text-[14px] font-semibold">
      {added.length === 0 ? "No books were changed" : `${added.length} ${added.length === 1 ? "book" : "books"} updated`}
    </p>
    <button onclick={() => libraryState.dismissDetailsReport()} class={button}>Clear results</button>
  </div>

  {#if suggested.length > 0}
    <section>
      <div class="flex items-center justify-between gap-4">
        <h3 class="text-[14px] font-semibold">Fuller descriptions to approve</h3>
        {#if suggested.length > 1}
          <button
            disabled={busy}
            onclick={() => run(async () => { for (const { result } of [...suggested]) await libraryState.acceptDescription(result.bookId); })}
            class={button}
          >
            Use all {suggested.length}
          </button>
        {/if}
      </div>
      <ul class="mt-1">
        {#each suggested as { result, book } (book.id)}
          {#snippet compare()}
            <details class="mt-1 {muted}">
              <summary class="font-medium text-warm-800 dark:text-neutral-200">Compare</summary>
              <p class="mt-2 font-medium text-warm-800 dark:text-neutral-200">Now</p>
              <p class="whitespace-pre-line">{book.description}</p>
              <p class="mt-2 font-medium text-warm-800 dark:text-neutral-200">Found online</p>
              <p class="whitespace-pre-line">{result.suggestion}</p>
            </details>
          {/snippet}
          {#snippet choices()}
            <button disabled={busy} onclick={() => libraryState.keepDescription(book.id)} class={button}>Keep mine</button>
            <button disabled={busy} onclick={() => run(() => libraryState.acceptDescription(book.id))} class={button}>Use this</button>
          {/snippet}
          {@render row(book, "The current description is cut off", choices, compare)}
        {/each}
      </ul>
    </section>
  {/if}

  {#if added.length > 0}
    <section>
      <h3 class="text-[14px] font-semibold">Updated</h3>
      <ul class="mt-1">
        {#each added as { result, book } (book.id)}
          {#snippet undo()}
            <button disabled={busy} onclick={() => run(() => libraryState.undoDetails(book.id))} class={button} aria-label="Undo the change to {book.title}">Undo</button>
          {/snippet}
          {@render row(book, describeAdded(result), undo)}
        {/each}
      </ul>
    </section>
  {/if}

  {#if notFound.length > 0}
    <section>
      <h3 class="text-[14px] font-semibold">Not found</h3>
      <ul class="mt-1">
        {#each notFound as { book } (book.id)}
          {#snippet search()}
            <button onclick={() => (lookingUp = book)} class={button} aria-label="Search for {book.title} yourself">Search yourself…</button>
          {/snippet}
          {@render row(book, describeMissing(book), search)}
        {/each}
      </ul>
    </section>
  {/if}
</div>

{#if lookingUp}
  <EditMetadataModal book={lookingUp} startWithLookup onclose={() => (lookingUp = null)} />
{/if}
