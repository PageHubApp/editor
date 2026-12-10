import { set } from "../state-store";

/**
 * `data-date-range="<name>"` on a calendar: tap a check-in day, then a check-out day.
 *
 * Days are `[data-date="YYYY-MM-DD"]` buttons with the night's `data-price` (minor units); a booked night carries
 * `data-booked` and can only be a check-out day. Every night of the stay (check-in up to, not including, check-out)
 * must be open, else the tap starts a new stay. The picked days get `data-range="start|in|end"` for styling, and the
 * dates land in the inputs named by `data-date-range-in` / `-out` (default `checkIn` / `checkOut`) inside the
 * calendar's form. State keys for the summary: `<name>:in`, `<name>:out` ("Sun, Nov 1"), `<name>:nights`
 * ("2 nights"), `<name>:total` ("$420.00" in `data-currency`, default usd).
 *
 * Stay rules, all optional: a night's `data-min-stay` is the fewest nights a stay starting there can have,
 * `data-no-checkin="true"` can't start a stay, `data-no-checkout="true"` can't end one. A tap that breaks one sets `<name>:hint` with
 * the reason. `data-fee` on the calendar (minor units) is added once to the total, `data-tax-percent` is charged on the
 * nights and fee, and the checkout enforces the same rules. `data-weekly-percent` (from 7 nights) and
 * `data-monthly-percent` (from 28, instead of the weekly one) take that percent off the nights only, before the fee and
 * tax, and set `<name>:saved` ("You save $84.00 on a weekly stay"). The server's total is the one charged. `data-date-range-url` starts from a stay in the page's URL
 * (`?checkIn=&checkOut=`, the input names), ignored unless it passes the same rules.
 *
 * Part payment, optional: `data-part-percent` (1 to 99) with `data-balance-days` (how long before check-in the balance
 * falls due). A stay check-in far enough off sets `<name>:today`, `<name>:balance` and `<name>:due` ("March 3, 2027"),
 * and makes the page's `cardConsent` box required; any other stay disables that box. Same split and rule as checkout.
 * `data-part-by-link="true"`, or the guest picking `payBy=bank` in the form, sets `<name>:link`: no card is saved, the
 * balance comes as a pay link, and the `cardConsent` box isn't needed.
 *
 * Card fee, optional: `data-card-fee-percent` (above 0, up to 10) adds that percent of the stay to the total and sets
 * `<name>:cardFee`, unless the form's `payBy` radio says `bank`. The split scales the fee like every other line.
 */
