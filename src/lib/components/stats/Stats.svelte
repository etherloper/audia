<script lang="ts">
  import { onMount } from "svelte";
  import { libraryState } from "../../state/library.svelte";
  import { showBooksWithStatus } from "../../state/showBooks";
  import { uiState } from "../../state/ui.svelte";
  import { getDb } from "../../utils/db";
  import { formatHoursMinutes } from "../../utils/format";
  import { streaks } from "../../utils/listening";
  import { logError } from "../../utils/log";
  import CoverImage from "../shared/CoverImage.svelte";
  import ListeningChart from "./ListeningChart.svelte";

  const TOP_BOOKS = 5;

  let secondsByDay = $state(new Map<string, number>());
  let secondsByBook = $state<{ book_id: number; secs: number }[]>([]);
  let status = $state<"loading" | "ready" | "failed">("loading");

  onMount(async () => {
    try {
      const db = await getDb();
      const [days, books] = await Promise.all([
        db.select<{ day: string; secs: number }[]>("SELECT day, SUM(seconds) AS secs FROM listening_log GROUP BY day"),
        db.select<{ book_id: number; secs: number }[]>("SELECT book_id, listened_secs AS secs FROM progress WHERE listened_secs > 0 ORDER BY listened_secs DESC"),
      ]);
      secondsByDay = new Map(days.map((r) => [r.day, r.secs]));
      secondsByBook = books;
      status = "ready";
    } catch (e) {
      logError("Loading stats failed", e);
      status = "failed";
    }
  });

  let totalSecs = $derived(secondsByBook.reduce((sum, b) => sum + b.secs, 0));
  let totalHours = $derived(Math.floor(totalSecs / 3600));
  let totalMinutes = $derived(Math.floor((totalSecs % 3600) / 60));
  let streak = $derived(streaks(secondsByDay, new Date()));

  // Under a minute isn't worth ranking
  let topBooks = $derived(
    secondsByBook.flatMap(({ book_id, secs }) => {
      const book = libraryState.getBook(book_id);
      return book && secs >= 60 ? [{ book, secs }] : [];
    }).slice(0, TOP_BOOKS),
  );

  let bookCount = $derived(libraryState.books.length);
  let finished = $derived(libraryState.books.filter((b) => libraryState.progressMap.get(b.id)?.finished_at).length);
  let inProgress = $derived(
    libraryState.books.filter((b) => {
      const progress = libraryState.progressMap.get(b.id);
      return !!progress && progress.book_position_secs > 0 && !progress.finished_at;
    }).length,
  );
  let favourites = $derived(libraryState.books.filter((b) => b.is_favourite === 1).length);
  let seriesCount = $derived(new Set(libraryState.books.flatMap((b) => (b.series ? [b.series] : []))).size);

  // One hue from strong to faint, as these are stages of the same thing
  let stages = $derived([
    { status: "finished", label: "Finished", count: finished, fill: "bg-accent-600 dark:bg-accent-500" },
    { status: "in-progress", label: "In progress", count: inProgress, fill: "bg-accent-600/50 dark:bg-accent-500/50" },
    { status: "not-started", label: "Not started", count: bookCount - finished - inProgress, fill: "bg-warm-800/15 dark:bg-white/15" },
  ] as const);

  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const muted = "text-warm-600 dark:text-neutral-400";
  const heading = "text-[18px] font-semibold tracking-tight";
</script>

