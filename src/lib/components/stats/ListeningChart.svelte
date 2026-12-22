<script lang="ts">
  import { axisTicks, dayKey, lastNDays } from "../../utils/listening";
  import { formatHoursMinutes } from "../../utils/format";
  import SegmentedControl from "../shared/SegmentedControl.svelte";

  /** Listening time per day as columns, for the last week or month. */
  let { secondsByDay }: { secondsByDay: Map<string, number> } = $props();

  let range = $state<7 | 30>(7);
  let hovered = $state<number | null>(null);

  const today = new Date();
  const todayKey = dayKey(today);

  let days = $derived(
    lastNDays(range, today).map((date) => {
      const key = dayKey(date);
      return { date, key, secs: secondsByDay.get(key) ?? 0 };
    }),
  );
  let total = $derived(days.reduce((sum, d) => sum + d.secs, 0));
  let ticks = $derived(axisTicks(Math.max(...days.map((d) => d.secs))));
  let axisMax = $derived(ticks[ticks.length - 1]);

  const weekday = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short" });
  const fullDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  // 30-day view: label every 5th day so labels don't collide
  const showLabel = (i: number) => range === 7 || (range - 1 - i) % 5 === 0;
</script>

<div class="flex items-center justify-between gap-6">
  <h2 class="text-[18px] font-semibold tracking-tight">Listening time</h2>
  <SegmentedControl label="Range" options={[{ value: 7, label: "7 days" }, { value: 30, label: "30 days" }]} value={range} onchange={(v) => (range = v)} />
</div>
<p class="mt-1 text-[13px] text-warm-600 dark:text-neutral-400">
  {#if total > 0}
    {formatHoursMinutes(total)} in the last {range} days, {formatHoursMinutes(total / range)} a day on average
  {:else}
    Nothing in the last {range} days
  {/if}
</p>

<!-- One series, so no legend: the heading names it. The table below is the same data for screen readers. -->
<div class="mt-7 flex gap-3" aria-hidden="true">
  <div class="relative h-[200px] w-11 shrink-0">
    {#each ticks as tick (tick)}
      <span class="absolute right-0 translate-y-1/2 whitespace-nowrap text-[12px] leading-none tabular-nums text-warm-600 dark:text-neutral-400" style="bottom: {(tick / axisMax) * 100}%">
        {tick === 0 ? "0" : formatHoursMinutes(tick)}
      </span>
    {/each}
  </div>
  <div class="min-w-0 flex-1">
    <div class="relative h-[200px]">
      {#each ticks as tick (tick)}
        <div class="absolute inset-x-0 h-px {tick === 0 ? 'bg-warm-800/20 dark:bg-white/20' : 'bg-warm-800/[0.07] dark:bg-white/[0.07]'}" style="bottom: {(tick / axisMax) * 100}%"></div>
      {/each}
      <div class="absolute inset-0 flex items-end">
        {#each days as d, i (d.key)}
          {@const pct = (d.secs / axisMax) * 100}
          <!-- The whole slot is the hover target, not just the (maybe tiny) bar -->
          <div class="relative flex h-full flex-1 items-end justify-center px-px" onmouseenter={() => (hovered = i)} onmouseleave={() => (hovered = null)} role="presentation">
            {#if d.secs > 0}
              <div
                class="w-full max-w-6 rounded-t bg-accent-600 transition-opacity dark:bg-accent-500 {hovered !== null && hovered !== i ? 'opacity-40' : ''}"
                style="height: max({pct}%, 3px)"
              ></div>
            {/if}
            {#if hovered === i}
              <div
                class="tooltip-surface pointer-events-none absolute z-10 whitespace-nowrap rounded-md px-2 py-1 text-[12px]"
                style="bottom: min(calc({pct}% + 6px), calc(100% - 14px)); {i < days.length / 2 ? 'left: 0' : 'right: 0'}"
              >
                <span class="font-semibold">{formatHoursMinutes(d.secs)}</span> · {fullDate(d.date)}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </div>
    <div class="mt-2 flex">
      {#each days as d, i (d.key)}
        <span class="flex min-w-0 flex-1 justify-center whitespace-nowrap text-[12px] {d.key === todayKey ? 'font-semibold text-warm-900 dark:text-white' : 'text-warm-600 dark:text-neutral-400'}">
          {showLabel(i) ? (range === 7 ? weekday(d.date) : d.date.getDate()) : ""}
        </span>
      {/each}
    </div>
  </div>
</div>

<!-- Hidden by a wrapper: a table itself keeps its full height, which would add blank space to the page -->
<div class="sr-only">
<table>
  <caption>Listening time per day, last {range} days</caption>
  <thead><tr><th>Day</th><th>Time listened</th></tr></thead>
  <tbody>
    {#each days as d (d.key)}
      <tr><td>{fullDate(d.date)}</td><td>{formatHoursMinutes(d.secs)}</td></tr>
    {/each}
  </tbody>
</table>
</div>
