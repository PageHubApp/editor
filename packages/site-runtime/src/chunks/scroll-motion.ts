import { passProgress, sceneProgress, within } from "../scrollProgress";

/**
 * `data-scroll-motion="grow fade"`: the element's motion follows the scroll instead of playing once. This chunk writes
 * `--motion` (0 to 1) on the element; the presets in `animate.css` turn it into scale, translate, rotate, opacity, blur
 * or clip-path, so several presets combine (`grow fade`, `rise blur`).
 *
 * Progress: inside a `data-scroll-effect` scene it is the scene's (the section pins and the element moves while it is
 * pinned); anywhere else it is the element's own pass through the screen. `data-scroll-range="0.2 0.6"` plays the motion
 * over that part of the progress only; the default is the whole scene, or, outside a scene, from entering the screen to
 * reaching its middle (`0 0.5`, so it settles where it is read). `parallax` defaults to the whole pass.
 *
 * Without the runtime, or with reduced motion, `--motion` is unset and the presets show the settled state.
 */
interface Item {
  el: HTMLElement;
  scene: Element | null;
  from: number;
  to: number;
  last: string;
}

const items: Item[] = [];
let win: Window | null = null;
let raf = 0;

function paint() {
  raf = 0;
  for (let i = items.length - 1; i >= 0; i--) if (!items[i]!.el.isConnected) items.splice(i, 1);
  for (const it of items) {
    const p = it.scene ? sceneProgress(it.scene, win!) : passProgress(it.el, win!);
    const v = within(p, it.from, it.to).toFixed(4);
    if (v !== it.last) it.el.style.setProperty("--motion", (it.last = v));
  }
}
const schedule = () => {
  raf ||= win!.requestAnimationFrame(paint);
};

function range(el: Element, inScene: boolean): [number, number] {
  const nums = (el.getAttribute("data-scroll-range") ?? "").trim().split(/\s+/).map(Number);
  if (nums.length === 2 && nums.every((n) => !isNaN(n))) return [nums[0]!, nums[1]!];
  return inScene || /\bparallax\b/.test(el.getAttribute("data-scroll-motion") ?? "") ? [0, 1] : [0, 0.5];
}

export function mount(el: Element) {
  const node = el as HTMLElement;
  const w = node.ownerDocument.defaultView!;
  if (w.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  if (win !== w) {
    win = w;
    w.addEventListener("scroll", schedule, { passive: true });
    w.addEventListener("resize", schedule);
  }
  const scene = node.parentElement?.closest("[data-scroll-effect]") ?? null;
  const [from, to] = range(node, !!scene);
  items.push({ el: node, scene, from, to, last: "" });
  schedule();
}
