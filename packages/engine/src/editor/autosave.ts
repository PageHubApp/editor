/**
 * Autosave: save dirty files shortly after edits stop, without ever fighting the person or the server.
 *
 * - Timing: `idleMs` after the editor's own debounced `change` (so about 1.5 s after the last edit), and at most
 *   `maxWaitMs` after the first unsaved edit during continuous work. Saves never start closer than `minGapMs` apart
 *   (the host's files route allows 30 per minute per user; the defaults stay at 15 a minute at the very worst).
 * - Waits (never drops) while `isBusy()` says a gesture is in flight (a drag, an IME composition).
 * - A file a rule blocked is not tried again until its text changes. A conflict stops autosave until it is settled
 *   (`resolveConflict` saves by itself). A failure that retrying can't fix (`format_changed`, `not-found`) stops it for
 *   good; `forbidden` / `too-large` wait for the next edit; `network` / `unknown` back off (3 s doubling to 60 s,
 *   at least 30 s after a 429) and give up after `MAX_FAILURES` until the next edit; `maintenance` is a pause, polled
 *   every `pausedRetryMs` until the host lifts it.
 * - Every save counts, whoever started it (this schedule, a flush, Cmd+S, the host): the editor's `saving` / `saved` /
 *   `saveFailed` events move the state above, so a save that failed is retried wherever it came from.
 * - `flush()` is for leaving (navigating, hiding the tab, unmounting): it saves now, ignoring the gap, backoff and gestures.
 * - An edit still unsaved after 30 seconds is announced once as the editor's `unsaved` event, with the reason.
 */
import { watchUnsaved, type UnsavedReason } from "./unsavedWatch";
import { isStorageError } from "../storage/storageError";
import type { Editor, SaveResult } from "./createEditor";
import type { Path } from "../state/changes";

export interface AutosaveOptions {
  /** Quiet time after the editor's `change` event. Default 1000. */
  idleMs?: number;
  /** Longest an unsaved edit waits during continuous work. Default 10000. */
  maxWaitMs?: number;
  /** Shortest time between two save starts. Default 4000. */
  minGapMs?: number;
  /** How often to retry while the host has paused editing (maintenance). Default 20000. */
  pausedRetryMs?: number;
  /** True while a gesture is in flight: saving waits. */
  isBusy?: () => boolean;
  /** Called before a flush so buffered edits (typed text) reach the files first. */
  beforeFlush?: () => void;
}

export interface Autosave {
  /** Save now (leaving the page); resolves when the write settled. Never throws. */
  flush(): Promise<SaveResult | null>;
  /** Save soon, as fast as the gap and backoff allow (the window lost focus). */
  nudge(): void;
  /**
   * Edits that would be lost by leaving now: autosave can't or won't write them (conflict, rule errors, repeated failure,
   * stopped), they wait behind a running save, or the storage can't finish the save once the page is gone.
   */
  unsaveable(): boolean;
  stop(): void;
}

const MAX_FAILURES = 6;
const PERMANENT = new Set(["format_changed", "not-found"]);
const UNTIL_NEXT_EDIT = new Set(["forbidden", "too-large", "conflict"]);

