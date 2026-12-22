<script lang="ts">
  import { untrack } from "svelte";
  import type { Chapter } from "../../types";
  import { playerState } from "../../state/player.svelte";
  import { formatDuration } from "../../utils/format";
  import { isPartFinished } from "../../utils/playback";

  import { uiState } from "../../state/ui.svelte";
  import { libraryState } from "../../state/library.svelte";

  /** `scroller` is the element the list scrolls inside. */
  let { chapters, scroller }: { chapters: Chapter[]; scroller?: HTMLElement } = $props();

  let isCurrentBook = $derived(playerState.currentBookId === uiState.selectedBookId);

  // Chapters before the one you're on count as finished (all of them once the book
  // is). Live for the book that's playing, from saved progress for the others.
  let progress = $derived(uiState.selectedBookId !== null ? libraryState.progressMap.get(uiState.selectedBookId) : undefined);
  let finishedBefore = $derived(
    progress?.finished_at
      ? chapters.length
      : isCurrentBook
        ? playerState.currentChapterIndex
        : progress && progress.book_position_secs > 0
          ? progress.chapter_index
          : 0,
  );

  // The chapter you're on and how far into it: live for the book that's loaded,
  // from saved progress for the others
  let place = $derived(
    isCurrentBook
      ? { index: playerState.currentChapterIndex, secs: playerState.currentTime }
      : progress && isPartFinished(progress)
        ? { index: progress.chapter_index, secs: progress.position_secs }
        : null,
  );

  // Open at the chapter you're on. Only when a book's chapters appear: once you're
  // looking at the list, playback moving to the next chapter mustn't scroll it.
  let listEl: HTMLDivElement | undefined = $state();
  $effect(() => {
    const box = scroller;
    const list = listEl;
    if (!box || !list || chapters.length === 0) return;
    // Another book was opened and its chapters are still loading
    if (chapters[0]?.book_id !== untrack(() => uiState.selectedBookId)) return;
    const index = untrack(() => (progress?.finished_at ? 0 : (place?.index ?? 0)));
    const row = index > 0 ? list.children[index] : undefined;
    if (!row) {
      box.scrollTop = 0;
      return;
    }
    // A third of the way down, so what's next takes most of the space
    const offset = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTop += offset - box.clientHeight / 3;
  });

  // A single click only selects a chapter; playing needs a double-click (or Enter),
  // so a stray click can't jump away from what you're listening to.
  let selectedIndex = $state<number | null>(null);

  $effect(() => {
    chapters;
    selectedIndex = null;
  });

  function play(i: number) {
    if (isCurrentBook) playerState.goToChapter(i);
    else if (uiState.selectedBookId !== null && place?.index === i)
      // The chapter you were partway through: carry on from there
      playerState.openBook(uiState.selectedBookId);
    else if (uiState.selectedBookId !== null)
      playerState.openBook(uiState.selectedBookId, { chapterIndex: i, positionSecs: 0 });
  }
</script>

<div class="space-y-0.5" bind:this={listEl}>
  {#each chapters as chapter, i (chapter.id)}
    {@const isActive = place?.index === i}
    {@const isSelected = selectedIndex === i && !isActive}
    {@const isDone = i < finishedBefore && !isActive}
    <button
      onclick={() => (selectedIndex = i)}
      ondblclick={() => play(i)}
      onkeydown={(e) => {
        // Buttons turn Enter/Space into a click; make them play instead
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          play(i);
        }
      }}
      aria-current={isActive ? "true" : undefined}
      class="flex w-full select-none items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors
        {isActive
          ? 'bg-warm-800/[0.06] dark:bg-white/[0.07]'
          : isSelected
            ? 'bg-warm-200/60 dark:bg-white/[0.07]'
            : 'hover:bg-warm-800/[0.04] dark:hover:bg-white/[0.05]'}"
    >
      <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[12px] font-semibold tabular-nums
        {isActive ? 'bg-accent-500 text-accent-fg' : isDone ? 'text-accent-600 dark:text-accent-400' : 'text-warm-600 dark:text-neutral-400'}">
        {#if isDone}
          <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.75" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          <span class="sr-only">Finished, chapter {i + 1}</span>
        {:else}
          {i + 1}
        {/if}
      </span>

      <span class="min-w-0 flex-1">
        <span class="block truncate {isActive ? 'font-semibold text-accent-600 dark:text-accent-400' : isDone ? 'text-warm-600 dark:text-neutral-400' : ''}">
          {chapter.title}
        </span>
        {#if isActive && place && chapter.duration_secs > 0}
          <span class="mt-1.5 block h-1 overflow-hidden rounded-full bg-warm-800/10 dark:bg-white/[0.12]" aria-hidden="true">
            <span class="block h-full rounded-full bg-accent-500" style="width: {Math.min(100, (place.secs / chapter.duration_secs) * 100)}%"></span>
          </span>
        {/if}
      </span>

      <span class="shrink-0 text-[12px] tabular-nums text-warm-600 dark:text-neutral-400">
        {isActive && place ? `${formatDuration(place.secs)} / ` : ""}{formatDuration(chapter.duration_secs)}
      </span>

      {#if isActive && isCurrentBook && playerState.isPlaying}
        <div class="waveform-bars h-3.5 shrink-0">
          <span class="bg-accent-500"></span>
          <span class="bg-accent-500"></span>
          <span class="bg-accent-500"></span>
          <span class="bg-accent-500"></span>
          <span class="bg-accent-500"></span>
        </div>
      {/if}
    </button>
  {/each}
</div>
