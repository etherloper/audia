import { libraryState } from "./library.svelte";
import { uiState } from "./ui.svelte";

/** Open the library showing every book with this genre, tag, author, narrator or series. */
export function showBooks(kind: "genre" | "tag" | "author" | "narrator" | "series", name: string): void {
  libraryState.clearFilters();
  if (kind === "series") {
    // Same as picking a series in quick search
    libraryState.searchQuery = name;
    libraryState.groupBy = "series";
    libraryState.sortBy = "title";
  } else libraryState.tagFilter = { kind, name };
  uiState.navigateToLibrary();
}

/** Open the library showing only books at this stage. */
export function showBooksWithStatus(status: "finished" | "in-progress" | "not-started"): void {
  libraryState.clearFilters();
  libraryState.filterBy = status;
  uiState.navigateToLibrary();
}
