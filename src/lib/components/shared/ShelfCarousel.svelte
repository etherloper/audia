<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { decayVelocity, releaseVelocity, STOP_VELOCITY, type PointerSample } from "../../utils/momentum";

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

  // ── Drag with the mouse, then glide with momentum ──
  // Trackpads and touch already scroll natively, so only mouse drags are handled.
  const DRAG_THRESHOLD_PX = 5;
  /** Matches the row's scroll-px-1, so settling lines cards up like CSS snapping does. */
  const SNAP_PADDING_PX = 4;

  let dragging = $state(false);
  let pointerId: number | null = null;
  let startX = 0;
  let startScroll = 0;
  let samples: PointerSample[] = [];
  let suppressClick = false;
  let glideFrame = 0;
  let snapTimer: ReturnType<typeof setTimeout> | undefined;

  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // CSS snapping would fight every scrollLeft write, so it's off while dragging and gliding
  function setSnapping(on: boolean) {
    if (rowEl) rowEl.style.scrollSnapType = on ? "" : "none";
  }

  function stopGlide() {
    cancelAnimationFrame(glideFrame);
    glideFrame = 0;
    clearTimeout(snapTimer);
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType !== "mouse" || e.button !== 0 || !rowEl) return;
    stopGlide();
    pointerId = e.pointerId;
    startX = e.clientX;
    startScroll = rowEl.scrollLeft;
    samples = [{ t: e.timeStamp, x: e.clientX }];
    suppressClick = false;
  }

  function onPointerMove(e: PointerEvent) {
    if (e.pointerId !== pointerId || !rowEl) return;
    const dx = e.clientX - startX;
    if (!dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      dragging = true;
      suppressClick = true;
      setSnapping(false);
      rowEl.setPointerCapture(e.pointerId);
    }
    rowEl.scrollLeft = startScroll - dx;
    samples.push({ t: e.timeStamp, x: e.clientX });
    if (samples.length > 30) samples.shift();
  }

  function onPointerUp(e: PointerEvent) {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    if (!dragging) return;
    dragging = false;
    // The swallowed click (if any) fires right after pointerup; don't let it eat a later one
    setTimeout(() => (suppressClick = false), 0);
    // The row scrolls the opposite way to the pointer
    const velocity = -releaseVelocity(samples, e.timeStamp);
    if (prefersReducedMotion() || Math.abs(velocity) < STOP_VELOCITY * 4) settle();
    else glide(velocity);
  }

  function glide(initialVelocity: number) {
    if (!rowEl) return;
    const row = rowEl;
    let velocity = initialVelocity;
    let position = row.scrollLeft;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(now - last, 50); // don't jump after a dropped frame
      last = now;
      const max = row.scrollWidth - row.clientWidth;
      position = Math.max(0, Math.min(max, position + velocity * dt));
      row.scrollLeft = position;
      velocity = decayVelocity(velocity, dt);
      const atEdge = position <= 0 || position >= max;
      if (atEdge || Math.abs(velocity) < STOP_VELOCITY) {
        glideFrame = 0;
        settle();
      } else {
        glideFrame = requestAnimationFrame(step);
      }
    };
    glideFrame = requestAnimationFrame(step);
  }

  /** Ease onto the nearest card edge, then hand back to CSS snapping. */
  function settle() {
    if (!rowEl) return;
    const row = rowEl;
    const max = row.scrollWidth - row.clientWidth;
    let target = row.scrollLeft;
    if (target > 1 && target < max - 1) {
      const rowLeft = row.getBoundingClientRect().left + SNAP_PADDING_PX;
      let nearest = Infinity;
      for (const child of row.children) {
        const offset = child.getBoundingClientRect().left - rowLeft;
        if (Math.abs(offset) < Math.abs(nearest)) nearest = offset;
      }
      if (Number.isFinite(nearest)) target = Math.min(max, row.scrollLeft + nearest);
    }
    row.scrollTo({ left: target, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    snapTimer = setTimeout(() => {
      setSnapping(true);
      update();
    }, 450);
  }

  /** A drag ends with a click on whatever card it started on; swallow it. */
  function onClickCapture(e: MouseEvent) {
    if (!suppressClick) return;
    suppressClick = false;
    e.preventDefault();
    e.stopPropagation();
  }

  function onWheel() {
    // Taking over with the wheel or trackpad stops a glide in progress
    if (glideFrame) {
      stopGlide();
      setSnapping(true);
    }
  }

  /** Scroll by most of the visible width, keeping a card's worth of context. */
  function scrollByPage(direction: 1 | -1) {
    if (!rowEl) return;
    stopGlide();
    setSnapping(true);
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
      stopGlide();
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
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- Mouse dragging is an extra; the arrow buttons and keyboard focus still scroll the row -->
  <div
    bind:this={rowEl}
    onscroll={update}
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
    onclickcapture={onClickCapture}
    ondragstart={(e) => e.preventDefault()}
    onwheel={onWheel}
    class="no-scrollbar -mx-1 -my-3 flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto px-1 py-3
      {dragging ? 'cursor-grabbing select-none [&_*]:cursor-grabbing' : ''}"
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
