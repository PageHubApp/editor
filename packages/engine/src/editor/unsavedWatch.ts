/**
 * Notices an edit that stays unsaved while the editor is open. Each dirty file is counted in ticks from the first tick
 * that finds it dirty, and starts over when a save writes it, so continuous editing that keeps saving never reaches the
 * limit. Ticks rather than the clock: a laptop that slept for an hour is not an hour of unsaved work. It follows the
 * files themselves, not the `change` event autosave waits for, so it also sees an edit autosave never heard of.
 */
import type { Editor } from "./createEditor";
import type { Path } from "../state/changes";

/** Why an edit is still unsaved, as `autosave` sees it. */
export const UNSAVED_REASONS = [
  /** A drag or a text composition is in progress (`isBusy`). */
  "gesture",
  /** A save is running. */
  "saving",
  /** A rule refused the file. */
  "blocked",
  /** The file changed somewhere else. */
  "conflict",
  /** Saving stopped after an error that retrying didn't or can't fix. */
  "stopped",
  /** The host paused editing (maintenance). */
  "paused",
  /** Waiting to retry after an error. */
  "backoff",
  /** A save is scheduled and hasn't started. */
  "scheduled",
  /** Nothing is scheduled. */
  "idle",
] as const;

export type UnsavedReason = (typeof UNSAVED_REASONS)[number];

export const UNSAVED_AFTER_MS = 30_000;
const TICK_MS = 5000;

/** Calls `onUnsaved` once, for the first file left unsaved for `UNSAVED_AFTER_MS`. Returns the stop function. */
export function watchUnsaved(editor: Editor, onUnsaved: (path: Path) => void): () => void {
  const ticks = new Map<Path, number>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    offFiles();
    offSaved();
  };
  const tick = () => {
    timer = undefined;
    const dirty = new Set(editor.dirty());
    for (const path of ticks.keys()) if (!dirty.has(path)) ticks.delete(path);
    for (const path of dirty) {
      const n = (ticks.get(path) ?? -1) + 1;
      ticks.set(path, n);
      if (n * TICK_MS < UNSAVED_AFTER_MS) continue;
      stop();
      return onUnsaved(path);
    }
    if (dirty.size) timer = setTimeout(tick, TICK_MS);
  };
  const offFiles = editor.subscribe(
    (s) => s.files,
    () => void (timer ??= setTimeout(tick, 0)),
  );
  const offSaved = editor.on("saved", ({ written }) => written.forEach((path) => ticks.delete(path)));
  return stop;
}
