/**
 * The default cart's checkout, loaded only when a buyer checks out: the session request, Stripe's payment form in
 * the page for a site that can take payment there, and the preview summary for a site that isn't live yet.
 */
import type { Cart, CheckoutOptions } from "./chunks/cart";
import { set } from "./state-store";

/** What checkout returns when the payment form shows in the page instead of on the payment provider's own page. */
export interface EmbeddedPay {
  clientSecret: string;
  publishableKey: string;
  /** The site's connected account the payment belongs to. */
  stripeAccount: string;
}

/**
 * A site that isn't live takes no money: the server prices the cart and answers what the buyer would pay instead of a
 * payment page. Amounts in minor units; `dueLater` is a stay's balance, `deposit` a refundable hold (0 for none).
 */
export interface CheckoutPreview {
  lines: { name: string; quantity: number; amount: number }[];
  dueToday: number;
  dueLater: number;
  deposit: number;
  currency: string;
}

/**
 * POSTs the lines (plus `body`) to `api`. Resolves to the URL to send the buyer to, the payment form to show when
 * the page has a `[data-cart-pay]` spot and the site can take payment in the page, or the preview of a site that isn't live.
 */
export async function requestCheckout(
  win: Window,
  api: string,
  body: Record<string, unknown> | undefined,
  cart: Cart,
  o: CheckoutOptions
): Promise<string | EmbeddedPay | { preview: CheckoutPreview }> {
  let d: any = null;
  try {
    const r = await fetch(api, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        ...body,
        items: cart.items.map((l) => ({ priceId: l.priceId, quantity: l.quantity })),
        successUrl: o.successUrl,
        cancelUrl: o.cancelUrl,
        promotionCode: o.promotionCode || undefined,
        gateway: o.gateway,
        details: o.details,
        embedded: !!win.document.querySelector("[data-cart-pay]") || undefined,
      }),
    });
    d = await r.json().catch(() => null);
  } catch {
    throw new Error("Couldn't reach checkout. Check your connection and try again.");
  }
  if (d?.clientSecret) return d as EmbeddedPay;
  if (d?.preview && typeof d.preview === "object") return { preview: d.preview as CheckoutPreview };
  if (d?.url) return String(d.url);
  if (d?.code === "invalid_promo") set("cart:promo-invalid", d.error || "That promo code isn't valid");
  throw new Error(d?.error || "Checkout didn't start. Try again in a moment.");
}

/** Stripe.js, pinned to the version whose `createEmbeddedCheckoutPage` matches the session's `ui_mode: "embedded_page"`. */
const STRIPE_JS = "https://js.stripe.com/endive/stripe.js";

let loading: Promise<any> | null = null;
let mounted: { destroy(): void } | null = null;

function stripeJs(win: Window): Promise<any> {
  const w = win as any;
  if (w.Stripe) return Promise.resolve(w.Stripe);
  loading ??= new Promise((resolve, reject) => {
    const s = win.document.createElement("script");
    s.src = STRIPE_JS;
    s.onload = () => (w.Stripe ? resolve(w.Stripe) : reject(new Error("no Stripe")));
    s.onerror = () => {
      loading = null;
      reject(new Error("no Stripe"));
    };
    win.document.head.appendChild(s);
  });
  return loading;
}

/**
 * Shows Stripe's payment form in `[data-cart-pay]` and opens the `<dialog>` around it, if any. Closing that dialog
 * removes the form, so the next checkout starts a fresh one. On payment Stripe sends the buyer to the session's
 * return page (`?checkout=success`), the same landing as the hosted page.
 */
export async function mountPay(win: Window, pay: EmbeddedPay): Promise<void> {
  const el = win.document.querySelector<HTMLElement>("[data-cart-pay]");
  if (!el || !pay.clientSecret || !pay.publishableKey || !pay.stripeAccount) throw new Error("Checkout didn't start. Try again in a moment.");
  let Stripe: any;
  try {
    Stripe = await stripeJs(win);
  } catch {
    throw new Error("The payment form didn't load. Check your connection and try again.");
  }
  mounted?.destroy();
  el.replaceChildren();
  const stripe = Stripe(pay.publishableKey, { stripeAccount: pay.stripeAccount });
  const checkout = await stripe.createEmbeddedCheckoutPage({ fetchClientSecret: async () => pay.clientSecret });
  checkout.mount(el);
  mounted = checkout;
  const dialog = el.closest("dialog");
  if (dialog && !dialog.open) dialog.showModal();
  dialog?.addEventListener(
    "close",
    () => {
      if (mounted !== checkout) return;
      checkout.destroy();
      mounted = null;
    },
    { once: true }
  );
}

const PREVIEW_ID = "ph-checkout-preview";

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: String(currency || "usd").toUpperCase() }).format((Number(amount) || 0) / 100);
  } catch {
    return ((Number(amount) || 0) / 100).toFixed(2);
  }
}

/**
 * The preview summary in a dialog of its own, over the cart: nothing was charged, what the buyer would pay, and that
 * buyers pay here once the site is live (its `og:site_name`). Inline styles, so it reads the same on every site.
 */
export function showPreview(win: Window, p: CheckoutPreview): HTMLDialogElement {
  const doc = win.document;
  doc.getElementById(PREVIEW_ID)?.remove();
  const site = doc.querySelector('meta[property="og:site_name"]')?.getAttribute("content")?.trim() || "this site";
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, style: string, text?: string) => {
    const n = doc.createElement(tag);
    n.setAttribute("style", style);
    if (text != null) n.textContent = text;
    return n;
  };
  const dialog = el("dialog", "max-width:min(420px,calc(100vw - 32px));width:100%;padding:24px;border:0;border-radius:12px;background:#fff;color:#1c1c1a;font:15px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.25)");
  dialog.id = PREVIEW_ID;
  dialog.setAttribute("aria-labelledby", PREVIEW_ID + "-title");
  dialog.setAttribute("closedby", "any");
  const title = el("h2", "margin:0 0 6px;font-size:18px;font-weight:600", "This is a preview. Nothing was charged.");
  title.id = PREVIEW_ID + "-title";
  const note = el("p", "margin:0 0 16px;color:#55554f", "Buyers pay here once " + site + " is live.");
  const table = el("table", "width:100%;border-collapse:collapse");
  const row = (label: string, value: string, strong = false) => {
    const tr = doc.createElement("tr");
    const weight = strong ? "font-weight:600;" : "";
    tr.append(el("td", weight + "padding:4px 0", label), el("td", weight + "padding:4px 0 4px 12px;text-align:right;white-space:nowrap", value));
    table.append(tr);
  };
  for (const l of Array.isArray(p.lines) ? p.lines : []) row(l.quantity > 1 ? l.name + " × " + l.quantity : String(l.name), money(l.amount, p.currency));
  row("Due today", money(p.dueToday, p.currency), true);
  if (p.dueLater) row("Due later", money(p.dueLater, p.currency));
  if (p.deposit) row("Refundable hold", money(p.deposit, p.currency));
  const close = el("button", "margin-top:20px;width:100%;padding:10px 16px;border:0;border-radius:8px;background:#1c1c1a;color:#fff;font:inherit;font-weight:600;cursor:pointer", "Close");
  close.type = "button";
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.append(title, note, table, close);
  doc.body.append(dialog);
  dialog.showModal?.();
  return dialog;
}
