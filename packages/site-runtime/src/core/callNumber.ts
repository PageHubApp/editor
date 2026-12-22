/**
 * Shows each visitor the tracking number for how they arrived, in place of the business's own number. The host decides
 * the numbers (`config.calls`); the page's markup needs nothing. `data-call-number` marks a number that isn't a link.
 */
import { visitTouches } from "./attribution";

/** One way a visit matches: every key must. `"*"` = the visit has it, a list = it is one of them (any case). */
export type SwapRule = Record<string, "*" | string[]>;

export interface CallsConfig {
  /** The business's own numbers as digits, as they show on the page. */
  main: string[];
  /** In the order to try: the first with a rule that matches the visit wins (`{}` matches everyone). */
  numbers: { tel: string; text: string; when: SwapRule[] }[];
}

const SEP = "[\\s().\u00b7\u2010-\u2015-]*";
/** Links whose number is not one to call, and text that isn't shown. */
const SKIP = 'script,style,textarea,a[href^="sms:"],a[href*="wa.me"],a[href*="whatsapp"]';

/** A number's digits, without the leading 1 of a US one. */
export const phoneDigits = (s: string) => s.replace(/%20/g, "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");

/** Finds any of these numbers (`phoneDigits` form) in text, however it is punctuated. Group 1 is the character before it: older Safari has no lookbehind. */
export const phonePattern = (digits: string[]) =>
  new RegExp(`(^|[^\\d+])(?:\\+?1${SEP}|\\+)?\\(?(?:${digits.map((d) => [...d].join(SEP)).join("|")})(?!\\d)`, "g");

/** `referrer`: the address is on that domain or under it; a name with no dot (`google`) is that site in any country. */
function onSite(address: string, sites: string[]) {
  try {
    const host = new URL(address).hostname;
    return sites.some((s) => (s.includes(".") ? host === s || host.endsWith("." + s) : new RegExp(`^(www\\.)?${s}\\.(com?\\.)?[a-z]+$`).test(host)));
  } catch {
    return false;
  }
}

const holds = (key: string, value: string | undefined, want: "*" | string[]) =>
  !!value && (want === "*" || (key === "referrer" ? onSite(value, want) : want.some((w) => w.toLowerCase() === value.toLowerCase())));

/** What to run over the page and each node added to it, or nothing when this visit keeps the page as it is. */
export function callSwap(doc: Document, calls: CallsConfig): ((node: ParentNode) => void) | undefined {
  const visit = visitTouches(doc)?.last ?? {};
  const number = calls.numbers.find((n) => n.when.some((rule) => Object.entries(rule).every(([k, want]) => holds(k, visit[k], want))));
  const main = calls.main.map(phoneDigits).filter((d) => d.length > 6);
  if (!number || !main.length) return;
  const shown = phonePattern(main);
  const swap = (s: string) => s.replace(shown, (_, before) => before + number.text);

  function rewrite(el: Element) {
    if (el.closest(SKIP)) return;
    const label = el.getAttribute("aria-label");
    if (label && swap(label) !== label) el.setAttribute("aria-label", swap(label));
    el.childNodes.forEach((c) => {
      if (c.nodeType === 1) rewrite(c as Element);
      else if (c.nodeType === 3 && swap(c.nodeValue!) !== c.nodeValue) c.nodeValue = swap(c.nodeValue!);
    });
  }

  return (node) => {
    const each = (selector: string, run: (el: Element) => void) => {
      if ((node as Element).matches?.(selector)) run(node as Element);
      node.querySelectorAll(selector).forEach(run);
    };
    each('a[href^="tel:"]', (a) => {
      if (!main.includes(phoneDigits(a.getAttribute("href")!.slice(4)))) return;
      a.setAttribute("href", "tel:" + number!.tel);
      rewrite(a);
    });
    each("[data-call-number]", rewrite);
  };
}
