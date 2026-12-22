<script lang="ts">
  import type { Book, Chapter } from "../../types";
  import { bookPlace, playOrPause } from "../../state/bookPlace";
  import { libraryState } from "../../state/library.svelte";
  import { uiState } from "../../state/ui.svelte";
  import { coverSrc } from "../../utils/covers";
  import { formatTimeLeft } from "../../utils/format";
  import { splitNames } from "../../utils/people";
  import CoverImage from "../shared/CoverImage.svelte";
  import PeopleLinks from "../shared/PeopleLinks.svelte";

  /** Home's focal point: the book you're in the middle of, ready to carry on. */
  let { book }: { book: Book } = $props();

  let place = $derived(bookPlace(book));
  let chapters = $state<Chapter[]>([]);
  let chapter = $derived(chapters[0]?.book_id === book.id ? chapters[place.chapterIndex] : undefined);

  $effect(() => {
    const id = book.id;
    libraryState.loadChapters(id).then((loaded) => {
      // Another book may have taken this one's place while they were loading
      if (book.id === id) chapters = loaded;
    });
  });
</script>

<section
  aria-label="Continue listening to {book.title}"
  class="relative mt-5 overflow-hidden rounded-2xl bg-warm-100 ring-1 ring-inset ring-black/5 dark:bg-neutral-900 dark:ring-white/[0.08]"
>
  {#if book.cover_art}
    <div class="pointer-events-none absolute inset-0" aria-hidden="true">
      <img src={coverSrc(book.cover_art)} alt="" class="h-full w-full scale-125 object-cover" style="filter: blur(50px) saturate(140%);" />
      <div class="absolute inset-0 bg-canvas/70"></div>
    </div>
  {/if}

  <div class="relative flex items-center gap-6 p-5">
    <button
      onclick={() => uiState.navigateToBook(book.id)}
      class="aspect-square w-44 shrink-0 overflow-hidden rounded-xl shadow-xl shadow-black/20 ring-1 ring-black/5 dark:shadow-black/50 dark:ring-white/10"
      aria-label="Open {book.title}"
    >
      {#if book.cover_art}
        <CoverImage cover={book.cover_art} />
      {:else}
        <span class="flex h-full w-full items-center justify-center bg-gradient-to-br from-warm-200 to-warm-300 dark:from-neutral-800 dark:to-neutral-900">
          <svg class="h-16 w-16 text-warm-400/60 dark:text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="0.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        </span>
      {/if}
    </button>

    <div class="min-w-0 max-w-xl flex-1">
      <h2 class="text-[22px] font-bold leading-tight tracking-tight text-warm-900 dark:text-white">
        <button onclick={() => uiState.navigateToBook(book.id)} class="line-clamp-2 text-left underline-offset-4 hover:underline">
          {book.title}
        </button>
      </h2>
      <p class="mt-1 truncate text-[14px] text-warm-700 dark:text-neutral-300"><PeopleLinks kind="author" names={splitNames(book.author)} /></p>
      <p class="mt-3 min-h-5 truncate text-[13px] font-medium text-warm-800 dark:text-neutral-100">{chapter?.title ?? ""}</p>

      <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-warm-800/10 dark:bg-white/[0.14]">
        <div class="h-full rounded-full bg-accent-500 transition-[width] duration-500" style="width: {place.percent}%"></div>
      </div>
      <div class="mt-1.5 flex justify-between gap-3 text-[12px] tabular-nums text-warm-700 dark:text-neutral-300">
        <span>{Math.round(place.percent)}% complete</span>
        <span title={place.rate !== 1 ? `Time left at ${place.rate}×` : undefined}>{formatTimeLeft(place.secsLeft)} left</span>
      </div>

      <button
        onclick={() => playOrPause(book)}
        class="btn-accent mt-4 flex h-11 min-w-36 items-center justify-center gap-2 rounded-full px-7 text-[14px] font-bold active:scale-[0.98]"
      >
        <svg class="h-[18px] w-[18px]" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path d={place.isPlaying ? "M6 4h4v16H6V4zm8 0h4v16h-4V4z" : "M8 5v14l11-7z"} />
        </svg>
        {place.isPlaying ? "Pause" : place.playLabel}
      </button>
    </div>
  </div>
</section>
