import { fire, resetDom, tick } from "../setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { setChunkLoader, type ChunkModule } from "../../src/chunks.ts";
import { start } from "../../src/core.ts";
import * as agent from "../../src/chunks/agent.ts";
import * as cart from "../../src/chunks/cart.ts";
import { nightsOf } from "../../src/agentCommerce.ts";
import { set } from "../../src/state-store.ts";

/** The shop's WebMCP tools against a fake `document.modelContext`, a stubbed fetch and the real cart, loaded through the real core. */
const g = globalThis as any;
const SITE = "s1";
const cfg = { chunkBase: "https://cdn.test/c/", cart: { key: `ph-cart-${SITE}`, api: "/api/stripe/storefront-checkout", body: { pageId: SITE } } }; // names-check:allow
const MODULES: Record<string, ChunkModule> = { "agent.js": agent, "cart.js": cart };
let tools: Map<string, any>;
let gets: string[];
let posts: { url: string; body: any }[];
let checkoutAnswer: unknown;
let assign: ReturnType<typeof mock.fn>;
const stops: (() => void)[] = [];

const STAY_ID = "6ad23624a5228bc80d1e9999";
const REQ_ID = "6ad23624a5228bc80d1e8888";
const KIT = {
  id: "6ad23624a5228bc80d1e2102",
  title: "Fern starter kit",
  slug: "fern-starter-kit",
  image: "/fern.jpg",
  price: { amount: 4500, currency: "usd", formatted: "$45.00" },
  priceId: "price_cream",
  metadata: { priceId: "price_cream" },
  checkoutMode: "now",
  hasMultipleVariants: true,
  optionNamesCsv: "Pot",
  variantMapJson: JSON.stringify([
    { option1: "Cream", option2: "", option3: "", priceId: "price_cream", amount: 4500, formatted: "$45.00", inventory: -1 },
    { option1: "Sage", option2: "", option3: "", priceId: "price_sage", amount: 4800, formatted: "$48.00", inventory: 0 },
  ]),
};
const MIST = { id: "6ad23624a5228bc80d1e2103", title: "Mister", slug: "mister", price: { amount: 1200, currency: "usd", formatted: "$12.00" }, priceId: "pd:6ad23624a5228bc80d1e2103", metadata: { priceId: "pd:6ad23624a5228bc80d1e2103" }, checkoutMode: "now", inventory: 5 };
const night = (date: string, extra: Record<string, unknown> = {}) => ({ date, available: true, price: 20000, priceFormatted: "$200", minStay: null, noCheckin: false, noCheckout: false, ...extra });
const CABIN = {
  id: STAY_ID,
  title: "Lake cabin",
  slug: "lake-cabin",
  currency: "usd",
  fromPriceFormatted: "$200",
  checkoutMode: "now",
  priceId: `pd:${STAY_ID}`,
  calendar: [night("2027-06-01", { minStay: 2 }), night("2027-06-02"), night("2027-06-03", { available: false }), night("2027-06-04")],
};
const BARN = { ...CABIN, id: REQ_ID, title: "Old barn", slug: "old-barn", checkoutMode: "request", priceId: `pd:${REQ_ID}` };
const ROWS: Record<string, unknown[]> = { products: [KIT, MIST], properties: [CABIN, BARN] };
const SOLD = JSON.stringify([
  { slug: "products", name: "Products", url: "/products/{slug}" },
  { slug: "properties", name: "Homes", stay: true, url: "/stay/{slug}" },
]);

function fakeModelContext() {
  Object.defineProperty(document, "modelContext", {
    value: { registerTool: async (tool: any) => void tools.set(tool.name, tool) },
    configurable: true,
  });
}
function page(body: string, sold: string | null = SOLD) {
  resetDom(body);
  const root = document.documentElement;
  root.setAttribute("data-ph-agent", "");
  if (sold) {
    root.setAttribute("data-ph-commerce", SITE);
    root.setAttribute("data-ph-commerce-collections", sold);
  }
}
async function go() {
  stops.push(start(document, cfg));
  await tick(10);
}
const call = (name: string, args: Record<string, unknown> = {}) => tools.get(name).execute(args, { signal: new AbortController().signal });

