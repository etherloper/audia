<script lang="ts">
  import { uiState } from "../../state/ui.svelte";
  import { ACCENTS } from "../../utils/accents";
  import { libraryState } from "../../state/library.svelte";
  import { LOOKUP_SOURCES } from "../../utils/bookLookup";
  import { playerState } from "../../state/player.svelte";
  import { getDb } from "../../utils/db";
  import { open } from "@tauri-apps/plugin-dialog";
  import ConfirmDialog from "../shared/ConfirmDialog.svelte";
  import SpeedPicker from "../shared/SpeedPicker.svelte";
  import SegmentedControl from "../shared/SegmentedControl.svelte";
  import SettingRow from "./SettingRow.svelte";
  import DetailsReport from "./DetailsReport.svelte";
  import { onMount } from "svelte";
  import Switch from "../shared/Switch.svelte";
  import { modKey, shiftKey } from "../../utils/platform";
  import { updaterState } from "../../state/updater.svelte";
  import { openWelcome } from "../shared/Welcome.svelte";
  import {
    settingsState,
    SKIP_OPTIONS,
    REWIND_ON_RESUME_OPTIONS,
  } from "../../state/settings.svelte";

  import { applyRestore, createBackup, prepareRestore, type RestorePlan } from "../../state/backup";
  import { invoke } from "@tauri-apps/api/core";
  import { logError } from "../../utils/log";

  function openLogFolder() {
    invoke("open_log_folder").catch((e) => uiState.showToast("Couldn't open the log folder", { detail: String(e), kind: "error" }));
  }

  let backingUp = $state(false);
  let restorePlan = $state<RestorePlan | null>(null);
  let restoring = $state(false);

  async function backUp() {
    backingUp = true;
    try {
      const path = await createBackup();
      if (path) uiState.showToast("Backup saved", { detail: path, durationMs: 8000, kind: "success" });
    } catch (e) {
      logError("Backup failed", e);
      uiState.showToast("Couldn't save the backup", { detail: e instanceof Error ? e.message : String(e), kind: "error" });
    } finally {
      backingUp = false;
    }
  }

  async function chooseBackup() {
    try {
      const plan = await prepareRestore();
      if (!plan) return;
      if (plan.matched === 0 && plan.settingsCount === 0) {
        uiState.showToast("Nothing to restore", { detail: "None of the books in that backup are in your library." });
        return;
      }
      restorePlan = plan;
    } catch (e) {
      uiState.showToast("Couldn't read the backup", { detail: e instanceof Error ? e.message : String(e), durationMs: 8000, kind: "error" });
    }
  }

  function describeRestore(plan: RestorePlan): string {
    const made = new Date(plan.backup.exported_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
    const parts = [`Backup made ${made}.`];
    if (plan.matched > 0) {
      parts.push(
        `${plan.matched} ${plan.matched === 1 ? "book" : "books"} found in your library: their progress and metadata will be replaced with the backup's, and ${plan.bookmarkCount} ${plan.bookmarkCount === 1 ? "bookmark" : "bookmarks"} added where missing.`,
      );
    }
    if (plan.missing > 0) {
      parts.push(`${plan.missing} ${plan.missing === 1 ? "book isn't" : "books aren't"} in your library and will be skipped.`);
    }
    if (plan.settingsCount > 0) parts.push("Your settings will also be restored.");
    parts.push("Playback will stop and the app will reload.");
    return parts.join(" ");
  }

  async function confirmRestore() {
    if (!restorePlan) return;
    const plan = restorePlan;
    restorePlan = null;
    restoring = true;
    try {
      await applyRestore(plan);
      location.reload();
    } catch (e) {
      logError("Restore failed", e);
      restoring = false;
      uiState.showToast("Restore failed partway", { detail: e instanceof Error ? e.message : String(e), durationMs: 10000, kind: "error" });
    }
  }

  const shortcuts = [
    { keys: ["Space"], action: "Play / pause" },
    { keys: ["←", "→"], action: "Skip back / forward" },
    { keys: [shiftKey, "←", "→"], action: "Previous / next chapter" },
    { keys: ["[", "]"], action: "Slower / faster" },
    { keys: ["↑", "↓"], action: "Volume" },
    { keys: ["M"], action: "Mute" },
    { keys: ["B"], action: "Add bookmark" },
    { keys: [modKey, shiftKey, "M"], action: "Mini player" },
    { keys: [modKey, "K"], action: "Quick search" },
  ];

  let clearing = $state(false);
  let showConfirmClearFolder = $state(false);
  let showConfirmClearHistory = $state(false);
  let showConfirmClearLibrary = $state(false);

  async function chooseAudiobookFolder() {
    const selected = await open({
      directory: true,
      multiple: false,
      title: "Select audiobook library folder",
    });
    if (selected) {
      await libraryState.setAudiobookFolder(selected as string);
    }
  }

  async function clearAudiobookFolder() {
    showConfirmClearFolder = false;
    await libraryState.setAudiobookFolder("");
  }

  async function clearListenHistory() {
    showConfirmClearHistory = false;
    clearing = true;
    try {
      const db = await getDb();
      await db.execute("DELETE FROM progress");
      await db.execute("DELETE FROM bookmarks");
      await db.execute("DELETE FROM listening_log");
      uiState.showToast("Listen history and bookmarks cleared", { kind: "success" });
    } catch (e) {
      logError("Clearing listen history failed", e);
      uiState.showToast("Couldn't clear the history", { kind: "error" });
    }
    clearing = false;
  }

  async function clearEntireLibrary() {
    showConfirmClearLibrary = false;
    clearing = true;
    try {
      playerState.clearState();
      const db = await getDb();
      await db.execute("DELETE FROM bookmarks");
      await db.execute("DELETE FROM progress");
      await db.execute("DELETE FROM listening_log");
      await db.execute("DELETE FROM chapters");
      await db.execute("DELETE FROM books");
      await libraryState.loadBooks();
      uiState.showToast("Library cleared", { detail: "You can import your audiobooks again.", kind: "success" });
    } catch (e) {
      logError("Clearing library failed", e);
      uiState.showToast("Couldn't clear the library", { kind: "error" });
    }
    clearing = false;
  }

  let missing = $derived(libraryState.missingDetailsCount);
  let cutOff = $derived(libraryState.cutOffCount);

  const seconds = (options: readonly number[]) => options.map((v) => ({ value: v, label: v === 0 ? "Off" : `${v}s` }));

  const button = "btn-secondary flex h-9 items-center whitespace-nowrap rounded-lg border px-4 text-[13px] font-medium disabled:opacity-50";
  const dangerButton =
    "flex h-9 items-center whitespace-nowrap rounded-lg border border-red-600/25 px-4 text-[13px] font-medium text-red-600 transition-colors hover:bg-red-500/10 disabled:opacity-50 dark:border-red-400/25 dark:text-red-400";
  const heading = "mb-1 text-[18px] font-semibold tracking-tight";

  const SECTIONS = [
    { id: "appearance", label: "Appearance" },
    { id: "playback", label: "Playback" },
    { id: "window", label: "Window" },
    { id: "library", label: "Library" },
    { id: "data", label: "Backup & data" },
    { id: "shortcuts", label: "Shortcuts" },
    { id: "about", label: "About" },
  ] as const;
  type SectionId = (typeof SECTIONS)[number]["id"];

  let scroller: HTMLDivElement | undefined = $state();
  let current = $state<SectionId>("appearance");
  // The last sections are too short to reach the top, so a clicked one stays
  // highlighted until the user scrolls by themselves
  let jumped = false;

  const sectionEl = (id: SectionId) => scroller?.querySelector<HTMLElement>(`#settings-${id}`);

  function goTo(id: SectionId) {
    const el = sectionEl(id);
    if (!scroller || !el) return;
    jumped = true;
    current = id;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({ top: el.offsetTop - SECTION_GAP, behavior: smooth ? "smooth" : "auto" });
  }

  /** Space kept above a section when jumping to it */
  const SECTION_GAP = 24;

  function trackSection() {
    if (!scroller || jumped) return;
    const atEnd = scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
    const line = scroller.scrollTop + 120;
    const reached = SECTIONS.filter((section) => (sectionEl(section.id)?.offsetTop ?? Infinity) <= line);
    current = (atEnd ? SECTIONS[SECTIONS.length - 1] : (reached.at(-1) ?? SECTIONS[0])).id;
  }

  const userScrolls = () => (jumped = false);

  onMount(() => {
    const wanted = uiState.takeSettingsSection();
    const section = SECTIONS.find((s) => s.id === wanted);
    if (section) goTo(section.id);
  });
</script>

{#snippet progress(fraction: number, text: string)}
  <span class="mt-1.5 flex items-center gap-3">
    <span class="h-1 w-48 overflow-hidden rounded-full bg-warm-800/10 dark:bg-white/[0.12]">
      <span class="block h-full rounded-full bg-accent-500 transition-[width] duration-300" style="width: {Math.min(100, fraction * 100)}%"></span>
    </span>
    <span class="tabular-nums">{text}</span>
  </span>
{/snippet}

<div class="flex h-full flex-col">
  <h1 class="shrink-0 px-6 pb-4 pt-6 text-2xl font-bold tracking-tight">Settings</h1>

  <div class="flex min-h-0 flex-1">
    <nav aria-label="Settings sections" class="w-[164px] shrink-0 space-y-0.5 overflow-y-auto pb-6 pl-3 pt-1">
      {#each SECTIONS as section (section.id)}
        <button
          onclick={() => goTo(section.id)}
          aria-current={current === section.id ? "true" : undefined}
          class="flex h-9 w-full items-center rounded-lg px-3 text-left text-[13px] font-medium transition-colors
            {current === section.id
              ? 'bg-warm-800/[0.08] text-warm-900 dark:bg-white/[0.09] dark:text-white'
              : 'text-warm-600 hover:bg-warm-800/[0.04] hover:text-warm-900 dark:text-neutral-400 dark:hover:bg-white/[0.05] dark:hover:text-white'}"
        >
          {section.label}
        </button>
      {/each}
    </nav>

    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <!-- The listeners only note that the user took over scrolling -->
    <div
      bind:this={scroller}
      onscroll={trackSection}
      onwheel={userScrolls}
      onpointerdown={userScrolls}
      onkeydown={userScrolls}
      class="relative min-w-0 flex-1 overflow-y-auto pb-10 pl-8 pr-6 pt-1"
    >
      <div class="max-w-3xl space-y-12">
        <section id="settings-appearance">
          <h2 class={heading}>Appearance</h2>
          <SettingRow title="Theme" hint="Light, dark, or match your computer">
            <SegmentedControl
              label="Theme"
              options={[
                { value: "light", label: "Light", icon: "M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" },
                { value: "dark", label: "Dark", icon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" },
                { value: "system", label: "Match system", icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
              ]}
              value={uiState.theme}
              onchange={(v) => (uiState.theme = v)}
            />
          </SettingRow>
          <SettingRow title="Accent color" hint="Used for playback controls and highlights">
            <div class="flex items-center gap-2.5">
              {#each ACCENTS as preset (preset.id)}
                <button
                  onclick={() => (uiState.accent = preset.id)}
                  title={preset.id === "default" ? "Default (follows theme)" : preset.label}
                  aria-label="{preset.label} accent"
                  aria-pressed={uiState.accent === preset.id}
                  class="flex h-7 w-7 items-center justify-center rounded-full border border-black/10 transition-transform duration-150 hover:scale-110 active:scale-95 dark:border-white/20
                    {preset.id === 'default' ? 'bg-warm-900 dark:bg-white' : ''}
                    {uiState.accent === preset.id ? 'ring-2 ring-warm-800 ring-offset-2 ring-offset-canvas dark:ring-white' : ''}"
                  style={preset.id === "default" ? "" : `background: ${preset.shades[500]}`}
                >
                  {#if uiState.accent === preset.id}
                    <svg class="h-3.5 w-3.5 text-accent-fg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  {/if}
                </button>
              {/each}
            </div>
          </SettingRow>
        </section>
        <section id="settings-playback">
          <h2 class={heading}>Playback</h2>
          <SettingRow title="Default speed" hint="For new books. Each book keeps its own speed.">
            <div class="w-[272px]">
              <SpeedPicker label="Default speed" value={settingsState.defaultSpeed} onchange={(v) => (settingsState.defaultSpeed = v)} />
            </div>
          </SettingRow>
          <SettingRow title="Skip back" hint="Back button and ← key">
            <SegmentedControl label="Skip back" options={seconds(SKIP_OPTIONS)} value={settingsState.skipBackSecs} onchange={(v) => (settingsState.skipBackSecs = v)} />
          </SettingRow>
          <SettingRow title="Skip forward" hint="Forward button and → key">
            <SegmentedControl label="Skip forward" options={seconds(SKIP_OPTIONS)} value={settingsState.skipForwardSecs} onchange={(v) => (settingsState.skipForwardSecs = v)} />
          </SettingRow>
          <SettingRow title="Progress bar shows" hint="You can also click the time left beside the bar">
            <SegmentedControl
              label="Progress bar shows"
              options={[{ value: "chapter", label: "Chapter" }, { value: "book", label: "Whole book" }]}
              value={settingsState.progressScope}
              onchange={(v) => (settingsState.progressScope = v)}
            />
          </SettingRow>
          <SettingRow title="Rewind on resume" hint="Step back a little after a pause, so you don't lose your place">
            <SegmentedControl label="Rewind on resume" options={seconds(REWIND_ON_RESUME_OPTIONS)} value={settingsState.rewindOnResumeSecs} onchange={(v) => (settingsState.rewindOnResumeSecs = v)} />
          </SettingRow>
          <SettingRow title="Voice boost" titleId="voice-boost-label" hint="Evens out the volume so quiet narration is easier to hear">
            <Switch checked={settingsState.voiceBoost} labelledby="voice-boost-label" onchange={(v) => playerState.setVoiceBoost(v)} />
          </SettingRow>
        </section>
        <section id="settings-window">
          <h2 class={heading}>Window</h2>
          <SettingRow
            title="Keep running in the system tray"
            titleId="close-to-tray-label"
            hint={settingsState.closeToTray
              ? "Closing the window hides Audia to the tray and playback continues. Use Quit in the tray menu to exit."
              : "Closing the window quits Audia."}
          >
            <Switch checked={settingsState.closeToTray} labelledby="close-to-tray-label" onchange={(v) => (settingsState.closeToTray = v)} />
          </SettingRow>
        </section>
        <section id="settings-library">
          <h2 class={heading}>Library</h2>
          <SettingRow title="Audiobook folder">
            {#snippet details()}
              {#if libraryState.audiobookFolder}
                <p class="truncate font-medium text-warm-800 dark:text-neutral-200">{libraryState.audiobookFolder}</p>
                <p>Drop books onto the window to copy them here</p>
              {:else}
                Not set. Choose a folder to import your audiobooks automatically.
              {/if}
            {/snippet}
            {#if libraryState.audiobookFolder}
              <button onclick={() => (showConfirmClearFolder = true)} class={button}>Clear</button>
            {/if}
            <button onclick={chooseAudiobookFolder} class={button}>{libraryState.audiobookFolder ? "Change…" : "Choose folder…"}</button>
          </SettingRow>
          <SettingRow title="Find missing covers & descriptions">
            {#snippet details()}
              {#if libraryState.detailsSearch}
                {@const search = libraryState.detailsSearch}
                {@render progress(search.done / search.total, `${search.done} of ${search.total}`)}
              {:else if missing === 0 && cutOff === 0}
                Every book has a cover and a description.
              {:else}
                {#if missing > 0}{missing} {missing === 1 ? "book is" : "books are"} missing a cover or a real description.{/if}
                {#if cutOff > 0}{cutOff} {cutOff === 1 ? "description looks" : "descriptions look"} cut off.{/if}
                Searches {LOOKUP_SOURCES} by title and author, then shows what it found.
              {/if}
            {/snippet}
            {#if libraryState.detailsSearch}
              <button onclick={() => libraryState.cancelDetailsSearch()} class={button}>Stop</button>
            {:else}
              <button onclick={() => libraryState.findMissingDetails()} disabled={missing === 0 && cutOff === 0} class={button}>Find</button>
            {/if}
          </SettingRow>
          {#if libraryState.detailsReport}
            <DetailsReport />
          {/if}
        </section>
        <section id="settings-data">
          <h2 class={heading}>Backup &amp; data</h2>
          <SettingRow title="Back up" hint="Save progress, bookmarks, edits and settings to a file">
            <button onclick={backUp} disabled={backingUp} class={button}>{backingUp ? "Saving…" : "Back up…"}</button>
          </SettingRow>
          <SettingRow title="Restore" hint="Load a backup into this library. You'll see what it will change before anything is applied.">
            <button onclick={chooseBackup} disabled={restoring} class={button}>{restoring ? "Restoring…" : "Restore…"}</button>
          </SettingRow>
          <SettingRow title="Clear listen history" hint="Reset playback progress and delete bookmarks">
            <button onclick={() => (showConfirmClearHistory = true)} disabled={clearing} class={dangerButton}>Clear history…</button>
          </SettingRow>
          <SettingRow title="Clear entire library" hint="Remove every book from Audia. Your audio files aren't touched.">
            <button onclick={() => (showConfirmClearLibrary = true)} disabled={clearing} class={dangerButton}>Clear library…</button>
          </SettingRow>
        </section>
        <section id="settings-shortcuts">
          <h2 class={heading}>Keyboard shortcuts</h2>
          <dl class="mt-2 grid grid-cols-1 gap-x-16 min-[1200px]:grid-cols-2">
            {#each shortcuts as shortcut (shortcut.action)}
              <div class="flex items-center justify-between py-2.5">
                <dt class="text-[14px]">{shortcut.action}</dt>
                <dd class="flex gap-1.5">
                  {#each shortcut.keys as key (key)}
                    <kbd class="flex h-7 min-w-7 items-center justify-center rounded-md bg-warm-800/[0.07] px-2 font-sans text-[12px] font-medium text-warm-800 dark:bg-white/[0.1] dark:text-neutral-200">{key}</kbd>
                  {/each}
                </dd>
              </div>
            {/each}
          </dl>
        </section>
        <section id="settings-about">
          <h2 class={heading}>About</h2>
          <SettingRow title="Audia" hint={updaterState.currentVersion ? `Local audiobook player · Version ${updaterState.currentVersion}` : "Local audiobook player"} />
          <SettingRow title="Updates">
            {#snippet details()}
              {#if updaterState.status === "checking"}
                Checking…
              {:else if updaterState.status === "up-to-date"}
                You're on the latest version.
              {:else if updaterState.status === "available" && updaterState.available}
                <span class="font-medium text-accent-600 dark:text-accent-400">Version {updaterState.available.version} is available.</span>
              {:else if updaterState.status === "downloading"}
                {@const p = updaterState.progress}
                {@render progress(p.total ? p.downloaded / p.total : 0, p.total ? `${Math.round((p.downloaded / p.total) * 100)}%` : "Downloading…")}
              {:else if updaterState.status === "installing"}
                Installing. Audia will restart.
              {:else if updaterState.status === "error"}
                <span class="text-red-600 dark:text-red-400">Couldn't check for updates. Try again later.</span>
              {:else}
                Published on GitHub.
              {/if}
            {/snippet}
            {#if updaterState.status === "available"}
              <button onclick={() => updaterState.installUpdate()} class="btn-accent flex h-9 items-center whitespace-nowrap rounded-lg px-4 text-[13px] font-semibold">Update and restart</button>
            {:else}
              <button
                onclick={() => updaterState.checkForUpdates()}
                disabled={updaterState.status === "checking" || updaterState.status === "downloading" || updaterState.status === "installing"}
                class={button}
              >
                Check for updates
              </button>
            {/if}
          </SettingRow>
          <SettingRow title="Check automatically" titleId="auto-update-label" hint="Look for a new version shortly after Audia starts">
            <Switch checked={updaterState.autoCheck} labelledby="auto-update-label" onchange={(v) => (updaterState.autoCheck = v)} />
          </SettingRow>
          <SettingRow title="Welcome screen" hint="Go through the first-run setup and tips again">
            <button onclick={openWelcome} class={button}>Show welcome</button>
          </SettingRow>
          <SettingRow title="Logs" hint="Help diagnose problems. Include them when reporting a bug.">
            <button onclick={openLogFolder} class={button}>Open log folder</button>
          </SettingRow>
        </section>
      </div>
    </div>
  </div>
</div>

<!-- Confirmation dialogs -->
<ConfirmDialog
  open={showConfirmClearFolder}
  title="Clear audiobook folder?"
  description="This will unlink your audiobook folder and remove all imported books from the library. Your audio files on disk are not touched. Listening progress and bookmarks for those books will be lost."
  confirmLabel="Clear folder"
  danger
  onconfirm={clearAudiobookFolder}
  oncancel={() => (showConfirmClearFolder = false)}
/>

<ConfirmDialog
  open={restorePlan !== null}
  title="Restore from backup?"
  description={restorePlan ? describeRestore(restorePlan) : ""}
  confirmLabel="Restore"
  onconfirm={confirmRestore}
  oncancel={() => (restorePlan = null)}
/>

<ConfirmDialog
  open={showConfirmClearHistory}
  title="Clear listen history?"
  description="This will reset playback progress for every book and delete all bookmarks and listening history. Your books and metadata will be kept."
  confirmLabel="Clear history"
  danger
  onconfirm={clearListenHistory}
  oncancel={() => (showConfirmClearHistory = false)}
/>

<ConfirmDialog
  open={showConfirmClearLibrary}
  title="Clear entire library?"
  description="This will permanently delete all books, chapters, progress, and bookmarks. You'll need to re-import your audiobooks."
  confirmLabel="Clear everything"
  danger
  onconfirm={clearEntireLibrary}
  oncancel={() => (showConfirmClearLibrary = false)}
/>
