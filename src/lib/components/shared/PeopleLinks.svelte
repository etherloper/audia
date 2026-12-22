<script lang="ts">
  import { showBooks } from "../../state/showBooks";

  /** Names separated by commas, each opening that person's books. */
  let { kind, names }: { kind: "author" | "narrator"; names: string[] } = $props();
</script>

{#each names as name, i (name)}<button
    onclick={() => showBooks(kind, name)}
    class="text-left underline-offset-2 hover:text-warm-900 hover:underline dark:hover:text-white"
    title={kind === "author" ? `Books by ${name}` : `Books narrated by ${name}`}>{name}</button>{i < names.length - 1 ? ", " : ""}{/each}