beforeEach(() => {
  tools = new Map();
  gets = [];
  posts = [];
  checkoutAnswer = { url: "https://checkout.stripe.test/c/cs_1" };
  ["cart:count", "cart:total", "cart:items-json", "cart:open", "cart:error", "cart:promo"].forEach((k) => set(k, undefined));
  assign = mock.fn();
  Object.defineProperty(window, "location", { value: { assign, origin: "https://example.test", pathname: "/shop", href: "https://example.test/shop", search: "" }, configurable: true });
  setChunkLoader(async (url) => MODULES[url.slice(cfg.chunkBase.length)] ?? {});
  g.fetch = async (url: string, init?: any) => {
    if (init?.method === "POST") {
      posts.push({ url, body: JSON.parse(init.body) });
      return { ok: true, status: 200, json: async () => checkoutAnswer };
    }
    gets.push(url);
    const collection = new URL(url, "https://example.test").searchParams.get("collection")!;
    return { ok: true, status: 200, json: async () => ({ items: ROWS[collection] ?? [] }) };
  };
  fakeModelContext();
});
afterEach(() => {
  stops.splice(0).forEach((f) => f());
  agent.stop(document);
  delete (document as any).modelContext;
  for (const a of ["data-ph-agent", "data-ph-commerce", "data-ph-commerce-collections"]) document.documentElement.removeAttribute(a);
});

