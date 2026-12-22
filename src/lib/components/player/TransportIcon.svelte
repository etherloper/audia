<script lang="ts">
  /** The playback icons, drawn as one set: solid shapes with softly rounded corners. */
  let {
    name,
    class: className = "",
  }: { name: "play" | "pause" | "previous" | "next" | "back" | "forward"; class?: string } = $props();

  // "next" and "forward" are mirror images of "previous" and "back"
  let mirrored = $derived(name === "next" || name === "forward");
</script>

<svg class={className} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#if name === "play"}
    <path d="M8.5 6v12l9.5-6z" />
  {:else if name === "pause"}
    <path fill="none" stroke-width="4" d="M8 6.5v11M16 6.5v11" />
  {:else}
    <g transform={mirrored ? "matrix(-1 0 0 1 24 0)" : undefined}>
      {#if name === "previous" || name === "next"}
        <path fill="none" d="M6 6.5v11" />
        <path d="M17.5 7v10L10.5 12z" />
      {:else}
        <g fill="none">
          <path d="M3.5 12a8.5 8.5 0 1 0 8.5-8.5c-2.4 0-4.7 1-6.4 2.6L3.5 8.2" />
          <path d="M3.5 3.5v4.7h4.7" />
        </g>
      {/if}
    </g>
  {/if}
</svg>
