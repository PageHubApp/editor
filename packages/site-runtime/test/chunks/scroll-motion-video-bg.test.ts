import { resetDom } from "../setup.ts";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import * as scrollMotion from "../../src/chunks/scroll-motion.ts";
import * as videoBg from "../../src/chunks/video-bg.ts";
import { backgroundEmbedUrl, parseVideoUrl, videoEmbedUrl } from "../../src/videoEmbed.ts";
import { FakeIO, motion, q, useIO, w } from "./chunkHarness.ts";

const rect = (el: HTMLElement, top: number, height: number) => {
  el.getBoundingClientRect = () => ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON() {} }) as DOMRect;
};
const frames: (() => void)[] = [];
const flush = () => frames.splice(0).forEach((f) => f());

beforeEach(() => {
  motion(false);
  w.innerHeight = 1000;
  w.requestAnimationFrame = (f: () => void) => frames.push(f);
});

describe("scroll-motion", () => {
  it("outside a scene: 0 entering the screen, 1 once the element reaches the middle", () => {
    resetDom(`<img id=a data-scroll-motion="grow fade">`);
    rect(q("#a"), 1000, 200); // top at the bottom edge
    scrollMotion.mount(q("#a"));
    flush();
    assert.equal(q("#a").style.getPropertyValue("--motion"), "0.0000");
    rect(q("#a"), 700, 200); // passed 300 of 1200 → 0.25 of the pass → half of the default 0-0.5 range
    w.dispatchEvent(new Event("scroll"));
    flush();
    assert.equal(q("#a").style.getPropertyValue("--motion"), "0.5000");
    rect(q("#a"), 0, 200);
    w.dispatchEvent(new Event("scroll"));
    flush();
    assert.equal(q("#a").style.getPropertyValue("--motion"), "1.0000");
  });
  it("inside a scene it follows the scene's progress, over its own data-scroll-range", () => {
    resetDom(`<section id=s data-scroll-effect="timeline"><div><h2 id=h data-scroll-motion="shrink" data-scroll-range="0.5 1"></h2></div></section>`);
    rect(q("#s"), -1000, 3000); // scene progress 0.5
    scrollMotion.mount(q("#h"));
    flush();
    assert.equal(q("#h").style.getPropertyValue("--motion"), "0.0000");
    rect(q("#s"), -1500, 3000); // 0.75 → halfway through 0.5-1
    w.dispatchEvent(new Event("scroll"));
    flush();
    assert.equal(q("#h").style.getPropertyValue("--motion"), "0.5000");
  });
  it("parallax spans the whole pass by default", () => {
    resetDom(`<img id=p data-scroll-motion="parallax">`);
    rect(q("#p"), 400, 200); // passed 600 of 1200
    scrollMotion.mount(q("#p"));
    flush();
    assert.equal(q("#p").style.getPropertyValue("--motion"), "0.5000");
  });
  it("reduced motion: writes nothing, so the CSS shows the settled state", () => {
    motion(true);
    resetDom(`<img id=r data-scroll-motion="grow">`);
    scrollMotion.mount(q("#r"));
    flush();
    assert.equal(q("#r").style.getPropertyValue("--motion"), "");
  });
});

describe("videoEmbed", () => {
  it("reads YouTube, Vimeo and file URLs", () => {
    for (const u of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ?t=3", "https://youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"])
      assert.deepEqual(parseVideoUrl(u), { kind: "youtube", id: "dQw4w9WgXcQ" }, u);
    assert.deepEqual(parseVideoUrl("https://vimeo.com/76979871"), { kind: "vimeo", id: "76979871" });
    assert.deepEqual(parseVideoUrl("https://player.vimeo.com/video/76979871?h=x"), { kind: "vimeo", id: "76979871" });
    assert.deepEqual(parseVideoUrl("https://pub-x.r2.dev/clip.mp4"), { kind: "file", url: "https://pub-x.r2.dev/clip.mp4" });
    assert.equal(parseVideoUrl("https://example.com/page"), null);
    assert.equal(videoEmbedUrl("https://vimeo.com/1"), "https://player.vimeo.com/video/1");
    assert.equal(videoEmbedUrl("https://youtu.be/dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  });
  it("background URLs loop muted without controls", () => {
    const yt = backgroundEmbedUrl({ kind: "youtube", id: "dQw4w9WgXcQ" });
    for (const p of ["autoplay=1", "mute=1", "loop=1", "playlist=dQw4w9WgXcQ", "controls=0", "playsinline=1"]) assert.ok(yt.includes(p), p);
    assert.ok(backgroundEmbedUrl({ kind: "vimeo", id: "1" }).includes("background=1"));
  });
});

describe("video-bg", () => {
  beforeEach(useIO);
  it("loads the player only once the box nears the screen, then pauses it off screen", () => {
    resetDom(`<div id=b data-video-bg="https://youtu.be/dQw4w9WgXcQ"><img alt=""></div>`);
    videoBg.mount(q("#b"));
    assert.equal(q("#b iframe"), null);
    const io = FakeIO.all.at(-1)!;
    io.cb([{ isIntersecting: true, target: q("#b") }]);
    const f = q("#b iframe") as HTMLIFrameElement;
    assert.match(f.src, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?autoplay=1/);
    assert.equal(q("[data-video-bg-layer]").getAttribute("aria-hidden"), "true");
    assert.equal(q("#b").style.position, "relative");
    const sent: string[] = [];
    Object.defineProperty(f, "contentWindow", { value: { postMessage: (m: string) => sent.push(m) } });
    io.cb([{ isIntersecting: false, target: q("#b") }]);
    assert.match(sent[0]!, /pauseVideo/);
  });
  it("a file URL becomes a muted looping <video>", () => {
    resetDom(`<div id=b data-video-bg="/media/clip.mp4"></div>`);
    videoBg.mount(q("#b"));
    FakeIO.all.at(-1)!.cb([{ isIntersecting: true, target: q("#b") }]);
    const v = q("#b video") as HTMLVideoElement;
    assert.ok(v.muted && v.loop && v.hasAttribute("playsinline"));
    assert.ok(v.src.endsWith("/media/clip.mp4"));
  });
  it("reduced motion or data saver: nothing loads, the poster stays", () => {
    motion(true);
    resetDom(`<div id=b data-video-bg="https://vimeo.com/1"></div>`);
    videoBg.mount(q("#b"));
    assert.equal(FakeIO.all.length, 0);
    motion(false);
    Object.defineProperty(w.navigator, "connection", { value: { saveData: true }, configurable: true });
    videoBg.mount(q("#b"));
    assert.equal(FakeIO.all.length, 0);
    Object.defineProperty(w.navigator, "connection", { value: undefined, configurable: true });
  });
});
