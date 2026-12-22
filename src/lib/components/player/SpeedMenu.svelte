<script lang="ts">
  import { onMount } from "svelte";
  import { playerState } from "../../state/player.svelte";
  import SpeedPicker from "../shared/SpeedPicker.svelte";

  let open = $state(false);
  let rootEl: HTMLDivElement | undefined = $state();
  let buttonEl: HTMLButtonElement | undefined = $state();

  onMount(() => {
    function onMouseDown(e: MouseEvent) {
      if (open && rootEl && !rootEl.contains(e.target as Node)) open = false;
    }
    function onKey(e: KeyboardEvent) {
      if (open && e.key === "Escape") {
        e.stopPropagation();
        open = false;
        buttonEl?.focus();
      }
    }
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKey, true);
    };
  });
</script>

<div class="relative" bind:this={rootEl}>
  <button
    bind:this={buttonEl}
    onclick={() => (open = !open)}
    aria-haspopup="dialog"
    aria-expanded={open}
    aria-label="Playback speed, {playerState.playbackRate}×"
    title="Playback speed ([ and ])"
    class="btn-icon h-8 min-w-[42px] px-2.5 text-[13px] font-semibold tabular-nums {playerState.playbackRate !== 1 ? '!text-accent-600 dark:!text-accent-400' : ''}"
  >
    {playerState.playbackRate}×
  </button>
  {#if open}
    <div class="absolute bottom-full left-1/2 mb-8 w-[312px] -translate-x-1/2">
      <div
        role="dialog"
        aria-label="Playback speed"
        class="menu-surface animate-scaleIn rounded-2xl border px-5 pb-4 pt-5 shadow-xl shadow-black/10 dark:shadow-black/40"
      >
        <SpeedPicker value={playerState.playbackRate} onchange={(v) => playerState.setPlaybackRate(v)} />
      </div>
    </div>
  {/if}
</div>
