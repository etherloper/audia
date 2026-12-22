<script lang="ts">
  import type { Snippet } from "svelte";

  /** One setting: what it is on the left, its control on the right (or underneath, when there isn't room for both). */
  let {
    title,
    titleId,
    hint,
    details,
    children,
  }: {
    title: string;
    /** For controls labelled by the title (switches) */
    titleId?: string;
    hint?: string;
    /** Shown in place of the hint, for anything more than plain text */
    details?: Snippet;
    children?: Snippet;
  } = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-3.5">
  <div class="min-w-0 flex-1 basis-[180px]">
    <p id={titleId} class="text-[14px] font-medium">{title}</p>
    <div class="mt-0.5 text-[13px] leading-snug text-warm-600 dark:text-neutral-400">
      {#if details}{@render details()}{:else}{hint}{/if}
    </div>
  </div>
  {#if children}
    <div class="flex shrink-0 items-center gap-2">{@render children()}</div>
  {/if}
</div>
