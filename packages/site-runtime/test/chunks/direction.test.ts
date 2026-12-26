import { fire, resetDom } from "../setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import * as actions from "../../src/chunks/actions.ts";
import * as autoplay from "../../src/chunks/autoplay.ts";
import * as carousel from "../../src/chunks/carousel.ts";
import * as overflow from "../../src/chunks/overflow.ts";
import { cfg, motion, q } from "./chunkHarness.ts";

const def = (el: Element, props: Record<string, unknown>) => Object.entries(props).forEach(([k, value]) => Object.defineProperty(el, k, { value, configurable: true, writable: true }));
/** Three 100px slides in a 100px right-to-left track: the first at the right, `scrollLeft` 0, -100, -200. */
const slides = () => [...document.querySelectorAll("#t > i")].forEach((s, i) => def(s, { offsetLeft: -i * 100, offsetWidth: 100 }));
const RTL = 'id=t style="direction:rtl"';

describe("right-to-left tracks", () => {
  beforeEach(() => motion(false));
  afterEach(() => mock.timers.reset());

  it("carousel: next goes toward negative scrollLeft and the dots follow", () => {
    resetDom(`<div ${RTL} data-carousel="dots arrows"><i></i><i></i><i></i></div>`);
    slides();
    def(q("#t"), { offsetWidth: 100 });
    const to = mock.fn();
    (q("#t") as any).scrollTo = to;
    carousel.mount(q("#t"));
    fire(q("[data-carousel-next]"), "click");
    assert.equal(to.mock.calls[0]!.arguments[0].left, -100);
    q("#t").scrollLeft = -200;
    fire(q("#t"), "scroll");
    assert.equal(document.querySelectorAll("[data-carousel-dot]")[2]!.getAttribute("aria-current"), "true");
  });

  it("autoplay steps to the last slide, then back to the first", () => {
    mock.timers.enable({ apis: ["setInterval"] });
    resetDom(`<div ${RTL} data-autoplay="1s"><i></i><i></i><i></i></div>`);
    slides();
    const seen: number[] = [];
    let at = 0;
    Object.defineProperty(q("#t"), "scrollLeft", { get: () => at, set: (v) => seen.push((at = v)) });
    def(q("#t"), { clientWidth: 100, scrollWidth: 300 });
    autoplay.mount(q("#t"));
    mock.timers.tick(3000);
    assert.deepEqual(seen, [-100, -200, 0]);
  });

  it("wheel-horizontal and data-scroll-by move toward the end", () => {
    resetDom(`<div ${RTL} data-wheel-horizontal></div><button id=b data-scroll-by="t"></button>`);
    const t = q("#t");
    def(t, { scrollWidth: 1000, clientWidth: 200 });
    let at = 0;
    Object.defineProperty(t, "scrollLeft", { get: () => at, set: (v) => (at = v) });
    overflow.mount(t);
    t.dispatchEvent(Object.assign(new Event("wheel", { cancelable: true, bubbles: true }), { deltaY: 50, deltaX: 0 }));
    assert.equal(at, -50);
    const by = mock.fn();
    (t as any).scrollBy = by;
    (actions as any).mount(q("#b"), cfg);
    fire(q("#b"), "click");
    assert.equal(by.mock.calls[0]!.arguments[0].left, -200);
  });
});
