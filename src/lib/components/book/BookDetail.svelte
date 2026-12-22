<script lang="ts">
  import { descriptionParagraphs } from "../../utils/description";
  import { libraryState } from "../../state/library.svelte";
  import { playerState } from "../../state/player.svelte";
  import { uiState } from "../../state/ui.svelte";
  import { formatDuration, formatDurationShort, formatTimeLeft } from "../../utils/format";
  import { coverSrc } from "../../utils/covers";
  import type { Bookmark, Chapter } from "../../types";
  import ChapterList from "./ChapterList.svelte";
  import EditMetadataModal from "../shared/EditMetadataModal.svelte";
  import ContextMenu from "../shared/ContextMenu.svelte";
  import { bookMenuItems } from "../../utils/bookMenu";
  import { parseList } from "../../utils/tags";
  import { bookPlace, playOrPause } from "../../state/bookPlace";
  import { showBooks } from "../../state/showBooks";
  import { splitNames } from "../../utils/people";
  import CoverImage from "../shared/CoverImage.svelte";
  import PeopleLinks from "../shared/PeopleLinks.svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { bookmarksToMarkdown, exportFileName } from "../../utils/bookmarkExport";
  import { logError } from "../../utils/log";

  let chapters = $state<Chapter[]>([]);
  let bookmarks = $state<Bookmark[]>([]);
  let activeTab = $state<"chapters" | "bookmarks">("chapters");
  let descriptionExpanded = $state(false);
  let descriptionTruncated = $state(false);
  let descriptionEl: HTMLDivElement | undefined = $state();
  let narratorExpanded = $state(false);
  let showEditMetadata = $state(false);
  const ICON_BUTTON = "btn-secondary flex h-9 w-9 items-center justify-center rounded-full border";

  let contentEl: HTMLDivElement | undefined = $state();
  let moreMenu = $state<{ x: number; y: number } | null>(null);

  function toggleMoreMenu(e: MouseEvent) {
    if (moreMenu) {
      moreMenu = null;
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    moreMenu = { x: rect.left, y: rect.bottom + 6 };
  }

  let book = $derived(
    uiState.selectedBookId !== null
      ? libraryState.getBook(uiState.selectedBookId)
      : null,
  );

  let genreList = $derived(parseList(book?.genres));
  let tagList = $derived(parseList(book?.tags));

  let place = $derived(book ? bookPlace(book) : null);

  // Bookmark note editing
  let editingBookmarkId = $state<number | null>(null);
  let editingLabel = $state("");

  function startEditingBookmark(bm: Bookmark) {
    editingBookmarkId = bm.id;
    editingLabel = bm.label ?? "";
  }

  async function saveBookmarkLabel() {
    if (editingBookmarkId === null) return;
    const id = editingBookmarkId;
    editingBookmarkId = null;
    await libraryState.updateBookmarkLabel(id, editingLabel);
  }

  function focusOnMount(el: HTMLInputElement) {
    el.focus();
    el.select();
  }

  // Long casts are cut to the first few, with "& x more"
  let narratorList = $derived(splitNames(book?.narrator));

  let visibleNarrators = $derived(narratorList.slice(0, 4));
  let hiddenNarratorCount = $derived(Math.max(0, narratorList.length - 4));

  $effect(() => {
    if (uiState.selectedBookId !== null) {
      descriptionExpanded = false;
      descriptionTruncated = false;
      narratorExpanded = false;
      editingBookmarkId = null;
      loadData(uiState.selectedBookId);
    }
  });

  // Reload when a bookmark is added from the player bar or edited elsewhere
  $effect(() => {
    libraryState.bookmarksVersion;
    const id = uiState.selectedBookId;
    if (id !== null) libraryState.loadBookmarks(id).then((b) => (bookmarks = b));
  });

  let paragraphs = $derived(descriptionParagraphs(book?.description));
  // The collapsed preview runs paragraphs together so every summary clamps to
  // the same three lines; paragraph spacing would otherwise eat into them.
  let previewText = $derived(paragraphs.join(" "));

  // Re-measure whenever the text or the width changes (switching books,
  // resizing the window, the web font loading), not just on first render.
  $effect(() => {
    const el = descriptionEl;
    if (!el || descriptionExpanded) return;
    void previewText;
    const measure = () => {
      descriptionTruncated = el.scrollHeight > el.clientHeight + 1;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  });

  function toggleDescription() {
    if (descriptionTruncated || descriptionExpanded) descriptionExpanded = !descriptionExpanded;
  }

  async function loadData(bookId: number) {
    const loaded = await libraryState.loadChapters(bookId);
    // Another book may have been opened while these were loading
    if (uiState.selectedBookId === bookId) chapters = loaded;
  }

  let exporting = $state(false);

  async function exportBookmarks() {
    if (!book) return;
    exporting = true;
    try {
      const markdown = bookmarksToMarkdown(book, chapters, bookmarks, new Date());
      const path = await invoke<string | null>("save_markdown_file", {
        contents: markdown,
        defaultName: exportFileName(book.title),
      });
      if (path) uiState.showToast("Bookmarks exported", { detail: path, durationMs: 8000, kind: "success" });
    } catch (e) {
      logError("Bookmark export failed", e);
      uiState.showToast("Couldn't export the bookmarks", { detail: e instanceof Error ? e.message : String(e), kind: "error" });
    } finally {
      exporting = false;
    }
  }

  function playBookmark(bm: Bookmark) {
    playerState.openBook(bm.book_id, { chapterIndex: bm.chapter_index, positionSecs: bm.position_secs });
  }
</script>

{#if book && place}
  <!-- The header stays put; the chapters scroll underneath it -->
  <div class="flex h-full flex-col overflow-hidden">
    <div class="relative shrink-0">
      <!-- Blurred cover art, fading into the page behind the summary -->
      {#if book.cover_art}
        <div class="pointer-events-none absolute inset-x-0 top-0 -bottom-24 overflow-hidden" aria-hidden="true">
          <img
            src={coverSrc(book.cover_art)}
            alt=""
            class="h-full w-full scale-125 object-cover"
            style="filter: blur(50px) saturate(140%);"
          />
          <div class="absolute inset-0 bg-gradient-to-b from-canvas/65 via-canvas/75 to-canvas"></div>
        </div>
      {/if}

      <div class="relative flex items-center gap-7 px-6 pt-6 pb-5 short:gap-5 short:pt-4 short:pb-3">
        <div class="aspect-square w-56 shrink-0 self-start overflow-hidden rounded-xl shadow-2xl shadow-black/25 ring-1 ring-black/5 short:w-40 dark:shadow-black/60 dark:ring-white/10">
          {#if book.cover_art}
            <CoverImage cover={book.cover_art} />
          {:else}
            <div class="flex h-full w-full items-center justify-center bg-gradient-to-br from-warm-200 to-warm-300 dark:from-neutral-800 dark:to-neutral-900">
              <svg class="h-1/3 w-1/3 text-warm-400/60 dark:text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="0.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
          {/if}
        </div>

        <div class="flex min-w-0 flex-1 flex-col gap-3 short:gap-2">
          <div class="space-y-1">
            <h1 class="line-clamp-2 text-[28px] font-bold leading-[1.15] tracking-tight text-balance text-warm-900 short:text-[22px] dark:text-white" title={book.title}>{book.title}</h1>
            <p class="flex min-w-0 items-baseline gap-2 text-[15px]">
              <span class="min-w-0 truncate text-warm-800 dark:text-neutral-200"><PeopleLinks kind="author" names={splitNames(book.author)} /></span>
              {#if book.series}
                {@const series = book.series}
                <button
                  onclick={() => showBooks("series", series)}
                  class="min-w-0 truncate text-[13px] text-warm-600 underline-offset-2 hover:underline dark:text-neutral-400"
                  title="All books in {series}"
                >
                  {series}{book.series_index !== null ? ` · Book ${book.series_index}` : ""}
                </button>
              {/if}
            </p>
            <p class="text-[13px] text-warm-600 dark:text-neutral-400">
              {#if narratorList.length > 0}
                Narrated by <PeopleLinks kind="narrator" names={narratorExpanded ? narratorList : visibleNarrators} />
                {#if hiddenNarratorCount > 0}
                  <button
                    onclick={() => (narratorExpanded = !narratorExpanded)}
                    class="font-medium underline underline-offset-2 transition-colors hover:text-warm-900 dark:hover:text-white"
                  >
                    {narratorExpanded ? "show less" : `& ${hiddenNarratorCount} more`}
                  </button>
                {/if}
                &middot;
              {/if}
              <span class="whitespace-nowrap">{chapters.length} {chapters.length === 1 ? "chapter" : "chapters"} &middot; {formatDurationShort(book.total_duration_secs)}</span>
            </p>
          </div>

          {#if genreList.length || tagList.length}
            <div class="flex flex-wrap gap-1.5">
              {#each genreList as genre}
                <button
                  onclick={() => showBooks("genre", genre)}
                  class="rounded-full bg-warm-800/[0.07] px-2.5 py-0.5 text-[12px] font-medium text-warm-700 transition-colors hover:bg-warm-800/[0.12] hover:text-warm-900 dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:bg-white/[0.14] dark:hover:text-white"
                  title="All {genre} books"
                >
                  {genre}
                </button>
              {/each}
              {#each tagList as tag}
                <button
                  onclick={() => showBooks("tag", tag)}
                  class="rounded-full border border-accent-500/40 px-2.5 py-0.5 text-[12px] font-medium text-warm-700 transition-colors hover:bg-accent-500/10 dark:text-neutral-300"
                  title="All books tagged {tag}"
                >
                  #{tag}
                </button>
              {/each}
            </div>
          {/if}

          <!-- Where you are -->
          {#if place.isFinished && !place.isLoaded}
            <p class="flex items-center gap-1.5 text-[13px] font-medium text-warm-700 dark:text-neutral-300">
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.75" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              Finished
            </p>
          {:else if place.hasStarted}
            <div class="max-w-lg">
              <div class="h-1.5 overflow-hidden rounded-full bg-warm-800/10 dark:bg-white/[0.14]">
                <div class="h-full rounded-full bg-accent-500 transition-[width] duration-500" style="width: {place.percent}%"></div>
              </div>
              <div class="mt-1.5 flex justify-between gap-3 text-[12px] tabular-nums text-warm-700 dark:text-neutral-300">
                <span class="truncate">Chapter {place.chapterIndex + 1} of {chapters.length} &middot; {Math.round(place.percent)}%</span>
                <span class="shrink-0">{formatTimeLeft(place.secsLeft)} left{place.rate !== 1 ? ` at ${place.rate}×` : ""}</span>
              </div>
            </div>
          {/if}

          <!-- Actions -->
          <div class="flex items-center gap-2">
            <button
              onclick={() => playOrPause(book)}
              class="btn-accent flex h-10 min-w-28 items-center justify-center gap-2 rounded-full pl-5 pr-6 text-[13px] font-bold active:scale-[0.98]"
            >
              <svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d={place.isPlaying ? "M6 4h4v16H6V4zm8 0h4v16h-4V4z" : "M8 5v14l11-7z"} />
              </svg>
              {place.isPlaying ? "Pause" : place.playLabel}
            </button>
            <button
              onclick={() => (showEditMetadata = true)}
              class="btn-secondary flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border pl-3.5 pr-4 text-[13px] font-medium text-warm-700 dark:text-neutral-300"
              title="Edit title, author, cover and description, or find them online"
            >
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
              Edit details
            </button>
            <button
              onclick={() => libraryState.toggleFavourite(book.id)}
              aria-pressed={!!book.is_favourite}
              class="{ICON_BUTTON} {book.is_favourite ? 'text-red-500 dark:text-red-400' : 'text-warm-700 dark:text-neutral-300'}"
              title={book.is_favourite ? "Remove from Favourites" : "Add to Favourites"}
              aria-label="Favourite"
            >
              <svg class="h-4 w-4" fill={book.is_favourite ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" /></svg>
            </button>
            <!-- Stopping mousedown keeps the menu's click-outside handler from closing it before the toggle runs -->
            <button
              onmousedown={(e) => e.stopPropagation()}
              onclick={toggleMoreMenu}
              aria-haspopup="menu"
              aria-expanded={moreMenu !== null}
              class="{ICON_BUTTON} text-warm-700 dark:text-neutral-300"
              title="More actions"
              aria-label="More actions"
            >
              <svg class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" /></svg>
            </button>
          </div>
        </div>
      </div>
    </div>

    {#if book.description}
      <div class="relative shrink-0 px-6 pb-4 short:pb-2">
        <!-- Clicking anywhere on the text opens or closes it; the button below does the same for the keyboard -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          id="book-summary"
          onclick={toggleDescription}
          class="text-[13px] leading-relaxed text-warm-700 dark:text-neutral-300 {descriptionTruncated || descriptionExpanded ? 'cursor-pointer transition-colors hover:text-warm-900 dark:hover:text-white' : ''}"
        >
          {#if descriptionExpanded}
            <!-- Each line break in the description starts a new paragraph -->
            <div class="max-h-[30vh] space-y-2 overflow-y-auto pr-3">
              {#each paragraphs as paragraph, i (i)}
                <p>{paragraph}</p>
              {/each}
            </div>
          {:else}
            <p bind:this={descriptionEl} class="line-clamp-2 short:line-clamp-1">{previewText}</p>
          {/if}
        </div>
        {#if descriptionTruncated || descriptionExpanded}
          <button
            type="button"
            class="mt-1 text-[12px] font-medium text-warm-600 transition-colors hover:text-warm-900 dark:text-neutral-400 dark:hover:text-white"
            aria-expanded={descriptionExpanded}
            aria-controls="book-summary"
            onclick={toggleDescription}
          >
            {descriptionExpanded ? "Show less" : "Show more"}
          </button>
        {/if}
      </div>
    {/if}

    <!-- Tabs -->
    <div class="relative mx-6 flex shrink-0 gap-5 border-b border-warm-800/10 dark:border-white/[0.10]">
      {#each [{ id: "chapters", label: "Chapters", count: chapters.length }, { id: "bookmarks", label: "Bookmarks", count: bookmarks.length }] as const as tab}
        <button
          onclick={() => (activeTab = tab.id)}
          aria-pressed={activeTab === tab.id}
          class="relative pb-2.5 text-[13px] font-semibold transition-colors {activeTab === tab.id ? 'text-warm-900 dark:text-white' : 'text-warm-600 hover:text-warm-900 dark:text-neutral-400 dark:hover:text-neutral-200'}"
        >
          {tab.label}
          {#if tab.count > 0}
            <span class="ml-0.5 text-[12px] font-medium tabular-nums text-warm-600 dark:text-neutral-400">{tab.count}</span>
          {/if}
          {#if activeTab === tab.id}
            <div class="absolute -bottom-px left-0 right-0 h-[2px] bg-warm-800 dark:bg-white"></div>
          {/if}
        </button>
      {/each}
    </div>

    <!-- Content -->
    <div class="relative min-h-0 flex-1 overflow-y-auto px-3 py-2" bind:this={contentEl}>
      {#if activeTab === "chapters"}
        <ChapterList {chapters} scroller={contentEl} />
      {:else}
        {#if bookmarks.length === 0}
          <div class="flex flex-col items-center justify-center gap-3 py-12 text-warm-500 dark:text-neutral-500">
            <svg class="h-8 w-8 text-warm-300 dark:text-neutral-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
            <p class="text-[13px]">No bookmarks yet.</p>
          </div>
        {:else}
          <div class="mb-1 flex justify-end px-3">
            <button
              onclick={exportBookmarks}
              disabled={exporting}
              class="flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-warm-500 transition-colors hover:bg-warm-100 hover:text-warm-800 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white"
              title="Save these bookmarks and notes as a Markdown file"
            >
              <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M4 20h16" />
              </svg>
              {exporting ? "Exporting…" : "Export"}
            </button>
          </div>
          <div class="space-y-0.5">
            {#each bookmarks as bm (bm.id)}
              <div class="group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition-colors hover:bg-warm-100 dark:hover:bg-neutral-900">
                <button
                  onclick={() => playBookmark(bm)}
                  class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-warm-400 transition-colors hover:bg-accent-500 hover:text-accent-fg dark:text-neutral-400"
                  title="Play from here"
                >
                  <svg class="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </button>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-[12px] text-warm-500 dark:text-neutral-400">
                    <span class="font-medium tabular-nums text-warm-800 dark:text-neutral-200">Ch {bm.chapter_index + 1} &middot; {formatDuration(bm.position_secs)}</span>
                    {#if chapters[bm.chapter_index]}
                      <span class="ml-1.5">{chapters[bm.chapter_index].title}</span>
                    {/if}
                  </p>
                  {#if editingBookmarkId === bm.id}
                    <input
                      use:focusOnMount
                      bind:value={editingLabel}
                      onkeydown={(e) => {
                        if (e.key === "Enter") saveBookmarkLabel();
                        else if (e.key === "Escape") editingBookmarkId = null;
                      }}
                      onblur={saveBookmarkLabel}
                      placeholder="Add a note…"
                      class="mt-1 w-full rounded-md border border-warm-200/70 bg-white/60 px-2 py-1 text-[12.5px] outline-none focus:border-warm-400/80 dark:border-white/[0.08] dark:bg-white/[0.04] dark:focus:border-white/15"
                    />
                  {:else if bm.label}
                    <button onclick={() => startEditingBookmark(bm)} class="mt-0.5 block max-w-full truncate text-left text-[12.5px]" title="Edit note">
                      {bm.label}
                    </button>
                  {/if}
                </div>
                {#if editingBookmarkId !== bm.id}
                  <button
                    onclick={() => startEditingBookmark(bm)}
                    class="rounded p-1 text-warm-400 opacity-0 transition-all hover:bg-warm-200/60 hover:text-warm-800 group-hover:opacity-100 focus:opacity-100 dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
                    title={bm.label ? "Edit note" : "Add note"}
                  >
                    <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.232-6.232a2.5 2.5 0 113.536 3.536L12.536 16.536 8 18l1.464-4.536z" />
                    </svg>
                  </button>
                {/if}
                <button
                  onclick={() => libraryState.deleteBookmark(bm.id)}
                  class="rounded p-1 text-warm-400 opacity-0 transition-all hover:bg-red-500/10 hover:text-red-500 group-hover:opacity-100 focus:opacity-100 dark:text-neutral-400"
                  title="Delete bookmark"
                >
                  <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            {/each}
          </div>
        {/if}
      {/if}
    </div>
  </div>

  {#if showEditMetadata}
    <EditMetadataModal {book} onclose={() => (showEditMetadata = false)} />
  {/if}
  {#if moreMenu}
    <ContextMenu
      x={moreMenu.x}
      y={moreMenu.y}
      items={bookMenuItems(book, { onEdit: () => (showEditMetadata = true), onBookPage: true })}
      onclose={() => (moreMenu = null)}
    />
  {/if}
{/if}
