/**
 * A photo lightbox over a grid. The overlay is an ordinary `popover="manual"` (or `<dialog>`) with an `<img>` and an optional caption;
 * these attributes fill it.
 *  - `data-lightbox="<overlay id>"` on a grid tile: a click shows that tile's photo in the overlay (the tile also carries the
 *    `commandfor` / `command="show-popover"` that opens it). The grid is the tile's parent; the tiles are its children that hold an `<img>`.
 *  - `data-lightbox-step="-1|1"` + `data-lightbox-grid="<grid id>"` on a button in the overlay: previous / next tile, wrapping.
 *  - `data-lightbox-caption="<id>"`: the element that gets the photo's alt text.
 * The overlay keeps the current tile number in `data-idx`. A Cloudflare Images URL is swapped to its 1600px variant.
 * While that larger photo loads, the overlay shows the tile's own (already loaded) photo blurred, and carries `data-loading`;
 * the photos either side are fetched ahead so the next step is instant.
 * An element inside the overlay with `data-lightbox-count` gets "3 / 85". While the overlay is open, the arrow keys step and a
 * sideways swipe steps (both press the overlay's own step buttons, so it needs them). Esc closes it like any overlay (overlays.ts).
 */
const FULL = /\/[^/]*$/;
const BLUR = "blur(16px)";
/** Full-size URLs this page has already fetched: they show sharp straight away. */
const loaded = new Set<string>();

function fullUrl(src: HTMLImageElement): { thumb: string; full: string } {
  const thumb = src.currentSrc || src.src;
  return { thumb, full: thumb.includes("imagedelivery.net") ? thumb.replace(FULL, "/w=1600") : thumb };
}

/** Fetch `url` off-screen; `done` runs once it has loaded (or at once when there is no `Image`, or it already has). */
function fetchPhoto(win: (Window & typeof globalThis) | null, url: string, done?: () => void) {
  if (loaded.has(url) || !win?.Image) {
    loaded.add(url);
    done?.();
    return;
  }
  const pre = new win.Image();
  pre.decoding = "async";
  pre.onload = () => {
    loaded.add(url);
    done?.();
  };
  pre.onerror = () => done?.();
  pre.src = url;
}

/** Overlays whose keys and swipe are already wired. */
const wired = new WeakSet<Element>();
const SWIPE = 50;

function isOpen(overlay: Element): boolean {
  try {
    if (overlay.matches(":popover-open")) return true;
  } catch {
    /* no popover support */
  }
  return overlay.hasAttribute("open");
}

/** Arrow keys and a sideways swipe for one overlay: each presses the overlay's own step button. */
function wireOverlay(overlay: Element, win: (Window & typeof globalThis) | null) {
  if (wired.has(overlay) || !win) return;
  wired.add(overlay);
  const stepBy = (d: number) => (overlay.querySelector(`[data-lightbox-step="${d}"]`) as HTMLElement | null)?.click();
  win.document.addEventListener("keydown", (e) => {
    if (!isOpen(overlay)) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      stepBy(e.key === "ArrowRight" ? 1 : -1);
    }
  });
  overlay.addEventListener("pointerdown", (ev) => {
    const down = ev as PointerEvent;
    if (down.button !== 0 || (down.target as Element).closest("button, a")) return;
    const end = (up: PointerEvent) => {
      off();
      const dx = up.clientX - down.clientX;
      if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(up.clientY - down.clientY)) return;
      stepBy(dx < 0 ? 1 : -1);
      // A swipe ends in a click on the overlay, which would close it: swallow that one click (after the step's own).
      const swallow = (c: Event) => {
        c.stopPropagation();
        c.preventDefault();
      };
      win.addEventListener("click", swallow, { capture: true, once: true });
      win.setTimeout(() => win.removeEventListener("click", swallow, { capture: true }), 400);
    };
    const cancel = () => off();
    const off = () => {
      win.removeEventListener("pointerup", end);
      win.removeEventListener("pointercancel", cancel);
      win.removeEventListener("blur", cancel);
    };
    win.addEventListener("pointerup", end);
    win.addEventListener("pointercancel", cancel);
    win.addEventListener("blur", cancel);
  });
}

export function mount(el: Element) {
  const doc = el.ownerDocument;
  const win = doc.defaultView as (Window & typeof globalThis) | null;
  const step = Number(el.getAttribute("data-lightbox-step")) || 0;
  el.addEventListener("click", () => {
    const overlay = doc.getElementById(el.getAttribute("data-lightbox")!);
    const grid = step ? doc.getElementById(el.getAttribute("data-lightbox-grid") || "") : el.parentElement;
    if (!overlay || !grid) return;
    const tiles = [...grid.children].filter((c) => c.querySelector("img"));
    const n = tiles.length;
    if (!n) return;
    const from = step ? parseInt(overlay.getAttribute("data-idx") || "0", 10) : Math.max(0, tiles.findIndex((t) => t === el || t.contains(el)));
    const i = step ? (((from + step) % n) + n) % n : from;
    overlay.setAttribute("data-idx", String(i));
    wireOverlay(overlay, win);
    const count = overlay.querySelector("[data-lightbox-count]");
    if (count) count.textContent = `${i + 1} / ${n}`;
    const src = tiles[i]!.querySelector("img")!;
    const img = overlay.querySelector("img");
    if (img) {
      const { thumb, full } = fullUrl(src);
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
      img.alt = src.alt || "";
      const sharp = () => {
        img.src = full;
        img.style.filter = "";
        overlay.removeAttribute("data-loading");
      };
      if (full === thumb || loaded.has(full)) sharp();
      else {
        img.src = thumb;
        img.style.transition = "filter 0.3s ease";
        img.style.filter = BLUR;
        overlay.setAttribute("data-loading", "");
        // A later step may have moved on before this photo arrives: only the current one sharpens.
        fetchPhoto(win, full, () => {
          if (overlay.getAttribute("data-idx") === String(i)) sharp();
        });
      }
      for (const d of [1, -1]) {
        const near = tiles[(((i + d) % n) + n) % n]!.querySelector("img");
        if (near) fetchPhoto(win, fullUrl(near).full);
      }
    }
    const cap = doc.getElementById(el.getAttribute("data-lightbox-caption") || "");
    if (cap) cap.textContent = src.alt || "";
  });
}