export function autosave(editor: Editor, opts: AutosaveOptions = {}): Autosave {
  const idleMs = opts.idleMs ?? 1000;
  const maxWaitMs = opts.maxWaitMs ?? 10_000;
  const minGapMs = opts.minGapMs ?? 4000;
  const pausedRetryMs = opts.pausedRetryMs ?? 20_000;
  if (editor.role === "viewer") return { flush: async () => null, nudge() {}, unsaveable: () => false, stop() {} };

  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let firstDirtyAt: number | null = null;
  let lastStart = -Infinity;
  let notBefore = 0; // backoff
  let failures = 0;
  let halted: "permanent" | "edit" | null = null;
  let paused = false;
  const blocked = new Map<Path, string>(); // path → the text a rule refused
  let sending = new Map<Path, string>(); // path → the text the latest save started with

  const now = () => Date.now();
  const eligible = (): Path[] => editor.dirty().filter((p) => blocked.get(p) !== editor.state.files.get(p));

  function unschedule(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  function plan(immediate = false): void {
    unschedule();
    if (stopped || halted === "permanent" || editor.conflicts.size) return;
    const paths = eligible();
    if (!paths.length) {
      firstDirtyAt = null;
      return;
    }
    if (failures >= MAX_FAILURES && !paused) return;
    firstDirtyAt ??= now();
    const wait = immediate ? 0 : Math.max(0, Math.min(idleMs, firstDirtyAt + maxWaitMs - now()));
    const delay = Math.max(wait, lastStart + minGapMs - now(), notBefore - now());
    timer = setTimeout(run, delay);
  }

  function run(): void {
    timer = undefined;
    if (stopped) return;
    if (editor.saving || opts.isBusy?.()) {
      timer = setTimeout(run, 300);
      return;
    }
    void attempt();
  }

  /** Save what is eligible; the outcome is handled by the event listeners below. */
  async function attempt(): Promise<SaveResult | null> {
    const paths = eligible();
    if (!paths.length) return null;
    try {
      return await editor.save({ paths });
    } catch {
      return null;
    }
  }

  function failed(e: unknown): void {
    failures++;
    const code = isStorageError(e) ? e.code : "unknown";
    if (PERMANENT.has(code)) halted = "permanent";
    else if (UNTIL_NEXT_EDIT.has(code)) halted = "edit";
    else if (code === "maintenance") {
      paused = true;
      notBefore = now() + pausedRetryMs;
    } else notBefore = now() + Math.max(Math.min(3000 * 2 ** (failures - 1), 60_000), isStorageError(e) && e.status === 429 ? 30_000 : 0);
  }

  function answered(): void {
    failures = 0;
    notBefore = 0;
    paused = false;
    halted = null;
  }

  const isBlocked = (path: Path) => blocked.has(path) && blocked.get(path) === editor.state.files.get(path);

  function reason(path: Path): UnsavedReason {
    if (editor.conflicts.size) return "conflict";
    if (isBlocked(path)) return "blocked";
    if (paused) return "paused";
    if (halted !== null || failures >= MAX_FAILURES) return "stopped";
    if (editor.saving) return "saving";
    if (opts.isBusy?.()) return "gesture";
    if (failures) return "backoff";
    return timer === undefined ? "idle" : "scheduled";
  }

  const offChange = editor.on("change", () => {
    if (halted === "edit") halted = null;
    if (failures >= MAX_FAILURES) failures = 0;
    plan();
  });
  const offSaving = editor.on("saving", ({ paths }) => {
    lastStart = now();
    firstDirtyAt = null;
    sending = new Map(paths.map((p) => [p, editor.state.files.get(p)!]));
  });
  const offSaved = editor.on("saved", ({ written }) => {
    answered();
    for (const p of written) blocked.delete(p);
    plan();
  });
  const offFailed = editor.on("saveFailed", (e) => {
    if (e.error) failed(e.error);
    else answered();
    for (const b of e.blocked) blocked.set(b.path, sending.get(b.path) ?? "");
    plan();
  });
  const unwatch = watchUnsaved(editor, (path) => editor.reportUnsaved(reason(path)));

  return {
    async flush() {
      unschedule();
      if (stopped) return null;
      opts.beforeFlush?.();
      if (editor.conflicts.size) return null;
      return attempt();
    },
    nudge: () => plan(true),
    unsaveable() {
      const dirty = editor.dirty();
      if (!dirty.length) return false;
      if (editor.conflicts.size || halted !== null || paused || failures > 0 || dirty.some(isBlocked)) return true;
      if (editor.saving && dirty.some((p) => sending.get(p) !== editor.state.files.get(p))) return true;
      return editor.storage.savesOnLeave?.(dirty.map((path) => ({ path, text: editor.state.files.get(path)! }))) === false;
    },
    stop() {
      stopped = true;
      unschedule();
      unwatch();
      offChange();
      offSaving();
      offSaved();
      offFailed();
    },
  };
}
