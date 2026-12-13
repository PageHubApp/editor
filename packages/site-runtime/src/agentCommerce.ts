/**
 * The shop's WebMCP tools (docs/features/agentic-commerce.md, Phase A), registered by the `agent` chunk on
 * `<html data-ph-agent data-ph-commerce="<siteId>" data-ph-commerce-collections='[…]'>`. Loaded only on such a page,
 * in a browser with a model context, never in the editing canvas.
 *
 *   search_catalog   the sold collections' rows, read from the same public endpoint a storefront's refetch uses
 *   check_dates      one stay's nights for a check-in / check-out, and the cart line that books them
 *   add_to_cart      adds a line to the page's one cart (`cartApi`): the visitor's open tab and the agent share it
 *   checkout         the request the cart's checkout button sends; the buyer pays on the payment page it opens
 *
 * Nothing here is a new door: the reads and the checkout are the visitor's own requests, with their rate limits, stock
 * and night checks. A stay's nights are held only once checkout runs, as for a person. Nothing is charged here.
 */
import type { RuntimeConfig } from "./config";
import { cartApi, init as startCart, toCartLine, type Cart, type CartApi } from "./chunks/cart";

type Json = Record<string, unknown>;
type Row = Record<string, any>;
export interface CommerceTool {
  name: string;
  description: string;
  inputSchema: Json;
  annotations?: { readOnlyHint?: boolean; untrustedContentHint?: boolean };
  execute(args: Json, options?: { signal?: AbortSignal }): Promise<unknown>;
}

/** One sold collection, as the host lists it: its slug, name, whether its rows are stays, and its detail path (`/stay/{slug}`). */
interface Sold {
  slug: string;
  name?: string;
  stay?: boolean;
  url?: string;
}

