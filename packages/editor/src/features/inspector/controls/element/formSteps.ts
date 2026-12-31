/**
 * Forms asked one step at a time (`data-steps` on the form, `data-step` on each part): where an element sits in
 * one, and the "ask only if" test of a step (`field:service=roof`). Pure reads.
 */
import type { NodeHandle } from "@pagehub/engine";
import { plainText } from "./elementControlShared";

const isForm = (h: NodeHandle) => h.tag === "form" && (h.kind === "liquid-block" || h.kind === "element");

/** The form around `h`, or null. */
export function formAround(h: NodeHandle): NodeHandle | null {
  if (!h.alive) return null;
  let p = h.parent();
  while (p && !isForm(p)) p = p.parent();
  return p;
}

/** `off`: every question at once; `auto`: picking an answer moves on. */
export type StepsMode = "off" | "on" | "auto";

export function stepsMode(form: NodeHandle): StepsMode {
  const v = form.kind === "element" ? form.attr("data-steps") : form.args().find((a) => a.name === "data-steps")?.source;
  return v === undefined ? "off" : /^['"]?auto['"]?$/.test(v) ? "auto" : "on";
}

/** `inside`: could be made a step or a Next / Back button; `step`: is one (kept outside a stepped form, so it can be switched off). */
export function stepPlace(h: NodeHandle): "inside" | "step" | null {
  if (!h.alive || h.kind !== "element") return null;
  if (h.attr("data-step") !== undefined) return "step";
  const form = formAround(h);
  return form && stepsMode(form) !== "off" ? "inside" : null;
}

/** `h` sits inside a step, so it can't be one itself. */
export function insideStep(h: NodeHandle): boolean {
  for (let p = h.parent(); p && !isForm(p); p = p.parent()) if (p.kind === "element" && p.attr("data-step") !== undefined) return true;
  return false;
}

/** The form's questions before `step`: each field's name and the answers it offers (none = typed in). */
export function questionsBefore(form: NodeHandle, step: NodeHandle): Map<string, string[]> {
  const found = new Map<string, string[]>();
  // false = reached the step
  const walk = (h: NodeHandle): boolean => {
    for (const c of h.children()) {
      if (c === step) return false;
      const name = c.kind === "element" && ["input", "select", "textarea"].includes(c.tag) ? c.attr("name") : undefined;
      if (name && /^[\w.-]+$/.test(name) && !["hidden", "submit", "button", "file"].includes(c.attr("type") ?? "")) {
        const answers = found.get(name) ?? [];
        if (["radio", "checkbox"].includes(c.attr("type") ?? "")) answers.push(c.attr("value") ?? "on");
        else if (c.tag === "select") answers.push(...optionsOf(c));
        found.set(name, answers.filter((a) => a && !JOINED.test(a)));
      }
      if (!walk(c)) return false;
    }
    return true;
  };
  walk(form);
  return found;
}

function optionsOf(h: NodeHandle): string[] {
  return h.children().flatMap((c) => (c.tag === "option" ? [c.attr("value") ?? plainText(c.text())] : c.kind === "element" ? optionsOf(c) : []));
}

export interface StepTest {
  field: string;
  not: boolean;
  /** Empty: any answer. */
  answer: string;
}

/** What joins several tests: an answer holding one can't be matched. */
export const JOINED = /&&|\|\|/;

/** One question's test, or null for a test this can't show (several joined, numbers compared). */
export function parseStepTest(source: string): StepTest | null {
  const m = /^\s*(!?)field:([\w.-]+)(?:(!?=)(.+))?\s*$/.exec(source);
  if (!m || JOINED.test(source) || (m[1] && m[3])) return null;
  return { field: m[2]!, not: m[1] === "!" || m[3] === "!=", answer: (m[4] ?? "").trim() };
}

export const buildStepTest = (t: StepTest): string => (t.answer ? `field:${t.field}${t.not ? "!=" : "="}${t.answer}` : `${t.not ? "!" : ""}field:${t.field}`);
