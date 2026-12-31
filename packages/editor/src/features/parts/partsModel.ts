/**
 * What an item of a list is (a tab, a question, a slide), and the markup helpers that read and copy one. An item spans
 * every element that belongs to it (`nodes`: a tab's button and its content), so they move and go together. Lists are
 * found in the page's structure (`structure.ts`).
 */
import { applySplices, type EditorState, type NodeHandle } from "@pagehub/engine";

/** Where an item's name is written: a text node, or an attribute (an icon button's `aria-label`). */
export type ItemTitle = { text: NodeHandle } | { attr: string; on: NodeHandle };

export interface PartItem {
  label: string;
  /** One entry per column of the list (a tab: button, content); null where this item has none. */
  nodes: readonly (NodeHandle | null)[];
  /** Every place the name is written (a menu link: the bar and the phone menu). Empty: renaming sets `data-edit-name`. */
  titles: readonly ItemTitle[];
}

// ── reading markup ──────────────────────────────────────────────────────────────

const blank = (h: NodeHandle) => (h.kind === "text" && h.tag === "#text" && !h.text().trim()) || h.tag === "#comment";

/** Children that show something (blank text and comments skipped). */
export const kids = (h: NodeHandle): NodeHandle[] => h.children().filter((c) => !blank(c));
export const elements = (h: NodeHandle): NodeHandle[] => h.children().filter((c) => c.kind === "element");

/** The first descendant (document order) that passes, or null. */
export function find(h: NodeHandle, test: (x: NodeHandle) => boolean): NodeHandle | null {
  for (const c of h.children()) {
    if (test(c)) return c;
    const inner = find(c, test);
    if (inner) return inner;
  }
  return null;
}

export function findAll(h: NodeHandle, test: (x: NodeHandle) => boolean, out: NodeHandle[] = []): NodeHandle[] {
  for (const c of h.children()) {
    if (test(c)) out.push(c);
    findAll(c, test, out);
  }
  return out;
}

export const contains = (outer: NodeHandle, inner: NodeHandle): boolean => outer.path === inner.path && outer.range.from <= inner.range.from && inner.range.to <= outer.range.to;
export const hasClass = (h: NodeHandle, ...names: string[]): boolean => names.every((n) => h.classes().includes(n));
export const isClickable = (h: NodeHandle): boolean => h.kind === "element" && (h.tag === "a" || h.tag === "button");
/** An `<img>`, or the Liquid that prints one (`{{ … | image_tag }}`). */
export const isPicture = (h: NodeHandle): boolean => (h.kind === "element" ? h.tag === "img" || h.tag === "picture" || (h.tag === "figure" && !!find(h, isPicture)) : h.tag === "#output" && /\|\s*image_tag\b/.test(h.text()));

const ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " " };
const plain = (source: string) => source.replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/g, (_, e: string) => ENTITIES[e]!).replace(/\s+/g, " ").trim();

const SILENT: ReadonlySet<string> = new Set(["script", "style", "svg"]);
/** The first words inside an element, as a text node. */
export function firstText(h: NodeHandle): NodeHandle | null {
  if (h.kind === "text") return h.tag === "#text" && h.text().trim() ? h : null;
  if (SILENT.has(h.tag)) return null;
  for (const c of h.children()) {
    const t = firstText(c);
    if (t) return t;
  }
  return null;
}

const FIELDS: ReadonlySet<string> = new Set(["input", "textarea", "select"]);
export const isField = (h: NodeHandle): boolean => h.kind === "element" && FIELDS.has(h.tag) && h.attr("type") !== "hidden";

/** Where the name of a button, link, form field or list row is written. */
export function titleOf(h: NodeHandle | null | undefined): ItemTitle | null {
  if (!h) return null;
  if (isField(h)) {
    const attr = ["placeholder", "aria-label"].find((a) => h.attr(a)?.trim());
    return attr ? { attr, on: h } : null;
  }
  const text = firstText(h);
  if (text) return { text };
  if (h.kind !== "element") return null;
  const attr = ["aria-label", "alt"].find((a) => h.attr(a)?.trim());
  if (attr) return { attr, on: h };
  const picture = find(h, (x) => x.kind === "element" && x.tag === "img" && !!x.attr("alt")?.trim());
  return picture ? { attr: "alt", on: picture } : null;
}

export const titleText = (t: ItemTitle | null | undefined): string => (t ? plain("text" in t ? t.text.text() : (t.on.attr(t.attr) ?? "")) : "");

const LABEL_MAX = 32;
export const shorten = (s: string): string => (s.length > LABEL_MAX ? `${s.slice(0, LABEL_MAX - 1).trimEnd()}…` : s);

/** An item named by the text of `titled` (default: its first element), or by `fallback`. */
export function itemOf(nodes: readonly (NodeHandle | null)[], fallback: string, titled: readonly (NodeHandle | null)[] = nodes.slice(0, 1)): PartItem {
  const titles = titled.flatMap((h) => titleOf(h) ?? []);
  const first = nodes.find((n) => n);
  const own = first?.kind === "element" ? first.attr("data-edit-name")?.trim() : undefined;
  return { label: shorten(own || titleText(titles[0]) || fallback), nodes, titles };
}

// ── making markup ───────────────────────────────────────────────────────────────

/** `h`'s markup from column 0, with `edits` applied (each a node inside `h` and the source that replaces it). */
export function cloneMarkup(state: EditorState, h: NodeHandle, edits: readonly { node: NodeHandle; source: string }[] = []): string {
  const source = applySplices(h.text(), edits.map(({ node, source: insert }) => ({ from: node.range.from - h.range.from, to: node.range.to - h.range.from, insert })).sort((a, b) => a.from - b.from));
  const file = state.files.get(h.path)!;
  const indent = /^[ \t]*/.exec(file.slice(file.lastIndexOf("\n", h.range.from - 1) + 1))![0];
  return source
    .split("\n")
    .map((l, i) => (i && l.startsWith(indent) ? l.slice(indent.length) : l))
    .join("\n")
    .replace(/\s+data-edit-(?:id|name)="[^"]*"/g, "");
}
