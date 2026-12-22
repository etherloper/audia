import type { ViewName, ThemeMode } from "../types";
import { ACCENTS, DEFAULT_ACCENT, isAccentId, type AccentId } from "../utils/accents";

export interface ToastAction {
  label: string;
  run: () => void | Promise<void>;
}

export type ToastKind = "info" | "success" | "error";

interface ToastOptions {
  /** A quieter second line: the book's title, a reason, where a file went */
  detail?: string;
  /** The cover of the book it's about, shown instead of an icon */
  cover?: string | null;
  action?: ToastAction;
}

export interface Toast extends ToastOptions {
  message: string;
  kind: ToastKind;
  durationMs: number;
  /** Stays open while pointed at. False when its action really does run out. */
  pausable: boolean;
  /** Changes for every toast, so its countdown restarts even if the text repeats */
  id: number;
}

interface NavEntry {
  view: ViewName;
  bookId: number | null;
}

function createUIState() {
  let theme = $state<ThemeMode>(
    (localStorage.getItem("audia-theme") as ThemeMode) || "dark",
  );
  let accent = $state<AccentId>(
    (() => {
      const stored = localStorage.getItem("audia-accent");
      return isAccentId(stored) ? stored : DEFAULT_ACCENT;
    })(),
  );
  let currentView = $state<ViewName>("home");
  let selectedBookId = $state<number | null>(null);
  let sidebarCollapsed = $state<boolean>(
    localStorage.getItem("audia-sidebar-collapsed") === "true",
  );

  let toast = $state<Toast | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  let toastCount = 0;
  let toastPaused = $state(false);
  /** When the running countdown ends, and what's left of a paused one */
  let toastEndsAt = 0;
  let toastRemaining = 0;

  function closeToast() {
    toast = null;
    toastPaused = false;
    if (toastTimer !== null) clearTimeout(toastTimer);
    toastTimer = null;
  }

  function startToastTimer(ms: number) {
    if (toastTimer !== null) clearTimeout(toastTimer);
    toastEndsAt = Date.now() + ms;
    toastTimer = setTimeout(closeToast, ms);
  }

  let navHistory: NavEntry[] = [];
  let navForward: NavEntry[] = [];
  let navigating = false;

  function pushNav() {
    if (navigating) return;
    navHistory.push({ view: currentView, bookId: selectedBookId });
    navForward = [];
  }

  function applyAccent(id: AccentId) {
    const preset = ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];
    const root = document.documentElement;
    if (preset.id === DEFAULT_ACCENT) {
      // Theme-adaptive default (brown in light, white in dark) lives in the
      // stylesheet — clear the inline overrides so it can take effect.
      for (const shade of [300, 400, 500, 600]) {
        root.style.removeProperty(`--color-accent-${shade}`);
      }
      root.style.removeProperty("--color-accent-fg");
    } else {
      for (const [shade, value] of Object.entries(preset.shades)) {
        root.style.setProperty(`--color-accent-${shade}`, value);
      }
      root.style.setProperty("--color-accent-fg", preset.fg);
    }
  }

  let settingsSection: string | null = null;

  function applyTheme(mode: ThemeMode) {
    const isDark =
      mode === "dark" ||
      (mode === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }

  // Listen for OS theme changes when in system mode
  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => {
      if (theme === "system") applyTheme("system");
    });

  return {
    get theme() {
      return theme;
    },
    set theme(v: ThemeMode) {
      theme = v;
      localStorage.setItem("audia-theme", v);
      applyTheme(v);
    },
    get accent() {
      return accent;
    },
    set accent(v: AccentId) {
      accent = v;
      localStorage.setItem("audia-accent", v);
      applyAccent(v);
    },
    get currentView() {
      return currentView;
    },
    set currentView(v: ViewName) {
      currentView = v;
    },
    get selectedBookId() {
      return selectedBookId;
    },
    set selectedBookId(v: number | null) {
      selectedBookId = v;
    },
    get sidebarCollapsed() {
      return sidebarCollapsed;
    },
    set sidebarCollapsed(v: boolean) {
      sidebarCollapsed = v;
      localStorage.setItem("audia-sidebar-collapsed", String(v));
    },

    get toast() {
      return toast;
    },
    get toastPaused() {
      return toastPaused;
    },
    showToast(message: string, options: ToastOptions & { durationMs?: number; kind?: ToastKind; pausable?: boolean } = {}) {
      const durationMs = options.durationMs ?? (options.action ? 10000 : 5000);
      toast = { ...options, message, kind: options.kind ?? "info", durationMs, pausable: options.pausable ?? true, id: ++toastCount };
      toastPaused = false;
      startToastTimer(durationMs);
    },
    dismissToast() {
      closeToast();
    },
    /** Hold the toast open, while it's pointed at or focused. */
    pauseToast() {
      if (!toast?.pausable || toastPaused || toastTimer === null) return;
      clearTimeout(toastTimer);
      toastTimer = null;
      toastRemaining = Math.max(0, toastEndsAt - Date.now());
      toastPaused = true;
    },
    resumeToast() {
      if (!toast || !toastPaused) return;
      toastPaused = false;
      startToastTimer(toastRemaining);
    },

    navigateToBook(bookId: number) {
      pushNav();
      selectedBookId = bookId;
      currentView = "book";
    },
    navigateToHome() {
      pushNav();
      currentView = "home";
      selectedBookId = null;
    },
    navigateToLibrary() {
      pushNav();
      currentView = "library";
      selectedBookId = null;
    },
    /** Open Settings, optionally at one of its sections. */
    navigateToSettings(section?: string) {
      pushNav();
      settingsSection = section ?? null;
      currentView = "settings";
    },
    /** The section Settings was asked to open at, once. */
    takeSettingsSection(): string | null {
      const section = settingsSection;
      settingsSection = null;
      return section;
    },
    navigateToStats() {
      pushNav();
      currentView = "stats";
    },
    goBack() {
      const entry = navHistory.pop();
      if (!entry) return;
      navForward.push({ view: currentView, bookId: selectedBookId });
      navigating = true;
      currentView = entry.view;
      selectedBookId = entry.bookId;
      navigating = false;
    },
    goForward() {
      const entry = navForward.pop();
      if (!entry) return;
      navHistory.push({ view: currentView, bookId: selectedBookId });
      navigating = true;
      currentView = entry.view;
      selectedBookId = entry.bookId;
      navigating = false;
    },
    get canGoBack() {
      return navHistory.length > 0;
    },
    get canGoForward() {
      return navForward.length > 0;
    },
    toggleSidebar() {
      this.sidebarCollapsed = !sidebarCollapsed;
    },
    toggleTheme() {
      const modes: ThemeMode[] = ["light", "dark", "system"];
      const idx = modes.indexOf(theme);
      this.theme = modes[(idx + 1) % modes.length];
    },
    initTheme() {
      applyTheme(theme);
      applyAccent(accent);
    },
  };
}

export const uiState = createUIState();
