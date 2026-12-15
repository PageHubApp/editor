import { fire, resetDom, tick } from "../setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import * as cart from "../../src/chunks/cart.ts";
import { set } from "../../src/state-store.ts";
import { q } from "./chunkHarness.ts";

/** `cartApi`: the page's cart for the commerce tools, the same lines and the same checkout request as its buttons. */
const stops: (() => void)[] = [];
afterEach(() => stops.splice(0).forEach((f) => f()));
beforeEach(() => ["cart:count", "cart:total", "cart:items-json", "cart:open", "cart:error", "cart:promo"].forEach((k) => set(k, undefined)));

const ROW = { id: "a1", title: "Fern kit", image: "/i.png", price: { amount: 4500, formatted: "$45.00", currency: "usd" }, metadata: { priceId: "price_fern" } };
const CFG = { chunkBase: "/c/", cart: { key: "ph-cart-s1", api: "/api/stripe/storefront-checkout", body: { pageId: "s1" } } }; // names-check:allow

function stubLocation() {
  const assign = mock.fn();
  Object.defineProperty(window, "location", { value: { assign, origin: "http://x", pathname: "/shop", href: "http://x/shop", search: "" }, configurable: true });
  return assign;
}
function stubFetch() {
  const posts: any[] = [];
  globalThis.fetch = (async (url: string, init: any) => (posts.push([url, JSON.parse(init.body)]), { json: async () => ({ url: "https://checkout.stripe.test/s" }) })) as any;
  return posts;
}

describe("cartApi", () => {
  it("is null before init, and after the cart stops", () => {
    resetDom("<span data-cart-count>0</span>");
    assert.equal(cart.cartApi(document), null);
    const stop = cart.init(document, CFG);
    assert.ok(cart.cartApi(document));
    stop();
    assert.equal(cart.cartApi(document), null);
  });

  it("a second init on the same page is a no-op: one cart", async () => {
    resetDom("<span data-cart-count>0</span>");
    stops.push(cart.init(document, CFG));
    const api = cart.cartApi(document)!;
    stops.push(cart.init(document, CFG));
    assert.equal(cart.cartApi(document), api);
  });

  it("add and get go through the same cart: [data-cart-count] and the stored lines follow", async () => {
    resetDom("<span data-cart-count>0</span>");
    stops.push(cart.init(document, CFG));
    const api = cart.cartApi(document)!;
    const now = await api.add(cart.toCartLine(ROW, 2)!);
    assert.equal(now.count, 2);
    assert.equal(q("[data-cart-count]").textContent, "2");
    assert.equal((await api.get()).total, "$90.00");
    assert.equal(JSON.parse(localStorage.getItem("ph-cart-s1")!)[0].priceId, "price_fern");
  });

  it("checkout posts the same body as the checkout button, answers the url and never navigates itself", async () => {
    const assign = stubLocation();
    const real = globalThis.fetch;
    const posts = stubFetch();
    try {
      resetDom(`<button data-cart="add" data-cart-item='${JSON.stringify(ROW)}'>add</button><button data-cart="checkout">go</button>`);
      stops.push(cart.init(document, CFG));
      await tick(5);
      fire(document.querySelectorAll("button")[0]!, "click");
      await tick(5);
      fire(document.querySelectorAll("button")[1]!, "click");
      await tick(5);
      assert.equal(assign.mock.calls.length, 1);
      const out = await cart.cartApi(document)!.checkout();
      assert.deepEqual(out, { ok: true, url: "https://checkout.stripe.test/s" });
      assert.equal(assign.mock.calls.length, 1);
      assert.equal(posts.length, 2);
      assert.deepEqual(posts[1], posts[0]);
      assert.deepEqual(posts[0][1], { pageId: "s1", items: [{ priceId: "price_fern", quantity: 1 }], successUrl: "http://x/shop?checkout=success", cancelUrl: "http://x/shop?checkout=cancel" });
    } finally {
      globalThis.fetch = real;
    }
  });

  it("a preview answer shows the summary in a dialog, answers the preview and never navigates", async () => {
    const assign = stubLocation();
    const real = globalThis.fetch;
    const preview = { lines: [{ name: "Fern kit", quantity: 2, amount: 9000 }], dueToday: 9000, dueLater: 0, deposit: 0, currency: "usd" };
    globalThis.fetch = (async () => ({ json: async () => ({ preview }) })) as any;
    try {
      resetDom(`<meta property="og:site_name" content="Moss &amp; Fern"><span data-cart-count>0</span>`);
      stops.push(cart.init(document, CFG));
      const api = cart.cartApi(document)!;
      await tick(5);
      await api.add(cart.toCartLine(ROW, 2)!);
      assert.deepEqual(await api.checkout(), { ok: true, preview });
      assert.equal(assign.mock.calls.length, 0);
      const dialog = document.getElementById("ph-checkout-preview")!;
      assert.ok(dialog, "the summary dialog is on the page");
      assert.match(dialog.textContent!, /This is a preview\. Nothing was charged\./);
      assert.match(dialog.textContent!, /Buyers pay here once Moss & Fern is live\./);
      assert.match(dialog.textContent!, /Fern kit × 2\$90\.00/);
      assert.match(dialog.textContent!, /Due today\$90\.00/);
      assert.doesNotMatch(dialog.textContent!, /Due later|Refundable hold/);
      await api.checkout();
      assert.equal(document.querySelectorAll("#ph-checkout-preview").length, 1, "one summary at a time");
    } finally {
      globalThis.fetch = real;
    }
  });

  it("an empty cart doesn't check out; a refusal comes back as the server's sentence", async () => {
    stubLocation();
    const real = globalThis.fetch;
    try {
      resetDom("<span data-cart-count>0</span>");
      stops.push(cart.init(document, CFG));
      const api = cart.cartApi(document)!;
      await tick(5);
      assert.deepEqual(await api.checkout(), { ok: false, message: "The cart is empty." });
      await api.add(cart.toCartLine(ROW, 1)!);
      globalThis.fetch = (async () => ({ json: async () => ({ error: "Only 0 left of Fern kit." }) })) as any;
      assert.deepEqual(await api.checkout(), { ok: false, message: "Only 0 left of Fern kit." });
    } finally {
      globalThis.fetch = real;
    }
  });
});
