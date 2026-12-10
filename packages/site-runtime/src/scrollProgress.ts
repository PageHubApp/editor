const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1);

/**
 * How far a pinned scene (a `data-scroll-effect` section taller than the screen) has scrolled: 0 when its top reaches the
 * top of the screen, 1 when its bottom reaches the bottom. A scene no taller than the screen reads 0.
 */
export function sceneProgress(section: Element, win: Window): number {
  const r = section.getBoundingClientRect();
  const range = r.height - win.innerHeight;
  return range > 0 ? clamp01(-r.top / range) : 0;
}

/** How far an element has passed through the screen: 0 when its top meets the bottom edge, 1 when its bottom leaves the top. */
export function passProgress(el: Element, win: Window): number {
  const r = el.getBoundingClientRect();
  const span = win.innerHeight + r.height;
  return span > 0 ? clamp01((win.innerHeight - r.top) / span) : 0;
}

/** `p` mapped onto `[from, to]` and clamped: 0 before `from`, 1 after `to`. */
export function within(p: number, from: number, to: number): number {
  return to > from ? clamp01((p - from) / (to - from)) : p >= to ? 1 : 0;
}
