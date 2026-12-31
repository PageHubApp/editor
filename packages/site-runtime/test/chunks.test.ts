import { readFileSync } from "node:fs";
import { fire, resetDom, tick } from "./setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import * as animate from "../src/chunks/animate.ts";
import * as autoplay from "../src/chunks/autoplay.ts";
import * as cart from "../src/chunks/cart.ts";
import * as form from "../src/chunks/form.ts";
import * as invokers from "../src/chunks/invokers.ts";
import * as show from "../src/chunks/show.ts";
import * as scrollspy from "../src/chunks/scrollspy.ts";
import * as track from "../src/chunks/track.ts";
import { get, set } from "../src/state-store.ts";

const cfg = { chunkBase: "/c/" };
const g = globalThis as any;
const stops: (() => void)[] = [];
afterEach(() => stops.splice(0).forEach((f) => f()));

class FakeIO {
  static all: FakeIO[] = [];
  observed = new Set<Element>();
  constructor(public cb: (e: any[]) => void) {
    FakeIO.all.push(this);
  }
  observe(el: Element) { this.observed.add(el); }
  unobserve(el: Element) { this.observed.delete(el); }
  disconnect() {}
  emit(entries: { target: Element; isIntersecting: boolean; intersectionRatio: number }[]) { this.cb(entries); }
}
const useIO = () => {
  FakeIO.all = [];
  (window as any).IntersectionObserver = FakeIO;
};
const motion = (reduce: boolean) => ((window as any).matchMedia = (q: string) => ({ matches: reduce && q.includes("reduced-motion") }));

describe("animate", () => {
  it("adds the class once when scrolled into view", () => {
    resetDom('<div data-animate="fade-up"></div>');
    useIO();
    motion(false);
    const el = document.querySelector("div")!;
    animate.mount(el);
    assert.ok(!el.classList.contains("animate-css-fade-up"));
    const io = FakeIO.all.at(-1)!;
    io.emit([{ target: el, isIntersecting: true, intersectionRatio: 1 }]);
    assert.ok(el.classList.contains("animate-css-fade-up"));
    assert.ok(el.hasAttribute("data-animated"));
    assert.ok(!io.observed.has(el));
  });
  it("reduced motion: visible, no class", () => {
    resetDom('<div data-animate="fade-up"></div>');
    motion(true);
    const el = document.querySelector("div")!;
    animate.mount(el);
    assert.ok(el.hasAttribute("data-animated"));
    assert.equal(el.className, "");
  });
});

describe("autoplay", () => {
  const setup = () => {
    resetDom('<div data-autoplay="5s"><i></i><i></i><i></i></div>');
    const t = document.querySelector("div") as HTMLElement;
    Object.defineProperties(t, {
      scrollWidth: { value: 300 },
      clientWidth: { value: 100 },
    });
    t.querySelectorAll("i").forEach((i) => Object.defineProperty(i, "offsetWidth", { value: 100 }));
    return t;
  };
  it("advances one item per tick and wraps at the end", () => {
    motion(false);
    mock.timers.enable({ apis: ["setInterval"] });
    try {
      const t = setup();
      autoplay.mount(t);
      mock.timers.tick(5000);
      assert.equal(t.scrollLeft, 100);
      mock.timers.tick(5000);
      assert.equal(t.scrollLeft, 200);
      mock.timers.tick(5000);
      assert.equal(t.scrollLeft, 0);
    } finally {
      mock.timers.reset();
    }
  });
  it("pauses on hover, hidden tab and reduced motion", () => {
    mock.timers.enable({ apis: ["setInterval"] });
    try {
      motion(false);
      const t = setup();
      autoplay.mount(t);
      fire(t, "pointerenter");
      mock.timers.tick(5000);
      assert.equal(t.scrollLeft, 0);
      fire(t, "pointerleave");
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      mock.timers.tick(5000);
      assert.equal(t.scrollLeft, 0);
      Object.defineProperty(document, "hidden", { value: false, configurable: true });
      motion(true);
      mock.timers.tick(5000);
      assert.equal(t.scrollLeft, 0);
      motion(false);
      mock.timers.tick(5000);
      assert.equal(t.scrollLeft, 100);
    } finally {
      mock.timers.reset();
    }
  });
});

