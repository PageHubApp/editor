import { backgroundEmbedUrl, parseVideoUrl } from "../videoEmbed";

/**
 * `data-video-bg="<YouTube, Vimeo or video file URL>"` on a box: a muted, looping video fills it, cropped to cover like
 * `object-cover`. Put the poster image inside the box (it is what shows first, and stays if the video never plays) and
 * the content above it with `relative z-10`.
 *
 * The video loads only when the box comes near the screen, fades in once it is playing, and pauses while the box is off
 * screen. With reduced motion or the browser's data saver on, nothing loads and the poster stays.
 * `data-video-ratio="9/16"` is the video's shape (default 16/9), used to crop it.
 */
const PLAY_DELAY_MS = 900; // YouTube shows its title card for a moment after load: keep the poster until it's gone.
const OVERSCAN = 160;

function ratio(el: Element): number {
  const [w, h] = (el.getAttribute("data-video-ratio") ?? "16/9").split(/[/:x]/).map(Number);
  return w && h ? w / h : 16 / 9;
}

export function mount(el: Element) {
  const box = el as HTMLElement;
  const doc = box.ownerDocument;
  const win = doc.defaultView!;
  const nav = win.navigator as Navigator & { connection?: { saveData?: boolean } };
  if (win.matchMedia?.("(prefers-reduced-motion: reduce)").matches || nav.connection?.saveData) return;
  const source = parseVideoUrl(box.getAttribute("data-video-bg") ?? "");
  if (!source) return;
  if (["", "static"].includes(win.getComputedStyle(box).position)) box.style.position = "relative";
  box.style.overflow = "hidden";

  const r = ratio(box);
  const layer = doc.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.setAttribute("data-video-bg-layer", "");
  layer.style.cssText = "position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none;container-type:size;opacity:0;transition:opacity .8s ease";
  // Cover the box. A player gets OVERSCAN px more height (and the width that keeps its shape) so the title bar YouTube
  // draws over the top edge, and the logo at the bottom, are cropped off.
  const extra = source.kind === "file" ? 0 : OVERSCAN;
  const fit = `position:absolute;top:50%;left:50%;translate:-50% -50%;border:0;width:max(100cqw,calc((100cqh + ${extra}px) * ${r.toFixed(4)}));height:max(calc(100cqh + ${extra}px),calc(100cqw / ${r.toFixed(4)}))`;

  let media: HTMLIFrameElement | HTMLVideoElement;
  if (source.kind === "file") {
    const v = doc.createElement("video");
    Object.assign(v, { muted: true, loop: true, autoplay: true, playsInline: true, preload: "auto" });
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    v.style.cssText = fit + ";object-fit:cover";
    v.addEventListener("playing", () => (layer.style.opacity = "1"), { once: true });
    media = v;
  } else {
    const f = doc.createElement("iframe");
    f.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
    f.setAttribute("tabindex", "-1");
    f.style.cssText = fit;
    f.addEventListener("load", () => win.setTimeout(() => (layer.style.opacity = "1"), PLAY_DELAY_MS), { once: true });
    media = f;
  }
  layer.append(media);

  const command = (play: boolean) => {
    if (media instanceof win.HTMLVideoElement) return void (play ? media.play().catch(() => {}) : media.pause());
    const msg = source.kind === "youtube" ? { event: "command", func: play ? "playVideo" : "pauseVideo", args: [] } : { method: play ? "play" : "pause" };
    media.contentWindow?.postMessage(JSON.stringify(msg), "*");
  };

  let started = false;
  const start = () => {
    started = true;
    media.src = source.kind === "file" ? source.url : backgroundEmbedUrl(source);
    box.append(layer); // z-index 0: over the poster, under `relative z-10` content.
  };
  if (!("IntersectionObserver" in win)) return start();
  new win.IntersectionObserver(
    ([e]) => {
      if (!e) return;
      if (e.isIntersecting && !started) start();
      else if (started) command(e.isIntersecting);
    },
    { rootMargin: "200px" },
  ).observe(box);
}