export function mount(root: Element) {
  const name = root.getAttribute("data-date-range") || "dates";
  const scope = root.closest("form") ?? root;
  const input = (n: string) => scope.querySelector<HTMLInputElement>('input[name="' + n + '"]');
  const inEl = input(root.getAttribute("data-date-range-in") || "checkIn");
  const outEl = input(root.getAttribute("data-date-range-out") || "checkOut");
  const cells = () => [...root.querySelectorAll<HTMLElement>("[data-date]")];
  const day = (iso: string) => new Date(iso + "T12:00:00Z");
  const label = (iso: string) => day(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  let start = "";
  let end = "";
  let hint = "";
  const fee = Number(root.getAttribute("data-fee")) || 0;
  const taxPercent = Number(root.getAttribute("data-tax-percent")) || 0;
  /** A percent the host can mean: above 0 and under 100. */
  const rate = (attr: string) => {
    const n = Number(root.getAttribute(attr));
    return n > 0 && n < 100 ? n : 0;
  };
  const weekly = rate("data-weekly-percent");
  const monthly = rate("data-monthly-percent");
  const partPercent = rate("data-part-percent");
  const balanceDays = Number(root.getAttribute("data-balance-days")) || 0;
  const cardFeePercent = Math.min(10, Math.max(0, Number(root.getAttribute("data-card-fee-percent")) || 0));
  const partByLink = root.getAttribute("data-part-by-link") === "true";
  const payByBank = () => document.querySelector<HTMLInputElement>('input[name="payBy"]:checked')?.value === "bank";
  const flagged = (el: Element | null, attr: string) => el?.getAttribute(attr) === "true";
  const cellOn = (iso: string) => root.querySelector<HTMLElement>('[data-date="' + iso + '"]');

  /** The nights from `a` up to (not including) `b`, or null when one is booked or missing. */
  const nights = (a: string, b: string): HTMLElement[] | null => {
    const byDate = new Map(cells().map((c) => [c.getAttribute("data-date")!, c]));
    const out: HTMLElement[] = [];
    for (let d = day(a); d < day(b); d.setUTCDate(d.getUTCDate() + 1)) {
      const c = byDate.get(d.toISOString().slice(0, 10));
      if (!c || c.hasAttribute("data-booked")) return null;
      out.push(c);
    }
    return out;
  };

  const render = () => {
    const stay = start && end ? nights(start, end) ?? [] : [];
    for (const c of cells()) {
      const d = c.getAttribute("data-date")!;
      const r = d === start ? "start" : d === end ? "end" : start && end && d > start && d < end ? "in" : "";
      r ? c.setAttribute("data-range", r) : c.removeAttribute("data-range");
      c.setAttribute("aria-pressed", String(!!r));
    }
    if (inEl) inEl.value = start;
    if (outEl) outEl.value = end;
    const n = stay.length;
    // The percent for a stay this long, off the nights only: the same rounding as the checkout's.
    const monthlyStay = n >= 28 && monthly > 0;
    const percent = monthlyStay ? monthly : n >= 7 ? weekly : 0;
    const nightsSum = stay.reduce((s, c) => s + (Number(c.getAttribute("data-price")) || 0), 0);
    const saved = percent ? Math.round((nightsSum * percent) / 100) : 0;
    const subtotal = nightsSum - saved + (n ? fee : 0);
    const tax = Math.round((subtotal * taxPercent) / 100);
    // The card fee is a percent of the stay with its tax, as checkout adds it. Paying by bank has none.
    const bank = payByBank();
    const cardFee = n && !bank ? Math.round(((subtotal + tax) * cardFeePercent) / 100) : 0;
    const cents = subtotal + tax + cardFee;
    // Each line is scaled on its own, as the checkout's split does. Stripe won't charge a part under about 50 cents.
    const dueOn = start ? new Date(day(start).getTime() - balanceDays * 86_400_000).toISOString().slice(0, 10) : "";
    const part = (amount: number) => Math.round((amount * partPercent) / 100);
    const first = part(nightsSum - saved) + (n ? part(fee) : 0) + part(tax) + part(cardFee);
    const split = !!n && !!partPercent && new Date().toISOString().slice(0, 10) <= dueOn && first >= 50 && cents - first >= 50;
    const link = split && (partByLink || bank);
    const consent = document.querySelector<HTMLInputElement>('input[name="cardConsent"]');
    if (consent) {
      consent.required = split && !link;
      consent.disabled = !split || link;
    }
    // Minor units, with the currency's own digit count (JPY has 0, USD 2; Stripe keeps ISK and UGX at 2).
    const money = (c: number) => {
      const code = (root.getAttribute("data-currency") || "usd").toUpperCase();
      try {
        const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: code });
        const digits = code === "ISK" || code === "UGX" ? 2 : fmt.resolvedOptions().maximumFractionDigits ?? 2;
        return fmt.format(c / 10 ** digits);
      } catch {
        return (c / 100).toFixed(2);
      }
    };
    const total = money(cents);
    set(name + ":in", start ? label(start) : undefined);
    set(name + ":out", end ? label(end) : undefined);
    set(name + ":nights", n ? n + (n === 1 ? " night" : " nights") : undefined);
    set(name + ":total", n ? total : undefined);
    set(name + ":saved", saved ? "You save " + money(saved) + " on a " + (monthlyStay ? "monthly" : "weekly") + " stay" : undefined);
    set(name + ":today", split ? money(first) : undefined);
    set(name + ":balance", split ? money(cents - first) : undefined);
    set(name + ":cardFee", cardFee ? money(cardFee) : undefined);
    set(name + ":link", link ? "1" : undefined);
    set(name + ":due", split ? day(dueOn).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : undefined);
    set(name + ":hint", hint || undefined);
  };

  if (root.hasAttribute("data-date-range-url")) {
    const q = new URLSearchParams(location.search);
    const a = q.get(root.getAttribute("data-date-range-in") || "checkIn") || "";
    const b = q.get(root.getAttribute("data-date-range-out") || "checkOut") || "";
    const first = cellOn(a);
    const stay = first && b > a && !flagged(first, "data-no-checkin") ? nights(a, b) : null;
    if (stay && stay.length >= (Number(first!.getAttribute("data-min-stay")) || 0) && !flagged(cellOn(b), "data-no-checkout")) {
      start = a;
      end = b;
    }
  }

  root.addEventListener("click", (e) => {
    const c = (e.target as Element).closest?.<HTMLElement>("[data-date]");
    if (!c || !root.contains(c)) return;
    e.preventDefault();
    const d = c.getAttribute("data-date")!;
    const open = !c.hasAttribute("data-booked");
    hint = "";
    const stay = start && !end && d > start ? nights(start, d) : null;
    const min = start ? Number(cellOn(start)?.getAttribute("data-min-stay")) || 0 : 0;
    if (stay && flagged(c, "data-no-checkout")) hint = "You can't check out on " + label(d) + ". Pick another day.";
    else if (stay && stay.length < min) hint = "A stay from " + label(start) + " is at least " + min + " nights.";
    else if (stay) end = d;
    else if (open && flagged(c, "data-no-checkin")) hint = "You can't check in on " + label(d) + ". Pick another day.";
    else if (open) (start = d), (end = "");
    render();
  });
  // Card or bank changes the total (the card fee) and whether a split needs the card box.
  document.addEventListener("change", (e) => {
    if (root.isConnected && (e.target as HTMLInputElement | null)?.name === "payBy") render();
  });
  render();
}
