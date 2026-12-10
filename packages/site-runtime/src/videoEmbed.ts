/** A video address the runtime and importers understand: a YouTube or Vimeo video, or a video file. */
export type VideoSource = { kind: "youtube"; id: string } | { kind: "vimeo"; id: string } | { kind: "file"; url: string };

const YOUTUBE = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|live\/|v\/|watch\?(?:.*&)?v=)|youtu\.be\/)([\w-]{11})/i;
const VIMEO = /vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d+)/i;
const FILE = /^(?:https?:)?\/\/[^\s?#]+\.(?:mp4|webm|ogv|mov|m4v)(?:[?#]|$)|^\/[^\s?#]+\.(?:mp4|webm|ogv|mov|m4v)(?:[?#]|$)/i;

/** A YouTube watch / share / shorts / embed URL, a Vimeo URL, or a video file URL → what it is; anything else → null. */
export function parseVideoUrl(url: string): VideoSource | null {
  const u = url.trim();
  const yt = YOUTUBE.exec(u);
  if (yt) return { kind: "youtube", id: yt[1]! };
  const vm = VIMEO.exec(u);
  if (vm) return { kind: "vimeo", id: vm[1]! };
  return FILE.test(u) ? { kind: "file", url: u } : null;
}

/** A YouTube or Vimeo URL → its player address (YouTube's no-cookie host); anything else → null. */
export function videoEmbedUrl(url: string): string | null {
  const v = parseVideoUrl(url);
  if (v?.kind === "youtube") return `https://www.youtube-nocookie.com/embed/${v.id}`;
  if (v?.kind === "vimeo") return `https://player.vimeo.com/video/${v.id}`;
  return null;
}

/** The player address for a muted, looping, chrome-less background: autoplay, no controls, no related videos. */
export function backgroundEmbedUrl(v: Exclude<VideoSource, { kind: "file" }>): string {
  if (v.kind === "youtube")
    return `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&mute=1&loop=1&playlist=${v.id}&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&playsinline=1&rel=0&enablejsapi=1`;
  return `https://player.vimeo.com/video/${v.id}?background=1&autoplay=1&loop=1&muted=1&dnt=1`;
}
