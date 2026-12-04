<script lang="ts">
  import { onMount, type Snippet } from "svelte";

  /**
   * A horizontal row with left/right arrow buttons instead of a scrollbar.
   * Arrows only appear when there's more to scroll in that direction.
   * Trackpad and Shift+wheel scrolling still work.
   */
  let { children, label }: { children: Snippet; label: string } = $props();

  let rowEl: HTMLDivElement | undefined = $state();
  let canLeft = $state(false);
  let canRight = $state(false);

  function update() {
    if (!rowEl) return;
    const { scrollLeft, scrollWidth, clientWidth } = rowEl;
    canLeft = scrollLeft > 2;
    canRight = scrollLeft + clientWidth < scrollWidth - 2;
  }

  /** Scroll by most of the visible width, keeping a card's worth of context. */
  function scrollByPage(direction: 1 | -1) {
    if (!rowEl) return;
    const step = Math.max(rowEl.clientWidth - 196, 196);
    rowEl.scrollBy({ left: direction * step, behavior: "smooth" });
    // Scroll events normally keep the arrows in sync; also re-check once the smooth scroll settles
    setTimeout(update, 600);
  }

  onMount(() => {
    update();
    // Re-check when the window resizes or cards are added/removed
    const resize = new ResizeObserver(update);
    if (rowEl) resize.observe(rowEl);
    const mutations = new MutationObserver(update);
    if (rowEl) mutations.observe(rowEl, { childList: true });
    return () => {
      resize.disconnect();
      mutations.disconnect();
    };
  });

  // Full-height edge strips: the row fades into the page background under the chevron
  const arrowClass =
    "group absolute inset-y-0 z-10 flex w-12 items-center text-warm-600 transition-colors duration-200 hover:text-warm-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-warm-400 dark:text-neutral-300 dark:hover:text-white";
  const chevronClass = "h-6 w-6 transition-transform duration-200 group-active:scale-90";
</script>

<div class="relative flow-root" role="region" aria-label={label}>
  <!-- A scrolling row clips on all sides, so the padding gives the now-playing ring and hover
       shadows room; the matching negative margins keep the row's position and spacing unchanged. -->
  <div
    bind:this={rowEl}
    onscroll={update}
    class="no-scrollbar -mx-1 -my-3 flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto px-1 py-3"
  >
    {@render children()}
  </div>

  {#if canLeft}
    <button
      onclick={() => scrollByPage(-1)}
      class="{arrowClass} -left-1 justify-start bg-linear-to-r from-canvas from-30% to-transparent pl-1"
      aria-label="Scroll {label} left"
      title="Previous"
    >
      <svg class="{chevronClass} group-hover:-translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
        <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
      </svg>
    </button>
  {/if}
  {#if canRight}
    <button
      onclick={() => scrollByPage(1)}
      class="{arrowClass} -right-1 justify-end bg-linear-to-l from-canvas from-30% to-transparent pr-1"
      aria-label="Scroll {label} right"
      title="Next"
    >
      <svg class="{chevronClass} group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </button>
  {/if}
</div>

<style>
  /* Hide the scrollbar but keep the row scrollable */
  .no-scrollbar {
    scrollbar-width: none;
  }
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
</style>
