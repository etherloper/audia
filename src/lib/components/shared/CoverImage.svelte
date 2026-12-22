<script lang="ts">
  import type { HTMLImgAttributes } from "svelte/elements";
  import { coverSrc } from "../../utils/covers";

  /**
   * A cover in a square frame. Nearly square ones fill it; portrait or wide ones
   * (printed books' covers) would lose their title or author that way, so they're
   * shown whole, over a blurred copy of themselves.
   */
  let { cover, alt = "", ...rest }: { cover: string; alt?: string } & Omit<HTMLImgAttributes, "src" | "alt" | "class" | "onload"> = $props();

  /** Up to a fifth may be cropped off before the whole cover is shown instead. */
  const MIN_RATIO = 0.8;

  let src = $derived(coverSrc(cover));
  /** The image found not to fit, so a new cover starts afresh */
  let oddSrc = $state<string | null>(null);
  let whole = $derived(oddSrc !== null && oddSrc === src);

  function measure(e: Event) {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget as HTMLImageElement;
    oddSrc = w > 0 && h > 0 && Math.min(w / h, h / w) < MIN_RATIO ? src : null;
  }
</script>

<span class="relative block h-full w-full overflow-hidden">
  {#if whole}
    <img {src} alt="" aria-hidden="true" draggable="false" class="absolute inset-0 h-full w-full scale-125 object-cover opacity-80 blur-md" />
  {/if}
  <img {src} {alt} {...rest} onload={measure} class="relative h-full w-full {whole ? 'object-contain' : 'object-cover'}" />
</span>