const MAX_ITEMS = 50;
const MAX_NIGHTS = 365;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STAY_LINE = /^pd:([a-f\d]{24})\/calendar=(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/i;

/** The collections the root names; bad JSON is none. */
export function soldCollections(doc: Document): Sold[] {
  try {
    const v = JSON.parse(doc.documentElement.getAttribute("data-ph-commerce-collections") || "[]");
    return Array.isArray(v) ? v.filter((c): c is Sold => !!c && typeof c.slug === "string" && !!c.slug) : [];
  } catch {
    return [];
  }
}

/** `from..to` → each night, `to` excluded; null when not two ISO days in order, or longer than `MAX_NIGHTS`. */
export function nightsOf(from: string, to: string): string[] | null {
  if (!DAY.test(from) || !DAY.test(to)) return null;
  const start = Date.parse(from + "T00:00:00Z");
  const end = Date.parse(to + "T00:00:00Z");
  if (!(end > start) || (end - start) / 86_400_000 > MAX_NIGHTS) return null;
  const out: string[] = [];
  for (let t = start; t < end; t += 86_400_000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

const variantsOf = (row: Row): Row[] => {
  try {
    const v = JSON.parse(String(row.variantMapJson || "[]"));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const labelOf = (v: Row) => [v.option1, v.option2, v.option3].filter((x) => typeof x === "string" && x).join(" / ");
const inStock = (inventory: unknown) => !(typeof inventory === "number" && inventory === 0);

interface Found {
  row: Row;
  sold: Sold;
}

export function commerceTools(doc: Document, cfg: RuntimeConfig | undefined, register: (doc: Document, tool: CommerceTool) => void): void {
  const root = doc.documentElement;
  const siteId = root.getAttribute("data-ph-commerce");
  const win = doc.defaultView;
  if (!siteId || !win) return;
  const sold = soldCollections(doc);
  if (!sold.length) return;
  const names = sold.map((c) => c.slug);
  // What the agent was shown, so a line it adds is built from the same row a button would carry.
  const rows = new Map<string, Found>();
  const prices = new Map<string, Found & { variant?: Row }>();
  const urlOf = (row: Row, c: Sold) => {
    if (!c.url) return undefined;
    let missing = false;
    const path = c.url.replace(/\{(\w+)\}/g, (_, f: string) => {
      const v = row[f] ?? row.metadata?.[f];
      if (v == null || v === "") missing = true;
      return encodeURIComponent(String(v ?? ""));
    });
    return missing ? undefined : win.location.origin + path;
  };

  const read = async (c: Sold, query?: string): Promise<Row[]> => {
    const q = new URLSearchParams({ pageId: siteId, provider: "collection", collection: c.slug, limit: String(MAX_ITEMS) });
    if (query) q.set("q", query);
    const res = await fetch("/api/connectors/public-data?" + q, { headers: { Accept: "application/json" } });
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.error || `The shop answered ${res.status}.`);
    const items: Row[] = Array.isArray(body?.items) ? body.items : [];
    for (const row of items) {
      if (!row?.id) continue;
      rows.set(String(row.id), { row, sold: c });
      if (row.priceId) prices.set(String(row.priceId), { row, sold: c });
      for (const v of variantsOf(row)) if (v?.priceId) prices.set(String(v.priceId), { row, sold: c, variant: v });
    }
    return items;
  };

  // A request-to-book item is asked for with the page's request form, never through the cart.
  const requestRefusal = (row: Row, c: Sold) => {
    const form = doc.querySelector<HTMLInputElement>('form[toolname] input[name="_ph_item"]')?.form;
    const tool = form?.getAttribute("toolname");
    const where = urlOf(row, c);
    return `${row.title || "This"} is booked by request, not bought: send ${tool ? `the ${tool} tool` : "the booking request form"}${tool ? "" : where ? ` on ${where}` : " on its page"} instead.`;
  };

  const summary = (row: Row, c: Sold): Json => {
    const stay = Array.isArray(row.calendar) || c.stay === true;
    const many = !!row.hasMultipleVariants;
    const out: Json = {
      id: String(row.id),
      collection: c.slug,
      title: String(row.title || ""),
      ...(urlOf(row, c) ? { url: urlOf(row, c) } : {}),
      ...(row.checkoutMode ? { checkoutMode: row.checkoutMode } : {}),
      currency: String(row.price?.currency || row.currency || "usd"),
    };
    if (stay) {
      if (row.fromPriceFormatted) out.price = `from ${row.fromPriceFormatted} a night`;
      out.book = row.checkoutMode === "request" ? requestRefusal(row, c) : "Call check_dates with this id for a check-in and check-out to get the line to add.";
      return out;
    }
    if (row.price?.formatted) out.price = row.price.formatted;
    if (row.inStock === false || !inStock(row.inventory)) out.inStock = false;
    if (many) out.variants = variantsOf(row).filter((v) => v?.priceId).map((v) => ({ label: labelOf(v), priceId: v.priceId, price: v.formatted, ...(inStock(v.inventory) ? {} : { inStock: false }) }));
    else if (row.priceId) out.priceId = row.priceId;
    return out;
  };

  register(doc, {
    name: "search_catalog",
    description: `Search what this shop sells (${names.join(", ")}): each item's id, title, page, price, and the priceId to add to the cart (or its variants, or "check_dates" for a stay).`,
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to search for. Leave out to list everything (up to 50 per collection)." },
        collection: { type: "string", enum: names, description: "Only this collection." },
      },
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    async execute(args) {
      const query = typeof args?.query === "string" ? args.query.trim() : "";
      const only = typeof args?.collection === "string" ? sold.filter((c) => c.slug === args.collection) : sold;
      if (!only.length) return { ok: false, message: `There is no "${String(args?.collection).slice(0, 40)}" here. Pick one of: ${names.join(", ")}.` };
      const items: Json[] = [];
      try {
        for (const c of only) for (const row of await read(c, query || undefined)) items.push(summary(row, c));
      } catch (e) {
        return { ok: false, message: e instanceof Error ? e.message : "The shop could not be searched." };
      }
      return { ok: true, items: items.slice(0, MAX_ITEMS) };
    },
  });

  const findRow = async (id: string): Promise<Found | null> => {
    if (rows.has(id)) return rows.get(id)!;
    for (const c of sold) {
      await read(c);
      if (rows.has(id)) return rows.get(id)!;
    }
    return null;
  };

  if (sold.some((c) => c.stay)) {
    register(doc, {
      name: "check_dates",
      description: "Check whether a stay is free for a check-in and check-out date (the check-out day is not a night). Answers each night's availability and price, the stay rules, and the priceId to add to the cart when every night is open.",
      inputSchema: {
        type: "object",
        properties: {
          itemId: { type: "string", description: "The stay's id, from search_catalog." },
          checkIn: { type: "string", format: "date", description: "Check-in day, YYYY-MM-DD." },
          checkOut: { type: "string", format: "date", description: "Check-out day, YYYY-MM-DD." },
        },
        required: ["itemId", "checkIn", "checkOut"],
      },
      annotations: { readOnlyHint: true },
      async execute(args) {
        const id = String(args?.itemId ?? "");
        const checkIn = String(args?.checkIn ?? "");
        const checkOut = String(args?.checkOut ?? "");
        const nights = nightsOf(checkIn, checkOut);
        if (!nights) return { ok: false, message: "Give checkIn and checkOut as YYYY-MM-DD, check-out after check-in." };
        let found: Found | null;
        try {
          found = /^[a-f\d]{24}$/i.test(id) ? await findRow(id) : null;
        } catch (e) {
          return { ok: false, message: e instanceof Error ? e.message : "The shop could not be read." };
        }
        if (!found || !Array.isArray(found.row.calendar)) return { ok: false, message: "No stay has that id. Call search_catalog for the ids." };
        const { row, sold: c } = found;
        const days = new Map<string, Row>(row.calendar.filter((d: Row) => d && typeof d.date === "string").map((d: Row) => [d.date, d]));
        const each = nights.map((date) => {
          const d = days.get(date);
          return { date, available: !!d && d.available !== false, ...(d?.priceFormatted ? { price: d.priceFormatted } : {}) };
        });
        const first = days.get(checkIn);
        const minStay = Number(first?.minStay) || 0;
        const problems: string[] = [];
        const closed = each.filter((n) => !n.available).map((n) => n.date);
        if (closed.length) problems.push(`Not open: ${closed.join(", ")}.`);
        if (first?.noCheckin) problems.push(`Check-in isn't possible on ${checkIn}.`);
        if (days.get(checkOut)?.noCheckout) problems.push(`Check-out isn't possible on ${checkOut}.`);
        if (minStay > nights.length) problems.push(`The shortest stay from ${checkIn} is ${minStay} nights.`);
        const out: Json = { ok: true, itemId: id, title: String(row.title || ""), checkIn, checkOut, nights: each, ...(minStay ? { minStay } : {}), available: !problems.length };
        if (problems.length) out.message = problems.join(" ");
        else if (row.checkoutMode === "request") out.message = requestRefusal(row, c);
        else {
          out.priceId = `pd:${id}/calendar=${checkIn}..${checkOut}`;
          out.message = `Every night is open. Add priceId with add_to_cart (quantity 1), then checkout. The total, with any fees and taxes, is shown at checkout.${row.checkoutMode === "hold" ? " The card is held, not charged, until the owner confirms the dates." : ""}`;
        }
        return out;
      },
    });
  }

  /** The page's cart, started here when its own chunk hasn't (yet). Null when the page has no cart settings. */
  const cart = (): CartApi | null => {
    const api = cartApi(doc);
    if (api || !cfg?.cart?.api) return api;
    startCart(doc, cfg);
    return cartApi(doc);
  };
  const noCart = { ok: false, message: "This page can't take orders. Open the item's page (its url from search_catalog) and try again there." };
  const cartJson = (c: Cart): Json => ({ count: c.count, total: c.total, items: c.items.map((l) => ({ title: l.title, priceId: l.priceId, quantity: l.quantity, ...(l.priceFormatted ? { price: l.priceFormatted } : {}) })) });

  register(doc, {
    name: "add_to_cart",
    description: "Add an item to this shop's cart by its priceId (from search_catalog, or check_dates for a stay). The visitor sees the same cart.",
    inputSchema: {
      type: "object",
      properties: {
        priceId: { type: "string", description: "The item's or variant's priceId." },
        quantity: { type: "number", description: "How many. Default 1; a stay is always 1." },
      },
      required: ["priceId"],
    },
    async execute(args) {
      const priceId = String(args?.priceId ?? "").trim();
      const quantity = args?.quantity == null ? 1 : Math.floor(Number(args.quantity));
      if (!priceId) return { ok: false, message: "Give a priceId from search_catalog." };
      if (!(quantity >= 1)) return { ok: false, message: "quantity must be 1 or more." };
      const api = cart();
      if (!api) return noCart;
      const stay = STAY_LINE.exec(priceId);
      let found: { row: Row; sold: Sold; variant?: Row } | null = null;
      try {
        found = stay ? await findRow(stay[1]!) : prices.get(priceId) ?? null;
      } catch (e) {
        return { ok: false, message: e instanceof Error ? e.message : "The shop could not be read." };
      }
      if (!found) return { ok: false, message: stay ? "No stay has that id. Call search_catalog for the ids." : "That priceId isn't one search_catalog gave. Search first, then add its priceId." };
      const { row, sold: c, variant } = found;
      if (row.checkoutMode === "request") return { ok: false, message: requestRefusal(row, c) };
      let line;
      if (stay) {
        if (quantity !== 1) return { ok: false, message: "A stay is added once: quantity 1." };
        if (row.agreementOffered) return { ok: false, message: `${row.title || "This stay"} needs the guest to sign a rental agreement before paying. Book it on its page${urlOf(row, c) ? ` (${urlOf(row, c)})` : ""} with the guest.` };
        line = { id: priceId, title: `${row.title || "Stay"}, ${stay[2]} to ${stay[3]}`, priceId, priceFormatted: "", priceAmount: 0, currency: String(row.currency || "usd"), quantity: 1 };
      } else {
        if (Array.isArray(row.calendar)) return { ok: false, message: "A stay needs dates: call check_dates and add the priceId it gives." };
        if (row.hasMultipleVariants && !variant) return { ok: false, message: "Pick one of the item's variants and add its priceId." };
        if (row.inStock === false || !inStock((variant ?? row).inventory)) return { ok: false, message: `${row.title || "That item"} is out of stock.` };
        // The button's own merge of a picked variant over its row (cart.ts `withVariant`), then the button's line.
        line = toCartLine(variant ? { ...row, ...variant, metadata: { ...(row.metadata || {}), priceId: variant.priceId } } : row, quantity);
        if (!line) return { ok: false, message: "This item isn't for sale yet." };
      }
      const now = await api.add(line);
      return { ok: true, message: `Added. Call checkout when the cart is ready.`, cart: cartJson(now) };
    },
  });

  register(doc, {
    name: "checkout",
    description:
      "Start checkout for this shop's cart: the same request the cart's checkout button sends. Opens the secure payment page (or the payment form on this page), where the buyer pays; nothing is charged by this tool. For a stay, put the booking form's other answers in details (guests; depositConsent: \"on\" when the guest agrees to a refundable hold).",
    inputSchema: {
      type: "object",
      properties: {
        details: { type: "object", additionalProperties: { type: "string" }, description: "The buyer's answers kept on the order (guests, a note)." },
        gateway: { type: "string", description: "A payment provider the site offers (paypal, square). Leave out for the site's own." },
      },
    },
    async execute(args) {
      const api = cart();
      if (!api) return noCart;
      const now = await api.get();
      if (!now.count) return { ok: false, message: "The cart is empty. Add something with add_to_cart first." };
      const details: Record<string, string> = {};
      // A stay's dates ride on the order as the booking form's own fields do.
      const stay = now.items.map((l) => STAY_LINE.exec(l.priceId)).find(Boolean);
      if (stay) Object.assign(details, { checkIn: stay[2]!, checkOut: stay[3]! });
      if (args?.details && typeof args.details === "object") for (const [k, v] of Object.entries(args.details as Json)) if (v != null && String(v).trim()) details[k] = String(v).trim();
      // The page's own checkout button decides where the buyer comes back to.
      const button = doc.querySelector('[data-cart="checkout"]');
      const out = await api.checkout({
        details: Object.keys(details).length ? details : undefined,
        gateway: typeof args?.gateway === "string" && args.gateway ? args.gateway : button?.getAttribute("data-cart-gateway") || undefined,
        success: button?.getAttribute("data-cart-success"),
        cancel: button?.getAttribute("data-cart-cancel"),
      });
      if (!out.ok) return out;
      if ("embedded" in out) return { ok: true, message: "The payment form is open on this page. The buyer pays there." };
      if ("preview" in out) return { ok: true, preview: out.preview, message: "This shop isn't live yet, so nothing was charged. The preview shows what the buyer would pay." };
      // Answer first, then go: the payment page carries its own tools for the pay step.
      win.setTimeout(() => win.location.assign(out.url), 0);
      return { ok: true, url: out.url, message: "Checkout is open at this address. The buyer pays there; nothing has been charged yet." };
    },
  });
}