{#snippet figure(label: string, value: string)}
  <div>
    <p class="text-[13px] {muted}">{label}</p>
    <p class="mt-1 text-[22px] font-semibold leading-tight tracking-tight">{value}</p>
  </div>
{/snippet}

<div class="relative h-full overflow-y-auto px-6 pb-10 pt-6">
  <h1 class="text-2xl font-bold tracking-tight">Stats</h1>

  {#if status === "failed"}
    <p class="mt-4 text-[14px] {muted}">Couldn't load your stats. Try opening this page again.</p>
  {:else if status === "ready"}
    <div class="max-w-6xl">
      <!-- Headline figures -->
      <div class="mt-6 flex flex-wrap items-end gap-x-14 gap-y-6">
        <div>
          <p class="text-[13px] {muted}">Total time listened</p>
          <p class="mt-1 text-[52px] font-bold leading-none tracking-tight">
            {#if totalHours > 0}{totalHours.toLocaleString()}<span class="ml-1 text-[24px] font-semibold {muted}">h</span>{/if}
            {totalMinutes}<span class="ml-1 text-[24px] font-semibold {muted}">m</span>
          </p>
        </div>
        {@render figure("Current streak", plural(streak.current, "day"))}
        {@render figure("Best streak", plural(streak.longest, "day"))}
      </div>

      <div class="mt-12 grid grid-cols-1 gap-x-16 gap-y-12 min-[1000px]:grid-cols-[minmax(0,1fr)_280px]">
        <section class="min-w-0">
          {#if secondsByDay.size > 0}
            <ListeningChart {secondsByDay} />
          {:else}
            <h2 class={heading}>Listening time</h2>
            <p class="mt-1 text-[13px] {muted}">Nothing yet. Each day's listening will show up here once you start a book.</p>
          {/if}
        </section>

        <section>
          <h2 class="flex items-center min-[1000px]:h-9 {heading}">Your library</h2>
          <p class="mt-1 text-[13px] {muted}">
            {plural(bookCount, "book")}, {plural(seriesCount, "series", "series")}, {plural(favourites, "favourite")}
          </p>
          {#if bookCount > 0}
            <div class="mt-7 flex h-3 gap-0.5 overflow-hidden rounded" aria-hidden="true">
              {#each stages as stage (stage.status)}
                {#if stage.count > 0}
                  <div class={stage.fill} style="flex: {stage.count} 0 3px"></div>
                {/if}
              {/each}
            </div>
            <div class="-mx-2.5 mt-3">
              {#each stages as stage (stage.status)}
                <button
                  onclick={() => showBooksWithStatus(stage.status)}
                  title="Show these books"
                  class="flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[14px] transition-colors hover:bg-warm-800/[0.05] dark:hover:bg-white/[0.06]"
                >
                  <span class="h-2.5 w-2.5 shrink-0 rounded-[3px] {stage.fill}"></span>
                  <span class="flex-1">{stage.label}</span>
                  <span class="font-semibold tabular-nums">{stage.count}</span>
                  <span class="w-10 text-right text-[13px] tabular-nums {muted}">{Math.round((stage.count / bookCount) * 100)}%</span>
                </button>
              {/each}
            </div>
          {/if}
        </section>
      </div>

      {#if topBooks.length > 0}
        <section class="mt-12">
          <h2 class={heading}>Most listened</h2>
          <ol class="-mx-2.5 mt-2">
            {#each topBooks as { book, secs } (book.id)}
              <li>
                <button
                  onclick={() => uiState.navigateToBook(book.id)}
                  class="flex w-full items-center gap-4 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-warm-800/[0.05] dark:hover:bg-white/[0.06]"
                >
                  <span class="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-warm-200 dark:bg-white/[0.08]">
                    {#if book.cover_art}<CoverImage cover={book.cover_art} loading="lazy" />{/if}
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-[14px] font-medium">{book.title}</span>
                    <span class="block truncate text-[13px] {muted}">{book.author}</span>
                  </span>
                  <span class="h-1.5 w-[28%] shrink-0" aria-hidden="true">
                    <span class="block h-full rounded-full bg-accent-600 dark:bg-accent-500" style="width: max({(secs / topBooks[0].secs) * 100}%, 6px)"></span>
                  </span>
                  <span class="w-20 shrink-0 text-right text-[14px] font-medium tabular-nums">{formatHoursMinutes(secs)}</span>
                </button>
              </li>
            {/each}
          </ol>
        </section>
      {/if}
    </div>
  {/if}
</div>
