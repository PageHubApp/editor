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