describe("scrollspy", () => {
  it("marks the link of the most visible section", () => {
    resetDom('<nav data-scrollspy><a href="#a">A</a><a href="#b">B</a></nav><section id="a"></section><section id="b"></section>');
    useIO();
    scrollspy.mount(document.querySelector("nav")!);
    const io = FakeIO.all.at(-1)!;
    const [a, b] = [document.getElementById("a")!, document.getElementById("b")!];
    io.emit([{ target: a, isIntersecting: true, intersectionRatio: 0.3 }, { target: b, isIntersecting: true, intersectionRatio: 0.7 }]);
    const links = document.querySelectorAll("a");
    assert.equal(links[1]!.getAttribute("aria-current"), "true");
    assert.equal(links[0]!.getAttribute("aria-current"), null);
    io.emit([{ target: b, isIntersecting: false, intersectionRatio: 0 }]);
    assert.equal(links[0]!.getAttribute("aria-current"), "true");
    assert.equal(links[1]!.getAttribute("aria-current"), null);
  });
});

describe("track", () => {
  it("ga4 pushes to dataLayer when gtag is absent, calls gtag when present", () => {
    resetDom('<a data-track="ga4:generate_lead" href="#">x</a><form data-track="ga4:signup"><button></button></form>');
    const w = window as any;
    w.dataLayer = [];
    stops.push(track.init(document, cfg));
    fire(document.querySelector("a")!, "click");
    assert.deepEqual(w.dataLayer, [{ event: "generate_lead" }]);
    w.gtag = mock.fn();
    fire(document.querySelector("form")!, "submit");
    assert.deepEqual(w.gtag.mock.calls[0].arguments, ["event", "signup"]);
  });
  it("unknown provider is a no-op; adapters from config win", () => {
    resetDom('<button data-track="nope:x">a</button><button data-track="mine:y">b</button>');
    const adapter = mock.fn();
    stops.push(track.init(document, { ...cfg, track: { adapters: { mine: adapter } } }));
    const [a, b] = document.querySelectorAll("button");
    fire(a!, "click");
    assert.equal(adapter.mock.callCount(), 0);
    fire(b!, "click");
    assert.equal(adapter.mock.calls[0]!.arguments[0], "y");
  });
});

