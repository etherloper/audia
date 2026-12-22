<script lang="ts">
  import { SPEED_MAX, SPEED_MIN, SPEED_STEP, snapSpeed } from "../../utils/playback";

  /**
   * Playback speed: the current value, a slider between − and + buttons for fine
   * steps, and the usual speeds as one-click presets. The mouse wheel steps too.
   */
  let {
    value,
    onchange,
    label = "Playback speed",
  }: {
    value: number;
    onchange: (speed: number) => void;
    label?: string;
  } = $props();

  const PRESETS = [1, 1.25, 1.5, 1.75, 2];

  let percent = $derived(((value - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * 100);
  const isCurrent = (speed: number) => Math.abs(speed - value) < 0.001;

  function set(speed: number) {
    const next = snapSpeed(speed);
    if (!isCurrent(next)) onchange(next);
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    set(value + (e.deltaY < 0 ? SPEED_STEP : -SPEED_STEP));
  }

  const roundButton =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warm-800/[0.07] text-warm-800 transition-colors hover:bg-warm-800/[0.14] disabled:opacity-35 disabled:hover:bg-warm-800/[0.07] dark:bg-white/[0.1] dark:text-white dark:hover:bg-white/[0.18] dark:disabled:hover:bg-white/[0.1]";
</script>

<div class="w-full select-none" role="group" aria-label={label}>
  <p class="text-center text-[20px] font-semibold leading-none tabular-nums" aria-hidden="true">{value.toFixed(2)}×</p>

  <div class="mt-4 flex items-center gap-3" onwheel={onWheel}>
    <button type="button" class={roundButton} disabled={value <= SPEED_MIN} onclick={() => set(value - SPEED_STEP)} aria-label="Slower">
      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
    </button>
    <input
      type="range"
      min={SPEED_MIN}
      max={SPEED_MAX}
      step={SPEED_STEP}
      {value}
      oninput={(e) => set(Number(e.currentTarget.value))}
      aria-label={label}
      aria-valuetext="{value}×"
      class="speed-slider min-w-0 flex-1"
      style="--fill: {percent}%"
    />
    <button type="button" class={roundButton} disabled={value >= SPEED_MAX} onclick={() => set(value + SPEED_STEP)} aria-label="Faster">
      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
    </button>
  </div>

  <div class="mt-4 grid grid-cols-5 gap-1.5">
    {#each PRESETS as preset (preset)}
      <button
        type="button"
        onclick={() => set(preset)}
        aria-pressed={isCurrent(preset)}
        aria-label={preset === 1 ? "1×, normal speed" : `${preset}×`}
        class="h-8 rounded-full text-[13px] font-medium tabular-nums transition-colors
          {isCurrent(preset)
            ? 'bg-accent-500 text-accent-fg'
            : 'bg-warm-800/[0.07] text-warm-800 hover:bg-warm-800/[0.14] dark:bg-white/[0.1] dark:text-white dark:hover:bg-white/[0.18]'}"
      >
        {preset === 1 ? "1.0" : preset === 2 ? "2.0" : preset}
      </button>
    {/each}
    <span class="text-center text-[11px] text-warm-600 dark:text-neutral-400" aria-hidden="true">Normal</span>
  </div>
</div>

<style>
  /* Track filled up to the thumb in the accent colour */
  .speed-slider,
  .speed-slider:hover {
    height: 4px;
  }
  .speed-slider {
    appearance: none;
    -webkit-appearance: none;
    border-radius: 9999px;
    outline: none;
    cursor: pointer;
  }
  /* The theme prefixes are needed to win over the general slider style in app.css */
  :global(html:not(.dark)) .speed-slider {
    background: linear-gradient(to right, var(--color-accent-500) var(--fill), var(--color-warm-300) var(--fill));
  }
  :global(html.dark) .speed-slider {
    background: linear-gradient(to right, var(--color-accent-500) var(--fill), rgb(255 255 255 / 0.18) var(--fill));
  }
  :global(html:not(.dark)) .speed-slider::-webkit-slider-thumb,
  :global(html.dark) .speed-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 16px;
    height: 16px;
    border-radius: 9999px;
    background: var(--color-accent-500);
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
  }
  .speed-slider:focus-visible {
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-accent-500) 35%, transparent);
  }
</style>
