import type { Book } from "../types";
import { isPartFinished } from "../utils/playback";
import { libraryState } from "./library.svelte";
import { playerState } from "./player.svelte";

/**
 * Where you are in a book and what its main button does, shared by Home and the
 * book's page. Live from the player for the book that's loaded, because saved
 * progress lags behind; from saved progress for the others. Use inside $derived.
 */
export function bookPlace(book: Book) {
  const saved = libraryState.progressMap.get(book.id);
  const isLoaded = playerState.currentBookId === book.id;
  const isFinished = !!saved?.finished_at;
  const hasStarted = isLoaded || isPartFinished(saved);
  const rate = isLoaded ? playerState.playbackRate : (saved?.playback_rate ?? 1);
  const audioLeft = isLoaded
    ? playerState.bookRemainingSecs
    : Math.max(0, book.total_duration_secs - (saved?.book_position_secs ?? 0));

  return {
    isLoaded,
    isPlaying: isLoaded && playerState.isPlaying,
    isFinished,
    hasStarted,
    rate,
    chapterIndex: isLoaded ? playerState.currentChapterIndex : (saved?.chapter_index ?? 0),
    percent: isLoaded && !isFinished ? playerState.overallProgressPercent : libraryState.progressFraction(book) * 100,
    /** Real time left, at the speed this book plays at */
    secsLeft: isFinished ? 0 : audioLeft / rate,
    playLabel: hasStarted ? "Resume" : isFinished ? "Listen again" : "Play",
  };
}

/** The main button: play or pause the loaded book, or open this one where you left it. */
export function playOrPause(book: Book): void {
  if (playerState.currentBookId === book.id) playerState.togglePlayPause();
  else playerState.openBook(book.id);
}
