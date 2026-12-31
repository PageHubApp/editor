/**
 * One press on a tile or block card adds it, once. A press that became a drag is the drag's
 * (`useInsertDrag`), and a press on a control inside the card is that control's. People also
 * double-click out of habit: the first click adds and the Add panel closes, so the second would
 * land on whatever is now under the pointer. It is swallowed, and only at that spot.
 */
import type { MouseEvent as ReactMouseEvent } from "react";

export const SECOND_CLICK_MS = 500;
const SECOND_CLICK_SLOP = 8;
const PRESS_EVENTS = ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick"] as const;

/** On a phone the sidebar lies over the canvas (and the notice under it) instead of beside it. */
export const sidebarCoversCanvas = (): boolean => typeof document !== "undefined" && !!document.querySelector('[data-sidebar-layout="overlay"]');

function swallowSecondClick(x: number, y: number): void {
  // The canvas is a frame of its own, so a tap that reaches it can't be swallowed here: it is kept out of reach meanwhile.
  const frame = sidebarCoversCanvas() ? document.querySelector<HTMLElement>("[data-canvas-frame]") : null;
  if (frame) frame.style.pointerEvents = "none";
  const swallow = (e: Event) => {
    const m = e as MouseEvent;
    if (Math.hypot(m.clientX - x, m.clientY - y) > SECOND_CLICK_SLOP) return;
    e.preventDefault();
    e.stopPropagation();
  };
  for (const n of PRESS_EVENTS) window.addEventListener(n, swallow, true);
  setTimeout(() => {
    for (const n of PRESS_EVENTS) window.removeEventListener(n, swallow, true);
    if (frame) frame.style.pointerEvents = "";
  }, SECOND_CLICK_MS);
}

/** The `onClick` of a tile or card. `dragged`: the press turned into a drag. */
export function clickToAdd(e: ReactMouseEvent, dragged: boolean, add: () => void): void {
  const pointer = e.detail > 0; // 0: a click made by assistive tech or a script, with no press behind it
  if (pointer && (dragged || e.detail > 1)) return;
  const control = (e.target as Element).closest("button, a, input, select, textarea, label");
  if (control && control !== e.currentTarget && e.currentTarget.contains(control)) return;
  if (pointer) swallowSecondClick(e.clientX, e.clientY);
  add();
}
