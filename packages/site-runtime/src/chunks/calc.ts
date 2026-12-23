import { CALC_VALUE, STEP_OFF } from "../fieldMarks";
import { evalFormula } from "../formula";
import { notify, settling, subscribe } from "../state-store";
import { watchFields } from "./state";

const DAY_MS = 86_400_000;
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const amountOf = (el: Element) => Number(el.getAttribute("data-amount")) || 0;
/** `"3"` counts as 3 and `"roof"` stays a word. A blank is null, which counts as 0. */
const plain = (v: string) => (v.trim() === "" ? null : Number.isNaN(Number(v)) ? v : Number(v));
/** A field name as a formula writes it: `roof-size` is `roof_size`. */
const nameOf = (name: string) => name.replace(/[^\w$]+/g, "_").replace(/^_+|_+$/g, "");

/** A form's answers by name, plus `<name>_amount` (what the pick is worth), `_count` and `_days` (from today), as in a custom tool. */
function answersOf(scope: ParentNode): Record<string, unknown> {
  const groups = new Map<string, Field[]>();
  for (const el of scope.querySelectorAll<Field>("input[name],select[name],textarea[name]")) {
    const name = nameOf(el.name);
    if (name && !el.hasAttribute("data-calc")) groups.set(name, [...(groups.get(name) ?? []), el]);
  }
  const values: Record<string, unknown> = {};
  for (const [name, all] of groups) {
    const els = all.filter((e) => !e.disabled && !e.hasAttribute(STEP_OFF));
    const first = all[0]!;
    const el = els[0];
    const ticks = first.type === "checkbox" || first.type === "radio";
    values[name] = plain(el?.value ?? "");
    if (ticks || first.tagName === "SELECT") {
      const on = ticks ? (els as HTMLInputElement[]).filter((e) => e.checked) : [...((el as HTMLSelectElement | undefined)?.selectedOptions ?? [])];
      if (ticks) values[name] = first.type === "radio" ? plain(on[0]?.value ?? "") : all.length > 1 ? on.map((e) => e.value) : on.length > 0;
      values[name + "_amount"] = on.reduce((sum, o) => sum + amountOf(o), 0);
      values[name + "_count"] = on.filter((o) => o.value).length;
    }
    if (first.type === "date") {
      const now = new Date();
      values[name + "_days"] = el?.value ? Math.round((Date.parse(el.value) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / DAY_MS) : null;
    }
  }
  return values;
}

/** The answer as a visitor reads it. A whole amount of money has no cents. */
function words(value: unknown, el: Element): string {
  if (typeof value !== "number") return typeof value === "object" ? "" : String(value);
  const format = el.getAttribute("data-calc-format");
  const rounded = +value.toFixed(2);
  const attr = (name: string) => el.closest(`[${name}]`)?.getAttribute(name);
  try {
    const options: Intl.NumberFormatOptions = format === "money" ? { style: "currency", currency: attr("data-currency") || "USD" } : {};
    if (Number.isInteger(rounded)) options.maximumFractionDigits = 0;
    return new Intl.NumberFormat(attr("lang") || "en-US", options).format(rounded) + (format === "percent" ? "%" : "");
  } catch {
    return String(rounded);
  }
}

const started = new WeakSet<ParentNode>();

/**
 * `data-calc="sqft * 2.5 + size_amount"`: a number or word worked out from the form's answers, kept up to date. A field
 * (a hidden input) holds it, so it is sent with the form and the formulas after it can use its name; any other element
 * shows it. Blank while it can't be worked out.
 */
export function mount(el: Element) {
  const scope: ParentNode = el.closest("form") ?? el.ownerDocument;
  if (started.has(scope)) return;
  started.add(scope);
  watchFields();
  const run = settling(() => {
    const values = answersOf(scope);
    let changed = false;
    for (const out of scope.querySelectorAll<HTMLElement>("[data-calc]")) {
      const result = evalFormula(out.getAttribute("data-calc")!, values);
      const value = result == null || (typeof result === "number" && !Number.isFinite(result)) ? "" : result;
      const raw = String(value);
      if ("value" in out && out.hasAttribute("name")) {
        // NaN, so a number made from one that can't be worked out is blank too.
        values[nameOf(out.getAttribute("name")!)] = value === "" ? NaN : value;
        if (out.getAttribute(CALC_VALUE) === raw) continue;
        out.setAttribute(CALC_VALUE, raw);
        (out as HTMLInputElement).value = out.hasAttribute("data-calc-format") ? words(value, out) : raw;
        changed = true;
      } else {
        const text = words(value, out);
        if (out.textContent !== text) out.textContent = text;
      }
    }
    if (changed) notify();
  });
  subscribe(run);
  run();
}