describe("track purchase", () => {
  const w = window as any;
  const tag = (kind = "", id = "cs_1", value = "64000", cur = "usd") => `<div hidden data-track-purchase="${kind}" data-id="${id}" data-value="${value}" data-currency="${cur}"></div>`;
  const run = () => document.querySelectorAll("[data-track-purchase]").forEach((e) => track.mount(e));
  beforeEach(() => {
    w.localStorage.clear();
    w.gtag = mock.fn();
    w.fbq = mock.fn();
  });
  afterEach(() => {
    delete w.gtag;
    delete w.fbq;
  });

  it("fires gtag purchase and fbq Purchase with the order id, and only once across a reload", () => {
    resetDom(tag());
    run();
    assert.deepEqual(w.gtag.mock.calls[0].arguments, ["event", "purchase", { transaction_id: "cs_1", value: 640, currency: "USD" }]);
    assert.deepEqual(w.fbq.mock.calls[0].arguments, ["track", "Purchase", { value: 640, currency: "USD" }, { eventID: "cs_1" }]);
    assert.equal(w.localStorage.getItem("ph:purchase:cs_1"), "1");
    document.body.innerHTML = tag(); // a reload: new elements, same storage (resetDom would clear it)
    run();
    assert.equal(w.gtag.mock.callCount(), 1);
    assert.equal(w.fbq.mock.callCount(), 1);
  });

  it("does nothing, and remembers nothing, while no tag is loaded; a later load still counts it", () => {
    delete w.gtag;
    delete w.fbq;
    resetDom(tag());
    run();
    assert.equal(w.localStorage.getItem("ph:purchase:cs_1"), null);
    w.gtag = mock.fn();
    run();
    assert.equal(w.gtag.mock.callCount(), 1);
  });

  it("a held request sends generate_lead only: no purchase, no value, no Meta event", () => {
    resetDom(tag("lead"));
    run();
    assert.deepEqual(w.gtag.mock.calls.map((c: any) => c.arguments), [["event", "generate_lead"]]);
    assert.equal(w.fbq.mock.callCount(), 0);
    run();
    assert.equal(w.gtag.mock.callCount(), 1);
  });

  it("converts by the currency's digits: yen is whole, dinar has three decimals", () => {
    resetDom(tag("", "a", "5000", "jpy") + tag("", "b", "5000", "bhd"));
    run();
    assert.equal(w.gtag.mock.calls[0].arguments[2].value, 5000);
    assert.equal(w.gtag.mock.calls[1].arguments[2].value, 5);
  });

  it("sends nothing for a missing id, a bad value or an unknown currency", () => {
    resetDom(tag("", "", "100") + tag("", "x", "abc") + tag("", "y", "100", "zz!"));
    run();
    assert.equal(w.gtag.mock.callCount(), 0);
  });

  it("still sends when storage is blocked, and a throwing tag never breaks the page", () => {
    resetDom(tag());
    const real = Object.getOwnPropertyDescriptor(window, "localStorage")!;
    Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new Error("blocked"); } });
    try {
      w.gtag = mock.fn(() => { throw new Error("tag"); });
      run();
      assert.equal(w.gtag.mock.callCount(), 1);
    } finally {
      Object.defineProperty(window, "localStorage", real);
    }
  });
});

