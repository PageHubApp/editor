import { STEP_OFF } from "../fieldMarks";
import { isAgentSubmit } from "../formPost";
import { notify, settling, subscribe, test } from "../state-store";
import { watchFields } from "./state";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const FIELDS = "input,select,textarea,button";

/** Switches a step's fields off or back on. Off, they aren't required, sent or counted. Says whether anything changed. */
function setOff(step: Element, off: boolean): boolean {
  let changed = false;
  for (const el of step.querySelectorAll<Field>(FIELDS)) {
    if (off ? el.disabled : !el.hasAttribute(STEP_OFF)) continue;
    el.disabled = off;
    el.toggleAttribute(STEP_OFF, off);
    changed = true;
  }
  return changed;
}

const firstBad = (step: Element) => [...step.querySelectorAll<Field>("input,select,textarea")].find((el) => !el.checkValidity());

/**
 * `<form data-steps>` shows its `[data-step]` children one at a time. `data-step-next` checks the step on screen first;
 * a step whose `data-step-if` (the `data-state-show` syntax) doesn't hold is left out. `data-steps="auto"` moves on when
 * a pointer picks a radio, unless the step asks something else too.
 */
export function mount(el: Element) {
  const form = el as HTMLFormElement;
  const steps = [...form.querySelectorAll<HTMLElement>("[data-step]")];
  if (form.tagName !== "FORM" || !steps.length) return;
  watchFields();
  let at = steps[0]!;
  const active = () => steps.filter((s) => !s.getAttribute("data-step-if") || test(s.getAttribute("data-step-if")!));
  const outside = (sel: string) => [...form.querySelectorAll<HTMLElement>(sel)].filter((b) => !b.closest("[data-step]"));

  const paint = settling(() => {
    const on = active();
    let changed = false;
    for (const s of steps) changed = setOff(s, !on.includes(s)) || changed;
    // The step on screen no longer applies: the one before it does.
    if (!on.includes(at)) at = steps.slice(0, steps.indexOf(at)).reverse().find((s) => on.includes(s)) ?? on[0] ?? at;
    for (const s of steps) s.hidden = s !== at;
    const n = on.indexOf(at) + 1;
    const last = n === on.length;
    outside("[data-step-back]").forEach((b) => (b.hidden = n <= 1));
    outside("[data-step-next]").forEach((b) => (b.hidden = last));
    outside('[type="submit"],button:not([type])').forEach((b) => (b.hidden = !last));
    form.querySelectorAll("[data-step-label]").forEach((l) => {
      const text = (l.getAttribute("data-step-label") || "Step {n} of {total}").replace("{n}", String(n)).replace("{total}", String(on.length));
      if (l.textContent !== text) l.textContent = text;
    });
    form.querySelectorAll<HTMLProgressElement>("[data-step-progress]").forEach((p) => {
      p.max = on.length;
      p.value = n;
    });
    if (changed) notify();
  });

  function go(to: HTMLElement | undefined) {
    if (!to || to === at) return;
    at = to;
    paint();
    // The question is announced, and brought back into view when the last step was taller than the screen.
    const heading = at.querySelector<HTMLElement>("legend,h1,h2,h3,h4") ?? at;
    heading.tabIndex = -1;
    heading.style.outline = "none";
    heading.focus({ preventScroll: true });
    if (at.getBoundingClientRect().top < 0) at.scrollIntoView({ block: "start" });
  }
  const move = (by: number) => {
    const on = active();
    go(on[on.indexOf(at) + by]);
  };
  const next = () => {
    const bad = firstBad(at);
    bad ? bad.reportValidity() : move(1);
  };

  let picked = 0;
  form.addEventListener("pointerup", () => (picked = Date.now()));
  form.addEventListener("click", (e) => {
    const t = e.target as Element;
    if (t.closest("[data-step-next]")) return next();
    if (t.closest("[data-step-back]")) return move(-1);
    // Arrow keys pick a radio too, while the visitor is still reading: only a pointer moves on.
    const radio = form.getAttribute("data-steps") === "auto" && Date.now() - picked < 700 ? t.closest<HTMLInputElement>('input[type="radio"]') : null;
    if (radio && at.contains(radio) && active().at(-1) !== at && ![...at.querySelectorAll<Field>("input,select,textarea")].some((f) => f.name !== radio.name && f.type !== "hidden")) setTimeout(next, 200);
  });

  // The browser can't point at a required field on a hidden step, so the checks are done here.
  form.noValidate = true;
  form.addEventListener(
    "submit",
    (e) => {
      if (isAgentSubmit(form, e)) return; // it fills every field at once
      const on = active();
      const stop = () => (e.preventDefault(), e.stopImmediatePropagation());
      if (at !== on.at(-1)) return stop(), next(); // Enter, before the end
      const wrong = on.find(firstBad);
      if (!wrong) return;
      stop();
      go(wrong);
      firstBad(wrong)?.reportValidity();
    },
    true,
  );
  subscribe(paint);
  paint();
  form.setAttribute("data-steps-on", "");
}
