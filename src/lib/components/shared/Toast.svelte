<script lang="ts">
  import { fade, fly } from "svelte/transition";
  import { cubicOut } from "svelte/easing";
  import { uiState } from "../../state/ui.svelte";
  import { playerState } from "../../state/player.svelte";
  import CoverImage from "./CoverImage.svelte";

  /**
   * The notification in the bottom-right corner, above the player bar (or lower
   * when nothing's loaded). One at a time; a new one replaces the last. Pointing
   * at it or focusing it keeps it open.
   */

  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const inDuration = reduceMotion ? 0 : 240;
  const outDuration = reduceMotion ? 0 : 140;

  function runAction() {
    const action = uiState.toast?.action;
    uiState.dismissToast();
    action?.run();
  }

  function onfocusout(e: FocusEvent & { currentTarget: HTMLElement }) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) uiState.resumeToast();
  }
</script>

{#if uiState.toast}
  {@const toast = uiState.toast}
  {#key toast.id}
    <div
      role={toast.kind === "error" ? "alert" : "status"}
      in:fly={{ y: 12, duration: inDuration, easing: cubicOut }}
      out:fade={{ duration: outDuration }}
      onpointerenter={() => uiState.pauseToast()}
      onpointerleave={() => uiState.resumeToast()}
      onfocusin={() => uiState.pauseToast()}
      {onfocusout}
      class="toast-surface fixed right-5 z-[60] flex w-max max-w-[min(400px,calc(100vw-40px))] items-center gap-3 rounded-2xl py-2.5 pr-2.5
        {toast.cover ? 'pl-2.5' : 'pl-4'}
        {playerState.currentBookId !== null ? 'bottom-24' : 'bottom-5'}"
    >
      {#if toast.cover}
        <span class="h-10 w-10 shrink-0 overflow-hidden rounded-lg" aria-hidden="true"><CoverImage cover={toast.cover} /></span>
      {:else}
        <svg
          class="h-5 w-5 shrink-0
            {toast.kind === 'error'
              ? 'text-red-600 dark:text-red-400'
              : toast.kind === 'success'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-warm-500 dark:text-neutral-400'}"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="9" fill="currentColor" />
          <g class="stroke-white dark:stroke-[#1f1f1f]" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            {#if toast.kind === "error"}
              <path d="M10 5.75v5M10 14.1h.01" />
            {:else if toast.kind === "success"}
              <path d="M6.25 10.4l2.6 2.6 4.9-5.6" />
            {:else}
              <path d="M10 9.4v4.8M10 5.95h.01" />
            {/if}
          </g>
        </svg>
      {/if}

      <div class="min-w-0 flex-1 py-0.5 leading-snug [overflow-wrap:anywhere]">
        <p class="text-[13.5px] font-medium text-warm-900 dark:text-neutral-50">{toast.message}</p>
        {#if toast.detail}
          <p class="mt-0.5 line-clamp-3 text-[12.5px] text-warm-600 dark:text-neutral-400">{toast.detail}</p>
        {/if}
      </div>

      <div class="flex shrink-0 items-center gap-1">
        {#if toast.action}
          <button onclick={runAction} class="btn-primary ml-1 h-8 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium">
            {toast.action.label}
          </button>
        {/if}

        <button onclick={() => uiState.dismissToast()} class="btn-icon relative h-8 w-8" aria-label="Dismiss" title="Dismiss">
          {#if toast.action}
            <!-- How long the action (e.g. Undo) is still available -->
            <svg class="absolute inset-0 h-full w-full -rotate-90 opacity-50" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <circle
                class="toast-countdown"
                cx="16"
                cy="16"
                r="14"
                pathLength="1"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                style="animation-duration: {toast.durationMs}ms; animation-play-state: {uiState.toastPaused ? 'paused' : 'running'}"
              />
            </svg>
          {/if}
          <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.25" aria-hidden="true"><path stroke-linecap="round" d="M6 6l12 12M6 18L18 6" /></svg>
        </button>
      </div>
    </div>
  {/key}
{/if}