describe("commerce tools: registration", () => {
  // First in the file: the cart chunk's own start can't be undone through core, so no earlier test may have started one.
  it("a page with no cart settings can't take orders (the inline loader mounts without a config)", async () => {
    page("<p>about</p>");
    agent.mount(document.documentElement);
    await tick(10);
    assert.ok(tools.has("add_to_cart"));
    assert.match((await call("add_to_cart", { priceId: MIST.priceId })).message, /can't take orders/);
  });
  it("registers the four shop tools only on a page that carries data-ph-commerce", async () => {
    page("<p>shop</p>");
    await go();
    assert.deepEqual([...tools.keys()].sort(), ["add_to_cart", "check_dates", "checkout", "list_pages", "read_page", "search_catalog"]);
    assert.equal(tools.get("search_catalog").annotations.readOnlyHint, true);
    assert.equal(tools.get("check_dates").annotations.readOnlyHint, true);
    assert.equal(tools.get("checkout").annotations, undefined); // no consequential hint: nothing is charged here
  });

  it("no data-ph-commerce: the site tools only; a shop with no stays has no check_dates", async () => {
    page("<p>about</p>", null);
    await go();
    assert.deepEqual([...tools.keys()].sort(), ["list_pages", "read_page"]);
    stops.splice(0).forEach((f) => f());
    agent.stop(document);
    tools = new Map();
    page("<p>shop</p>", JSON.stringify([{ slug: "products" }]));
    await go();
    assert.deepEqual([...tools.keys()].sort(), ["add_to_cart", "checkout", "list_pages", "read_page", "search_catalog"]);
  });

  it("is never loaded in the editing canvas", async () => {
    page("<p>shop</p>");
    document.documentElement.setAttribute("data-ph-edit", "");
    try {
      await go();
      assert.equal(tools.size, 0);
    } finally {
      document.documentElement.removeAttribute("data-ph-edit");
    }
  });
});

describe("commerce tools: search and dates", () => {
  beforeEach(async () => {
    page("<p>shop</p>");
    await go();
  });

  it("search_catalog reads the public endpoint per sold collection and answers buyable lines", async () => {
    const out = await call("search_catalog", { query: "fern" });
    assert.deepEqual(gets, [
      "/api/connectors/public-data?pageId=s1&provider=collection&collection=products&limit=50&q=fern",
      "/api/connectors/public-data?pageId=s1&provider=collection&collection=properties&limit=50&q=fern",
    ]);
    const [kit, mist, cabin, barn] = out.items;
    assert.equal(kit.url, "https://example.test/products/fern-starter-kit");
    assert.equal(kit.priceId, undefined, "a sized item is bought by a variant");
    assert.deepEqual(kit.variants, [
      { label: "Cream", priceId: "price_cream", price: "$45.00" },
      { label: "Sage", priceId: "price_sage", price: "$48.00", inStock: false },
    ]);
    assert.equal(mist.priceId, "pd:6ad23624a5228bc80d1e2103");
    assert.equal(mist.price, "$12.00");
    assert.equal(cabin.priceId, undefined);
    assert.match(cabin.book, /check_dates/);
    assert.equal(cabin.price, "from $200 a night");
    assert.match(barn.book, /booked by request/);
    assert.deepEqual(await call("search_catalog", { collection: "nope" }), { ok: false, message: 'There is no "nope" here. Pick one of: products, properties.' });
  });

  it("check_dates builds pd:<id>/calendar=a..b when every night is open, and refuses a closed night and a short stay", async () => {
    const ok = await call("check_dates", { itemId: STAY_ID, checkIn: "2027-06-01", checkOut: "2027-06-03" });
    assert.equal(ok.available, true);
    assert.equal(ok.priceId, `pd:${STAY_ID}/calendar=2027-06-01..2027-06-03`);
    assert.deepEqual(ok.nights, [{ date: "2027-06-01", available: true, price: "$200" }, { date: "2027-06-02", available: true, price: "$200" }]);
    assert.match(ok.message, /shown at checkout/);
    const closed = await call("check_dates", { itemId: STAY_ID, checkIn: "2027-06-02", checkOut: "2027-06-05" });
    assert.equal(closed.available, false);
    assert.equal(closed.priceId, undefined);
    assert.match(closed.message, /Not open: 2027-06-03\./);
    const short = await call("check_dates", { itemId: STAY_ID, checkIn: "2027-06-01", checkOut: "2027-06-02" });
    assert.match(short.message, /shortest stay from 2027-06-01 is 2 nights/);
    assert.equal((await call("check_dates", { itemId: STAY_ID, checkIn: "2027-06-03", checkOut: "2027-06-01" })).ok, false);
    assert.equal((await call("check_dates", { itemId: "nope", checkIn: "2027-06-01", checkOut: "2027-06-02" })).ok, false);
  });

  it("nightsOf excludes the check-out day", () => {
    assert.deepEqual(nightsOf("2027-02-27", "2027-03-02"), ["2027-02-27", "2027-02-28", "2027-03-01"]);
    assert.equal(nightsOf("2027-03-02", "2027-03-02"), null);
    assert.equal(nightsOf("June 1", "2027-03-02"), null);
  });
});

describe("commerce tools: cart and checkout", () => {
  it("add_to_cart + checkout send exactly the request the page's buttons send", async () => {
    const button = `<button data-cart="add" data-cart-item='${JSON.stringify({ ...MIST, metadata: { priceId: MIST.priceId } })}'>Add</button>`;
    page(`<span data-cart-count>0</span>${button}<button data-cart="checkout" data-cart-success="/thanks">Checkout</button>`);
    await go();
    // The visitor.
    fire(document.querySelectorAll("button")[0]!, "click");
    await tick(5);
    fire(document.querySelectorAll("button")[1]!, "click");
    await tick(5);
    assert.equal(posts.length, 1);
    const visitorCart = localStorage.getItem(cfg.cart.key);
    localStorage.removeItem(cfg.cart.key);
    // The agent.
    await call("search_catalog", { collection: "products" });
    const added = await call("add_to_cart", { priceId: MIST.priceId });
    assert.equal(added.ok, true);
    assert.equal(added.cart.count, 1);
    assert.equal(document.querySelector("[data-cart-count]")!.textContent, "1");
    assert.equal(localStorage.getItem(cfg.cart.key), visitorCart, "the same cart line as the button's");
    const out = await call("checkout");
    assert.deepEqual(out, { ok: true, url: "https://checkout.stripe.test/c/cs_1", message: "Checkout is open at this address. The buyer pays there; nothing has been charged yet." });
    assert.equal(posts.length, 2);
    assert.deepEqual(posts[1], posts[0]);
    const { attribution, ...sent } = posts[0]!.body as any;
    assert.equal(attribution.landingPath, "/shop");
    assert.deepEqual(sent, { pageId: SITE, items: [{ priceId: MIST.priceId, quantity: 1 }], successUrl: "https://example.test/thanks?checkout=success", cancelUrl: "https://example.test/shop?checkout=cancel" });
    await tick(5);
    assert.deepEqual(assign.mock.calls.map((c) => c.arguments[0]), ["https://checkout.stripe.test/c/cs_1", "https://checkout.stripe.test/c/cs_1"]);
  });

  it("a stay line is the booking form's line, quantity 1; checkout carries the agent's details", async () => {
    page('<span data-cart-count>0</span><form data-cart="add" data-cart-then="checkout" data-cart-id-template="pd:' + STAY_ID + '/calendar={checkIn}..{checkOut}"><input name="checkIn" value="2027-06-01"><input name="checkOut" value="2027-06-03"><input name="guests" value="2"><button>Book</button></form>');
    await go();
    fire(document.querySelector("form")!, "submit");
    await tick(10);
    assert.equal(posts.length, 1);
    localStorage.removeItem(cfg.cart.key);
    const { priceId } = await call("check_dates", { itemId: STAY_ID, checkIn: "2027-06-01", checkOut: "2027-06-03" });
    assert.match((await call("add_to_cart", { priceId, quantity: 2 })).message, /quantity 1/);
    assert.equal((await call("add_to_cart", { priceId })).ok, true);
    assert.equal((await call("checkout", { details: { guests: 2 } })).ok, true);
    assert.deepEqual(posts[1], posts[0]);
    assert.deepEqual(posts[0]!.body.items, [{ priceId: `pd:${STAY_ID}/calendar=2027-06-01..2027-06-03`, quantity: 1 }]);
    assert.deepEqual(posts[0]!.body.details, { checkIn: "2027-06-01", checkOut: "2027-06-03", guests: "2" });
  });

  it("refuses a request-to-book item and names the page's request form tool", async () => {
    page(
      '<span data-cart-count>0</span><form toolname="booking_requests_form" method="post" action="/api/submissions"><input type="hidden" name="_ph_item" value="pd:x"><input name="name"></form>',
    );
    await go();
    await call("search_catalog", {});
    const out = await call("add_to_cart", { priceId: `pd:${REQ_ID}/calendar=2027-06-01..2027-06-03` });
    assert.equal(out.ok, false);
    assert.match(out.message, /booked by request, not bought: send the booking_requests_form tool instead/);
    const dates = await call("check_dates", { itemId: REQ_ID, checkIn: "2027-06-01", checkOut: "2027-06-03" });
    assert.equal(dates.priceId, undefined);
    assert.match(dates.message, /booking_requests_form/);
    assert.equal(posts.length, 0);
  });

  it("refuses an unknown price, an out-of-stock variant and an empty cart; a variant's line is the button's", async () => {
    page("<span data-cart-count>0</span>");
    await go();
    assert.match((await call("add_to_cart", { priceId: "price_cream" })).message, /isn't one search_catalog gave/);
    await call("search_catalog", { collection: "products" });
    assert.equal((await call("add_to_cart", { priceId: "price_sage" })).ok, false);
    assert.match((await call("add_to_cart", { priceId: "price_sage" })).message, /out of stock/);
    assert.match((await call("checkout")).message, /cart is empty/);
    assert.equal(posts.length, 0);
    const ok = await call("add_to_cart", { priceId: "price_cream", quantity: 2 });
    assert.equal(ok.cart.items[0].title, "Fern starter kit");
    assert.equal(ok.cart.total, "$90.00");
  });

  it("checkout answers the server's sentence on a refusal, and nothing navigates", async () => {
    page("<span data-cart-count>0</span>");
    await go();
    await call("search_catalog", {});
    await call("add_to_cart", { priceId: MIST.priceId });
    checkoutAnswer = { error: "Only 0 left of Mister." };
    assert.deepEqual(await call("checkout"), { ok: false, message: "Only 0 left of Mister." });
    await tick(5);
    assert.equal(assign.mock.calls.length, 0);
  });

});
