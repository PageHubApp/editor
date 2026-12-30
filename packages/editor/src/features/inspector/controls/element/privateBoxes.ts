/**
 * A form's private boxes: the names in `{% form 'x', private: 'license_number' %}`, whose answers the host encrypts
 * when they arrive. The list is on the form tag, so a box's own switch edits its form.
 */
import type { NodeHandle } from "@pagehub/engine";

const argSource = (form: NodeHandle, name: string) => form.args().find((a) => a.name === name)?.source;

/** The names in the form's `private:` list. */
export function privateNames(form: NodeHandle): string[] {
  const m = /^(['"])(.*)\1$/.exec(argSource(form, "private")?.trim() ?? "");
  return m ? m[2]!.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

/** A name the form tag can list: written in the page, and free of what would end the list or the string. */
const listable = (name: string | undefined): name is string => !!name && !/[{},'"]/.test(name);

/** The form a box can be private in, or null: a named box in a `{% form %}` that goes to the inbox. Files can't be encrypted. */
export function privateFormOf(box: NodeHandle): NodeHandle | null {
  if (!box.alive || box.kind !== "element" || !listable(box.attr("name") ?? undefined)) return null;
  if (["hidden", "submit", "button", "reset", "image", "file"].includes(box.attr("type") ?? "")) return null;
  let p = box.parent();
  while (p && !(p.kind === "liquid-block" && p.tag === "form")) p = p.parent();
  // A form that writes a collection row or takes a booking request can't have them.
  return p && !argSource(p, "map") && !argSource(p, "request") ? p : null;
}

function boxNames(h: NodeHandle, into = new Set<string>()): Set<string> {
  for (const c of h.children()) {
    if (c.kind === "element" && c.attr("name")) into.add(c.attr("name")!);
    boxNames(c, into);
  }
  return into;
}

/** The `private` argument's new source with `name` in or out ("" removes it). Names no box has any more are dropped. */
export function privateArg(form: NodeHandle, name: string, on: boolean): string {
  const boxes = boxNames(form);
  const names = privateNames(form).filter((n) => n !== name && boxes.has(n));
  if (on) names.push(name);
  return names.length ? `'${names.join(",")}'` : "";
}
