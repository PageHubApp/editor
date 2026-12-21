import { fire, resetDom, tick } from "./setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import * as cart from "../src/chunks/cart.ts";
import * as cartItems from "../src/chunks/cart-items.ts";
import { get, set } from "../src/state-store.ts";

const cfg = { chunkBase: "/c/" };
const g = globalThis as any;
const stops: (() => void)[] = [];
afterEach(() => stops.splice(0).forEach((f) => f()));

describe("cart", () => {
  beforeEach(() => ["cart:count", "cart:total", "cart:items-json", "cart:open", "cart:error", "cart:promo", "cart:checkout-status"].forEach((k) => set(k, undefined)));
  const priced = (id: string, cents: number, extra = "") =>
    `data-cart="add" data-cart-item='${JSON.stringify({ id, title: "T " + id, image: "/i.png", price: { amount: cents, formatted: "$" + cents / 100, currency: "usd" }, metadata: { priceId: "price_" + id } })}'${extra}`;
  const text = (sel: string) => document.querySelector(sel)!.textContent;

  it("hand-written markup adds, counts and builds a checkout url", async () => {
    resetDom('<span data-cart-count>0</span><button data-cart="add" data-cart-id="sku1" data-cart-qty="2">+</button><button data-cart="checkout">go</button>');
    const assign = mock.fn();
    Object.defineProperty(window, "location", { value: { assign, origin: "http://x", pathname: "/", href: "http://x/", search: "" }, configurable: true });
    stops.push(cart.init(document, { chunkBase: "/c/", cart: { endpoint: "/pay" } }));
    const [add, out] = document.querySelectorAll("button");
    fire(add!, "click");
    await tick(5);
    fire(add!, "click");
    await tick(5);
    assert.equal(text("[data-cart-count]"), "4");
    fire(out!, "click");
    await tick(5);
    assert.equal(assign.mock.calls[0]!.arguments[0], "/pay?items=sku1:4");
  });

  it("a product row with no price id isn't added: its row id is not a price", async () => {
    const row = { id: "6af32fc4e48f4796801f83b3", title: "Soap", price: { amount: 900, formatted: "$9", currency: "cad" }, metadata: {} };
    resetDom(`<span data-cart-count>0</span><button data-cart="add" data-cart-item='${JSON.stringify(row)}'>+</button>`);
    stops.push(cart.init(document, cfg));
    fire(document.querySelector("button")!, "click");
    await tick(5);
    assert.equal(text("[data-cart-count]"), "0");
    assert.equal(get("cart:error"), "This product isn't for sale yet");
  });

  it("publishes cart:count / cart:total, renders line items and drives qty and remove", async () => {
    resetDom(
      `<button ${priced("a", 1500, ' data-cart-qty="2"')}>a</button><button ${priced("b", 400)}>b</button>` +
        '<div data-cart-items data-empty-text="Empty" data-empty-class="e" data-empty-text-class="et" data-list-class="l" data-row-class="r" data-image-class="im" data-body-class="bd" data-title-class="ti" data-variant-class="va" data-price-class="pr" data-controls-class="co" data-quantity-class="qt" data-control-button-class="cb" data-remove-button-class="rm"></div>',
    );
    stops.push(cart.init(document, cfg));
    cartItems.mount(document.querySelector("[data-cart-items]")!);
    await tick(5);
    assert.equal(text("[data-cart-items] .et"), "Empty");
    const [a, b] = document.querySelectorAll<HTMLElement>("button[data-cart=add]");
    fire(a!, "click");
    await tick(5);
    fire(b!, "click");
    await tick(5);
    assert.equal(get("cart:count"), "3");
    assert.equal(get("cart:total"), "$34.00");
    assert.equal(get("cart:open"), "true", "adding opens the drawer");
    const rows = document.querySelectorAll("[data-cart-items] .r");
    assert.equal(rows.length, 2);
    assert.equal(rows[0]!.querySelector(".ti")!.textContent, "T a");
    assert.equal(rows[0]!.querySelector(".pr")!.textContent, "$15");
    assert.equal(rows[0]!.querySelector("img")!.getAttribute("src"), "/i.png");
    assert.equal(rows[0]!.querySelector(".qt")!.textContent, "2");
    fire(rows[0]!.querySelector<HTMLElement>('[data-cart-line="inc"]')!, "click");
    await tick(5);
    assert.equal(get("cart:count"), "4");
    fire(document.querySelector<HTMLElement>('[data-cart-line="remove"]')!, "click");
    await tick(5);
    assert.equal(get("cart:count"), "1");
    assert.equal(get("cart:total"), "$4.00");
    fire(document.querySelector<HTMLElement>('[data-cart-line="dec"]')!, "click");
    await tick(5);
    assert.equal(get("cart:count"), "0");
    assert.equal(get("cart:total"), undefined);
    assert.equal(text("[data-cart-items] .et"), "Empty");
  });

  it("Escape closes the open drawer", async () => {
    resetDom(`<button ${priced("a", 100)}>a</button><div data-state-show="cart:open"></div>`);
    stops.push(cart.init(document, cfg));
    await tick(5);
    fire(document.querySelector("button")!, "click");
    await tick(5);
    assert.equal(get("cart:open"), "true");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    assert.equal(get("cart:open"), undefined);
  });

  it("checkout posts cart.body and the lines to cart.api and keys the cart by cart.key", async () => {
    resetDom(`<button ${priced("a", 100)}>a</button><button data-cart="checkout" data-cart-success="/thanks">go</button>`);
    const assign = mock.fn();
    Object.defineProperty(window, "location", { value: { assign, origin: "http://x", pathname: "/p", href: "http://x/p", search: "" }, configurable: true });
    const fetched: any[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: string, init: any) => (fetched.push([url, JSON.parse(init.body)]), { json: async () => ({ url: "https://stripe.test/s" }) })) as any;
    try {
      stops.push(cart.init(document, { chunkBase: "/c/", cart: { key: "shop-pg1", api: "/pay/session", body: { pageId: "pg1" } } }));
      await tick(5);
      fire(document.querySelectorAll("button")[0]!, "click");
      await tick(5);
      assert.ok(localStorage.getItem("shop-pg1"));
      fire(document.querySelectorAll("button")[1]!, "click");
      await tick(5);
    } finally {
      globalThis.fetch = real;
    }
    assert.equal(fetched[0][0], "/pay/session");
    assert.deepEqual(fetched[0][1], { pageId: "pg1", items: [{ priceId: "price_a", quantity: 1 }], successUrl: "http://x/thanks?checkout=success", cancelUrl: "http://x/p?checkout=cancel" });
    assert.equal(assign.mock.calls[0]!.arguments[0], "https://stripe.test/s");
  });

  it("with no cart.api there is no hosted checkout: no request is made, the key defaults to `cart`", async () => {
    resetDom(`<button ${priced("a", 100)}>a</button><button data-cart="checkout">go</button>`);
    const assign = mock.fn();
    Object.defineProperty(window, "location", { value: { assign, origin: "http://x", pathname: "/p", href: "http://x/p", search: "" }, configurable: true });
    const real = globalThis.fetch;
    const fetched: unknown[] = [];
    globalThis.fetch = (async (...a: unknown[]) => (fetched.push(a), { json: async () => ({}) })) as any;
    try {
      stops.push(cart.init(document, { chunkBase: "/c/", cart: { body: { pageId: "ignored" } } }));
      await tick(5);
      fire(document.querySelectorAll("button")[0]!, "click");
      await tick(5);
      assert.ok(localStorage.getItem("cart"));
      fire(document.querySelectorAll("button")[1]!, "click");
      await tick(5);
    } finally {
      globalThis.fetch = real;
    }
    assert.equal(fetched.length, 0);
    assert.equal(assign.mock.calls[0]!.arguments[0], "/checkout?items=price_a:1");
  });

  it("a multi-variant item needs its options picked, then adds the matched variant", async () => {
    const item = {
      id: "p", title: "Fern", price: { amount: 4500, formatted: "$45.00", currency: "usd" }, metadata: { priceId: "base" },
      hasMultipleVariants: true, optionNamesCsv: "Pot",
      variantMapJson: JSON.stringify([{ option1: "Cream", priceId: "v_cream", amount: 5000, formatted: "$50.00" }, { option1: "Sage", priceId: "v_sage", amount: 4500, formatted: "$45.00" }]),
    };
    resetDom(`<button data-cart="add" data-cart-variant-axes="pdp:axis:%axis%" data-cart-item='${JSON.stringify(item)}'>add</button><div data-cart-items data-row-class="r" data-variant-class="va"></div>`);
    stops.push(cart.init(document, cfg));
    cartItems.mount(document.querySelector("[data-cart-items]")!);
    await tick(5);
    fire(document.querySelector("button")!, "click");
    await tick(5);
    assert.equal(get("cart:error"), "Select an option before adding to cart");
    assert.equal(get("cart:count"), "0");
    set("pdp:axis:Pot", "Cream");
    fire(document.querySelector("button")!, "click");
    await tick(5);
    assert.equal(get("cart:error"), undefined);
    assert.equal(get("cart:total"), "$50.00");
    assert.equal(text("[data-cart-items] .va"), "Cream");
  });

  it("open toggles cart:open for a drawer; without a drawer a link is left alone", async () => {
    resetDom('<button data-cart="open" id="o">o</button><div data-state-show="cart:open" hidden></div>');
    stops.push(cart.init(document, cfg));
    fire(document.getElementById("o")!, "click");
    assert.equal(get("cart:open"), "true");
    fire(document.getElementById("o")!, "click");
    assert.equal(get("cart:open"), undefined);
    resetDom('<a href="/cart" data-cart="open" id="l">c</a>');
    stops.pop()!();
    stops.push(cart.init(document, cfg));
    const click = new Event("click", { bubbles: true, cancelable: true });
    document.getElementById("l")!.dispatchEvent(click);
    assert.equal(click.defaultPrevented, false);
  });

  it("form add reads id and quantity fields", async () => {
    resetDom('<span data-cart-count></span><form data-cart="add"><input name="id" value="p9"><input name="quantity" value="3"><button>add</button></form>');
    stops.push(cart.init(document, cfg));
    fire(document.querySelector("form")!, "submit");
    await tick(5);
    assert.equal(text("[data-cart-count]"), "3");
  });

  it("a booking form builds its line from its fields and checks out with them as details", async () => {
    resetDom(
      '<form data-cart="add" data-cart-then="checkout" data-cart-id-template="pd:abc/calendar={checkIn}..{checkOut}">' +
        '<input name="checkIn" value="2026-11-02"><input name="checkOut" value="2026-11-05"><input name="guests" value="4"><input name="note" value=""><button>book</button></form>'
    );
    const assign = mock.fn();
    Object.defineProperty(window, "location", { value: { assign, origin: "https://stay.test", pathname: "/stay/dune", href: "https://stay.test/stay/dune", search: "" }, configurable: true });
    const calls: any[] = [];
    g.fetch = async (url: string, init: any) => (calls.push([url, JSON.parse(init.body)]), { json: async () => ({ url: "https://stripe.test/b" }) });
    stops.push(cart.init(document, { chunkBase: "/c/", cart: { api: "/pay/session", key: "cart-booking", body: { pageId: "pg3" } } }));
    fire(document.querySelector("form")!, "submit");
    await tick(8);
    assert.deepEqual(calls[0][1].items, [{ priceId: "pd:abc/calendar=2026-11-02..2026-11-05", quantity: 1 }]);
    assert.deepEqual(calls[0][1].details, { checkIn: "2026-11-02", checkOut: "2026-11-05", guests: "4" }, "empty fields left out");
    assert.equal(assign.mock.calls[0]!.arguments[0], "https://stripe.test/b");
  });

  it("a second booking press after a checkout that didn't start sends the stay once, not twice", async () => {
    resetDom(
      '<form data-cart="add" data-cart-then="checkout" data-cart-id-template="pd:abc/calendar={checkIn}..{checkOut}">' +
        '<input name="checkIn" value="2026-11-02"><input name="checkOut" value="2026-11-05"><button>book</button></form>'
    );
    const assign = mock.fn();
    Object.defineProperty(window, "location", { value: { assign, origin: "https://stay.test", pathname: "/stay/dune", href: "https://stay.test/stay/dune", search: "" }, configurable: true });
    const calls: any[] = [];
    let fail = true;
    g.fetch = async (url: string, init: any) => (
      calls.push([url, JSON.parse(init.body)]),
      { json: async () => (fail ? { error: "This shop can't take payments right now." } : { url: "https://stripe.test/c" }) }
    );
    stops.push(cart.init(document, { chunkBase: "/c/", cart: { api: "/pay/session", key: "cart-retry", body: { pageId: "pg4" } } }));
    fire(document.querySelector("form")!, "submit");
    await tick(8);
    fail = false;
    fire(document.querySelector("form")!, "submit");
    await tick(8);
    assert.deepEqual(calls[1][1].items, [{ priceId: "pd:abc/calendar=2026-11-02..2026-11-05", quantity: 1 }]);
    assert.equal(assign.mock.calls[0]!.arguments[0], "https://stripe.test/c");
  });

  it("with a [data-cart-pay] spot, a site that pays in the page shows Stripe's form there instead of leaving", async () => {
    resetDom(
      '<form data-cart="add" data-cart-then="checkout" data-cart-id-template="pd:abc/calendar={checkIn}..{checkOut}">' +
        '<input name="checkIn" value="2026-11-02"><input name="checkOut" value="2026-11-04"><button>book</button></form>' +
        "<dialog><div data-cart-pay></div></dialog>"
    );
    const assign = mock.fn();
    Object.defineProperty(window, "location", { value: { assign, origin: "https://stay.test", pathname: "/stay/dune", href: "https://stay.test/stay/dune", search: "" }, configurable: true });
    const dialog = document.querySelector("dialog")!;
    const showModal = mock.fn(() => dialog.setAttribute("open", ""));
    (dialog as any).showModal = showModal;
    const made: any[] = [];
    const mount = mock.fn();
    (window as any).Stripe = (key: string, opts: any) => ({
      createEmbeddedCheckoutPage: async (o: any) => (made.push([key, opts, await o.fetchClientSecret()]), { mount, destroy() {} }),
    });
    const calls: any[] = [];
    g.fetch = async (url: string, init: any) => (
      calls.push([url, JSON.parse(init.body)]),
      { json: async () => ({ clientSecret: "cs_secret", publishableKey: "pk_test_1", stripeAccount: "acct_1" }) }
    );
    stops.push(cart.init(document, { chunkBase: "/c/", cart: { api: "/pay/session", key: "cart-booking-pay", body: { pageId: "pg4" } } }));
    fire(document.querySelector("form")!, "submit");
    await tick(10);
    assert.equal(calls[0][1].embedded, true);
    assert.deepEqual(made[0], ["pk_test_1", { stripeAccount: "acct_1" }, "cs_secret"]);
    assert.equal(mount.mock.calls[0]!.arguments[0], document.querySelector("[data-cart-pay]"));
    assert.equal(showModal.mock.callCount(), 1);
    assert.equal(assign.mock.callCount(), 0, "the buyer stays on the page");
    delete (window as any).Stripe;
  });

  it("a booking form with an empty templated field says so and adds nothing", async () => {
    resetDom('<span data-cart-count>0</span><form data-cart="add" data-cart-id-template="pd:abc/calendar={checkIn}..{checkOut}"><input name="checkIn" value="2026-11-02"><input name="checkOut" value=""><button>book</button></form>');
    stops.push(cart.init(document, { chunkBase: "/c/", cart: { key: "cart-booking-2" } }));
    fire(document.querySelector("form")!, "submit");
    await tick(5);
    assert.equal(get("cart:error"), "Fill in every field first");
    assert.equal(text("[data-cart-count]"), "0");
    set("cart:error", undefined);
  });

  it("checkout posts the lines the way storefront carts do and follows the url", async () => {
    resetDom(`<button ${priced("a", 1500)}>a</button><button data-cart="checkout" data-cart-success="/thanks">go</button>`);
    const assign = mock.fn();
    Object.defineProperty(window, "location", { value: { assign, origin: "https://shop.test", pathname: "/shop", href: "https://shop.test/shop", search: "" }, configurable: true });
    const calls: any[] = [];
    g.fetch = async (url: string, init: any) => (calls.push([url, JSON.parse(init.body)]), { json: async () => ({ url: "https://stripe.test/s" }) });
    set("cart:promo", "SAVE10");
    stops.push(cart.init(document, { chunkBase: "/c/", cart: { api: "/pay/session", body: { pageId: "pg1" } } }));
    const [add, out] = document.querySelectorAll("button");
    fire(add!, "click");
    await tick(5);
    fire(out!, "click");
    await tick(5);
    assert.equal(calls[0][0], "/pay/session");
    assert.deepEqual(calls[0][1], {
      pageId: "pg1",
      items: [{ priceId: "price_a", quantity: 1 }],
      successUrl: "https://shop.test/thanks?checkout=success",
      cancelUrl: "https://shop.test/shop?checkout=cancel",
      promotionCode: "SAVE10",
    });
    assert.equal(assign.mock.calls[0]!.arguments[0], "https://stripe.test/s");
    set("cart:promo", undefined);
  });

  it("a failed checkout sets cart:error", async () => {
    resetDom(`<button ${priced("a", 1500)}>a</button><button data-cart="checkout">go</button>`);
    g.fetch = async () => ({ json: async () => ({ error: "Out of stock" }) });
    stops.push(cart.init(document, { chunkBase: "/c/", cart: { api: "/pay/session", body: { pageId: "pg2" } } }));
    const [add, out] = document.querySelectorAll("button");
    fire(add!, "click");
    await tick(5);
    fire(out!, "click");
    await tick(5);
    assert.equal(get("cart:error"), "Out of stock");
  });

  it("edit mode renders but does nothing on click", async () => {
    resetDom(`<button ${priced("a", 1500)}>a</button>`);
    document.documentElement.setAttribute("data-ph-edit", "");
    stops.push(cart.init(document, cfg));
    fire(document.querySelector("button")!, "click");
    await tick(5);
    assert.equal(get("cart:count"), "0");
    document.documentElement.removeAttribute("data-ph-edit");
  });

  it("a custom adapter replaces localStorage", async () => {
    resetDom('<span data-cart-count></span><button data-cart="add" data-cart-id="z">+</button>');
    const none = { items: [], count: 1, totalAmount: 0, total: "" };
    const add = mock.fn(async () => ({ ...none, count: 9 }));
    stops.push(cart.init(document, { chunkBase: "/c/", cart: { adapter: { get: async () => none, add, setQuantity: async () => none, clear: async () => none, checkout: async () => "/x" } } }));
    await tick(5);
    assert.equal(text("[data-cart-count]"), "1");
    fire(document.querySelector("button")!, "click");
    await tick(5);
    assert.equal(text("[data-cart-count]"), "9");
  });
});
