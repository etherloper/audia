<script lang="ts" generics="T extends string | number">
  /** A row of options where exactly one is chosen. An option with an icon (SVG path) shows that, with its label as the tooltip. */
  let {
    options,
    value,
    onchange,
    label,
  }: {
    options: readonly { value: T; label: string; icon?: string }[];
    value: T;
    onchange: (value: T) => void;
    label: string;
  } = $props();
</script>

<div role="group" aria-label={label} class="flex shrink-0 gap-0.5 rounded-lg bg-warm-800/[0.06] p-1 dark:bg-white/[0.07]">
  {#each options as option (option.value)}
    <button
      type="button"
      onclick={() => onchange(option.value)}
      aria-pressed={value === option.value}
      aria-label={option.icon ? option.label : undefined}
      title={option.icon ? option.label : undefined}
      class="flex h-7 min-w-[42px] items-center justify-center rounded-md px-3 text-[13px] font-medium tabular-nums transition-colors
        {value === option.value
          ? 'bg-white text-warm-900 shadow-sm dark:bg-white/[0.16] dark:text-white'
          : 'text-warm-600 hover:text-warm-900 dark:text-neutral-400 dark:hover:text-white'}"
    >
      {#if option.icon}
        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={option.icon} /></svg>
      {:else}
        {option.label}
      {/if}
    </button>
  {/each}
</div>