describe("form enhance", () => {
  const html = '<form method="post" action="/f"><input name="a" value="1"><button>go</button><p data-form-state="sending" hidden></p><p data-form-state="sent" hidden></p><p data-form-state="error" hidden></p></form>';
  const shown = () => [...document.querySelectorAll<HTMLElement>("[data-form-state]")].filter((e) => !e.hidden).map((e) => e.getAttribute("data-form-state"));
  it("posts with fetch and shows sent", async () => {
    resetDom(html);
    const calls: any[] = [];
    g.fetch = async (url: string, init: any) => (calls.push([url, init]), { ok: true });
    form.mount(document.querySelector("[data-form-state]")!);
    fire(document.querySelector("form")!, "submit");
    assert.deepEqual(shown(), ["sending"]);
    await tick(5);
    assert.deepEqual(shown(), ["sent"]);
    assert.equal(calls[0][0], "https://example.test/f");
    assert.equal(calls[0][1].method, "POST");
  });
  it("shows error on a failed response or a thrown fetch", async () => {
    resetDom(html);
    g.fetch = async () => ({ ok: false });
    form.mount(document.querySelector("[data-form-state]")!);
    fire(document.querySelector("form")!, "submit");
    await tick(5);
    assert.deepEqual(shown(), ["error"]);
    g.fetch = async () => { throw new Error("offline"); };
    fire(document.querySelector("form")!, "submit");
    await tick(5);
    assert.deepEqual(shown(), ["error"]);
  });
  it("says why a sign-in link didn't work, on the sign-in form only, and clears it from the address", () => {
    const signIn = '<form method="post" action="/api/customer/magic-link"><div data-form-state="idle"><input name="email"><button>go</button></div></form>';
    for (const query of ["?signin=expired", `?next=${encodeURIComponent("/account?signin=expired")}`]) {
      history.replaceState(null, "", `/login${query}`);
      resetDom(signIn);
      form.mount(document.querySelector("[data-form-state]")!);
      assert.match(document.querySelector("[data-form-error]")!.textContent!, /expired or was already used/);
      assert.equal(new URL(location.href).searchParams.get("signin"), null);
    }
    history.replaceState(null, "", "/login?signin=expired");
    resetDom(signIn.replace("/api/customer/magic-link", "/f"));
    form.mount(document.querySelector("[data-form-state]")!);
    assert.equal(document.querySelector("[data-form-error]"), null);
    history.replaceState(null, "", "/");
  });

  it("on error keeps the fields visible with values, shows the authored error as an alert, and resubmits", async () => {
    resetDom('<form method="post" action="/f"><div data-form-state="idle"><input name="a" value="typed"><button>go</button></div><p data-form-state="sending" hidden></p><p data-form-state="sent" hidden></p><p data-form-state="error" hidden>Nope</p></form>');
    g.fetch = async () => ({ ok: false });
    document.querySelectorAll("[data-form-state]").forEach((e) => form.mount(e));
    fire(document.querySelector("form")!, "submit");
    await tick(5);
    assert.deepEqual(shown(), ["idle", "error"]);
    assert.equal(document.querySelector<HTMLInputElement>("input")!.value, "typed");
    const err = document.querySelector<HTMLElement>('[data-form-state="error"]')!;
    assert.equal(err.getAttribute("role"), "alert");
    assert.equal(document.activeElement, err);
    let posts = 0;
    g.fetch = async () => (posts++, { ok: true });
    fire(document.querySelector("form")!, "submit");
    await tick(5);
    assert.equal(posts, 1);
    assert.deepEqual(shown(), ["sent"]);
  });
  it("adds a default alert message when no error slot is authored, and clears it on retry", async () => {
    resetDom('<form method="post" action="/f"><input name="a" value="v"><button>go</button><p data-form-state="sent" hidden></p></form>');
    g.fetch = async () => ({ ok: false });
    form.mount(document.querySelector("[data-form-state]")!);
    fire(document.querySelector("form")!, "submit");
    await tick(5);
    const msg = document.querySelector<HTMLElement>("[data-form-error]")!;
    assert.equal(msg.hidden, false);
    assert.equal(msg.getAttribute("role"), "alert");
    assert.equal(document.querySelector<HTMLInputElement>("input")!.value, "v");
    g.fetch = async () => new Promise(() => {});
    fire(document.querySelector("form")!, "submit");
    assert.equal(msg.hidden, true);
  });
  it("never posts in the editing canvas: the canvas is the dashboard's origin, so a fetch there carries its session", async () => {
    resetDom(html);
    document.documentElement.setAttribute("data-ph-edit", "");
    let posts = 0;
    g.fetch = async () => (posts++, { ok: true });
    form.mount(document.querySelector("[data-form-state]")!);
    fire(document.querySelector("form")!, "submit");
    await tick(5);
    document.documentElement.removeAttribute("data-ph-edit");
    assert.equal(posts, 0);
    assert.deepEqual(shown(), []);
  });
});

describe("invokers", () => {
  it("loads the polyfill only when unsupported", async () => {
    resetDom();
    const load = mock.fn(async () => {});
    const proto = (window as any).HTMLButtonElement.prototype;
    delete proto.commandForElement;
    await invokers.init(document, cfg, load);
    assert.equal(load.mock.callCount(), 1);
    Object.defineProperty(proto, "commandForElement", { value: null, configurable: true });
    await invokers.init(document, cfg, load);
    assert.equal(load.mock.callCount(), 1);
    delete proto.commandForElement;
  });
});

