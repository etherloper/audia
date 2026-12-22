<script lang="ts">
  import { playerState } from "../../state/player.svelte";
  import { settingsState } from "../../state/settings.svelte";
  import TransportIcon from "./TransportIcon.svelte";

  let hasPrev = $derived(playerState.currentChapterIndex > 0);
  let hasNext = $derived(
    playerState.currentChapterIndex < playerState.currentChapters.length - 1,
  );

  function prevChapter() {
    // Like Spotify: restart the current chapter first, jump back on a quick second press
    if (playerState.currentTime > 5 || !hasPrev) {
      playerState.seek(0);
    } else {
      playerState.goToChapter(playerState.currentChapterIndex - 1);
    }
  }

  function nextChapter() {
    if (hasNext) {
      playerState.goToChapter(playerState.currentChapterIndex + 1);
    }
  }
</script>

<div class="flex items-center gap-1">
  <button onclick={prevChapter} class="btn-icon h-9 w-9" title="Previous chapter" aria-label="Previous chapter">
    <TransportIcon name="previous" class="h-[18px] w-[18px]" />
  </button>

  <button
    onclick={() => playerState.skipBackward(settingsState.skipBackSecs)}
    class="btn-icon h-9 w-9"
    title="Back {settingsState.skipBackSecs}s"
    aria-label="Back {settingsState.skipBackSecs} seconds"
  >
    <TransportIcon name="back" class="h-5 w-5" />
  </button>

  <!-- Filled, like the book page's Play button -->
  <button
    onclick={() => playerState.togglePlayPause()}
    class="btn-accent mx-2 flex h-10 w-10 items-center justify-center rounded-full hover:scale-105 active:scale-95"
    title={playerState.isPlaying ? "Pause" : "Play"}
    aria-label={playerState.isPlaying ? "Pause" : "Play"}
  >
    <TransportIcon name={playerState.isPlaying ? "pause" : "play"} class="h-5 w-5" />
  </button>

  <button
    onclick={() => playerState.skipForward(settingsState.skipForwardSecs)}
    class="btn-icon h-9 w-9"
    title="Forward {settingsState.skipForwardSecs}s"
    aria-label="Forward {settingsState.skipForwardSecs} seconds"
  >
    <TransportIcon name="forward" class="h-5 w-5" />
  </button>

  <button onclick={nextChapter} disabled={!hasNext} class="btn-icon h-9 w-9" title="Next chapter" aria-label="Next chapter">
    <TransportIcon name="next" class="h-[18px] w-[18px]" />
  </button>
</div>
