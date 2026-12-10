/**
 * Hover-to-open for a top-bar dropdown (screen size, the settings gear): `enter` opens at once, `leave` closes after
 * a short grace so the pointer can cross the gap between the button and its menu, and entering either again cancels
 * the close. Put both on the trigger's wrapper and on the menu (it portals out of the wrapper). The trigger's click
 * should only ever open (`enter`): with a mouse the hover has already opened it, so a toggle would shut it again.
 * Escape and an outside click close it through the popover.
 */
import { useEffect, useMemo, useRef } from "react";

/** Grace before a hover menu closes once the pointer has left it. */
export const HOVER_MENU_CLOSE_MS = 180;

export function useHoverMenu(setOpen: (open: boolean) => void, closeMs = HOVER_MENU_CLOSE_MS): { enter(): void; leave(): void } {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const set = useRef(setOpen);
  set.current = setOpen;
  useEffect(() => () => clearTimeout(timer.current), []);
  return useMemo(
    () => ({
      enter() {
        clearTimeout(timer.current);
        set.current(true);
      },
      leave() {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => set.current(false), closeMs);
      },
    }),
    [closeMs],
  );
}