describe("show", () => {
  afterEach(() => localStorage.clear());
  const hidden = (id: string) => document.getElementById(id)!.classList.contains("hidden");

  it("load: opens the target when the localStorage gate passes, stays closed once the key is set", () => {
    resetDom('<div id="b" class="hidden" data-show-on="load" data-show-target="b" data-show-dir="show" data-show-if="!ls:seen"></div>');
    show.mount(document.getElementById("b")!);
    assert.equal(hidden("b"), false);
    resetDom('<div id="b" class="hidden" data-show-on="load" data-show-target="b" data-show-dir="show" data-show-if="!ls:seen"></div>');
    localStorage.setItem("seen", "1");
    show.mount(document.getElementById("b")!);
    assert.equal(hidden("b"), true);
  });

  it("hover: shows on enter, hides on leave", () => {
    resetDom('<a id="t" data-show-on="hover" data-show-target="m" data-show-dir="show"></a><div id="m" class="hidden"></div>');
    show.mount(document.getElementById("t")!);
    fire(document.getElementById("t")!, "pointerenter");
    assert.equal(hidden("m"), false);
    fire(document.getElementById("t")!, "pointerleave");
    assert.equal(hidden("m"), true);
  });

  it("load/hover stay off in the editing canvas", () => {
    resetDom('<div id="b" class="hidden" data-show-on="load" data-show-dir="show"></div>');
    document.documentElement.setAttribute("data-ph-edit", "");
    show.mount(document.getElementById("b")!);
    document.documentElement.removeAttribute("data-ph-edit");
    assert.equal(hidden("b"), true);
  });

  it("tab: click hides the group's panels and shows the target", () => {
    resetDom('<button id="t" data-tab-target="p2" data-tab-of="g"></button><div id="p1" data-tab-group="g"></div><div id="p2" class="hidden" data-tab-group="g"></div>');
    show.mount(document.getElementById("t")!);
    fire(document.getElementById("t")!, "click");
    assert.equal(hidden("p1"), true);
    assert.equal(hidden("p2"), false);
  });

  it("tab: panels without `data-tab-group` swap too, through the group's other tabs; another group is untouched", () => {
    resetDom('<button id="t1" data-tab-target="p1" data-tab-of="g"></button><button id="t2" data-tab-target="p2" data-tab-of="g"></button><button data-tab-target="x" data-tab-of="other"></button><div id="p1"></div><div id="p2" class="hidden"></div><div id="x"></div>');
    for (const id of ["t1", "t2"]) show.mount(document.getElementById(id)!);
    fire(document.getElementById("t2")!, "click");
    assert.deepEqual([hidden("p1"), hidden("p2"), hidden("x")], [true, false, false]);
    fire(document.getElementById("t1")!, "click");
    assert.deepEqual([hidden("p1"), hidden("p2")], [false, true]);
  });

  it("popover drawer: open drops `hidden`, close restores it, and no inline display is ever set (so lg:hidden keeps winning)", () => {
    resetDom('<div id="d" class="hidden ph-drawer lg:hidden" popover="manual"></div>');
    const d = document.getElementById("d")!;
    stops.push(show.init(document));
    const send = (newState: string) => {
      const e = new Event("beforetoggle", { bubbles: true }) as Event & { newState?: string };
      e.newState = newState;
      d.dispatchEvent(e);
    };
    send("open");
    assert.equal(hidden("d"), false, "open: hidden class removed");
    assert.ok(d.classList.contains("lg:hidden"), "responsive class untouched");
    assert.equal(d.style.display, "", "no inline display");
    send("closed");
    assert.equal(hidden("d"), true, "closed: hidden restored");
    assert.equal(d.style.display, "");
    assert.equal(d.hasAttribute("data-ph-was-hidden"), false);
  });

  it("a popover that was never `hidden` is left alone on close", () => {
    resetDom('<div id="d" popover="manual"></div>');
    const d = document.getElementById("d")!;
    stops.push(show.init(document));
    for (const newState of ["open", "closed"]) {
      const e = new Event("beforetoggle", { bubbles: true }) as Event & { newState?: string };
      e.newState = newState;
      d.dispatchEvent(e);
    }
    assert.equal(hidden("d"), false);
  });

  it("site CSS: the drawer/overlay layout rules sit in a layer so a responsive `lg:hidden` utility beats them", () => {
    const css = readFileSync(new URL("../../dev-server/src/site-tailwind.css", import.meta.url), "utf8");
    const unlayered = css.split("\n").filter((l) => /^\.ph-(drawer|overlay)/.test(l));
    assert.deepEqual(unlayered, [], "no top-level .ph-drawer/.ph-overlay display rule");
    assert.match(css, /@layer components \{\s*\.ph-overlay/);
    assert.doesNotMatch(css, /\[popover\]\.hidden:popover-open/);
  });
});
