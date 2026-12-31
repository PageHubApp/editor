/**
 * Bring a list item into view on the canvas: click a tab's button, scroll to a slide (questions are always open
 * here). View only: nothing is written. Run again after a repaint: the page's script restarts a moment later and goes
 * back to the first tab, so a tab is clicked until its content shows. Returns the cleanup.
 */
import type { Store } from "@pagehub/engine";
import { editSrcOf } from "@pagehub/engine/canvas";
import { elementsFor } from "../canvas/frameDom";
import { mainCanvasDoc } from "../canvas/overlayPreview";
import type { PartItem } from "./partsModel";
import { isTrack, type StructureList } from "./structure";

const RETRY_MS = 80;
const TRIES = 12;

export function showItem(store: Store, list: StructureList, item: PartItem): (() => void) | undefined {
  const doc = mainCanvasDoc(store);
  const first = item.nodes[0];
  if (!doc || !first?.alive) return;
  const id = first.kind === "element" ? first.attr("data-tab-target") : undefined;
  if (id !== undefined) {
    const src = editSrcOf(first);
    let left = TRIES;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      if (doc.getElementById(id)?.offsetParent) return;
      elementsFor(doc, src)[0]?.click();
      if (--left) timer = setTimeout(open, RETRY_MS);
    };
    // after the first tab's own "open on load"
    timer = setTimeout(open, 0);
    return () => clearTimeout(timer);
  }
  const el = elementsFor(doc, editSrcOf(first))[0];
  if (!el) return;
  if (!isTrack(list.parents[0]!)) return;
  const track = el.parentElement!;
  const [a, b] = [el.getBoundingClientRect(), track.getBoundingClientRect()];
  if (a.left < b.left - 1 || a.right > b.right + 1) track.scrollBy({ left: a.left - b.left });
}
