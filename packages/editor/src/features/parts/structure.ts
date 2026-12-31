/**
 * Reads the lists on a page from the markup alone, with no per-component description:
 * - siblings of the same kind are a list (tab buttons, questions, slides, rows, cards);
 * - an item that points at another element by id (a tab's button) owns that element too;
 * - a second list with the same names in the same order is the same list shown twice when one of them is hidden some of
 *   the time (a menu bar and its phone menu); two that both show are two lists (a copied accordion).
 * `listAt(root)` answers for the smallest element holding all of a list's columns, so selecting it, or anything in it,
 * finds the list. Read once per parsed file (cached by tree node).
 */
import type { NodeHandle } from "@pagehub/engine";
import { contains, elements, find, isClickable, isPicture, isField, itemOf, kids, titleOf, titleText, type PartItem } from "./partsModel";

export interface StructureList {
  root: NodeHandle;
  /** The parent of each column's elements (the row of buttons; the panels' parent). */
  parents: readonly NodeHandle[];
  items: readonly PartItem[];
}

/** Attributes that name the element an item opens. */
const POINTERS = ["data-tab-target", "commandfor", "popovertarget", "aria-controls", "data-show-target"] as const;
/** How far above a list its other columns are looked for. */
const CLIMB = 4;
/** Kinds that are a list even with one item. */
const ALWAYS: ReadonlySet<string> = new Set(["details", "li", "tr"]);

/** Plain boxes: a list only when nothing says otherwise. Page sections and lines of text are never a list. */
const BOXES: ReadonlySet<string> = new Set(["div", "article", "figure"]);

export const kindOf = (h: NodeHandle): string => (isPicture(h) ? "picture" : isClickable(h) ? "clickable" : isField(h) ? "field" : h.kind === "element" && (ALWAYS.has(h.tag) || BOXES.has(h.tag)) ? h.tag : "");
export const isBox = (h: NodeHandle): boolean => BOXES.has(kindOf(h));

/** A row whose children sit side by side and scroll: its children are slides whatever they are. */
export const isTrack = (h: NodeHandle): boolean => h.kind === "element" && (h.attr("data-carousel") !== undefined || h.attr("data-carousel-track") !== undefined);
export const isSlideControl = (h: NodeHandle): boolean => h.kind === "element" && ["data-carousel-prev", "data-carousel-next", "data-carousel-dot"].some((a) => h.attr(a) !== undefined);

/** Boxes are a list when they are built alike (a grid's always are): two unlike halves of a card are not. */
function alike(parent: NodeHandle, list: readonly NodeHandle[]): boolean {
  if (parent.classes().includes("grid")) return true;
  const first = new Set(list[0]!.classes());
  return list.every((h) => {
    const mine = h.classes();
    const shared = mine.filter((c) => first.has(c)).length;
    return first.size > 0 && shared / (mine.length + first.size - shared) >= 0.6;
  });
}

/** What an item is called when it has no short name of its own. */
const nounOf = (h: NodeHandle): string => (h.parent() && isTrack(h.parent()!) ? "Slide" : kindOf(h) === "picture" ? "Image" : h.tag === "tr" ? "Row" : isBox(h) ? "Box" : "Item");
/** A box is named by its heading, or by its text when that is one short line; a paragraph is not a name. */
function boxed(item: PartItem, h: NodeHandle, fallback: string): PartItem {
  if (!isBox(h)) return item;
  const heading = find(h, (x) => /^h[1-6]$/.test(x.tag));
  const named = heading ? itemOf([h], fallback, [heading]) : item;
  return named.label.endsWith("…") || (!heading && elements(h).length) ? { ...item, label: h.attr("data-edit-name")?.trim() || fallback, titles: [] } : named;
}

/** `parent`'s children when they are all of one kind (a heading may come first), else null. */
export function repeated(parent: NodeHandle): NodeHandle[] | null {
  if (parent.kind === "liquid-tag" || parent.kind === "text") return null;
  const all = kids(parent);
  if (isTrack(parent)) return all.length && all.every((c) => c.kind === "element" || isPicture(c)) ? all : null;
  const list = all.length > 2 && /^h[1-6]$/.test(all[0]!.tag) ? all.slice(1) : all;
  const kind = list[0] ? kindOf(list[0]) : "";
  if (!kind || !list.every((c) => kindOf(c) === kind) || list.some(isSlideControl)) return null;
  if (BOXES.has(kind) && !alike(parent, list)) return null;
  return list.length > 1 || ALWAYS.has(kind) ? list : null;
}

const pointsAt = (h: NodeHandle): string | null => (h.kind === "element" ? (POINTERS.map((a) => h.attr(a)).find(Boolean) ?? null) : null);

/** The elements a list's items open, one each and all different; null when they don't. */
function targetsOf(scope: NodeHandle, list: readonly NodeHandle[]): NodeHandle[] | null {
  const ids = list.map(pointsAt);
  if (ids.some((id) => !id) || new Set(ids).size !== ids.length) return null;
  const out = ids.map((id) => find(scope, (x) => x.kind === "element" && x.attr("id") === id));
  return out.every((t): t is NodeHandle => !!t && !list.some((i) => contains(i, t))) ? (out as NodeHandle[]) : null;
}

const names = (list: readonly NodeHandle[]) => list.map((h) => titleText(titleOf(h)));

/** `h`, or something around it inside `scope`, is out of sight at some size or until it is opened. */
function sometimesHidden(h: NodeHandle, scope: NodeHandle): boolean {
  for (let a: NodeHandle | null = h; a && a !== scope; a = a.parent()) if (isHiddenPart(a) || a.classes().some((c) => /(?:^|:)hidden$/.test(c))) return true;
  return false;
}

/** Another list under `scope` with the same names in the same order, one of the two hidden some of the time. */
function mirrorOf(scope: NodeHandle, list: readonly NodeHandle[]): NodeHandle[] | null {
  const want = names(list);
  if (want.some((n) => !n)) return null;
  const mine = list[0]!.parent()!;
  const hidden = sometimesHidden(mine, scope);
  const same = (p: NodeHandle) => {
    const other = p === mine || !(hidden || sometimesHidden(p, scope)) ? null : repeated(p);
    return !!other && other.length === want.length && names(other).every((n, i) => n === want[i]);
  };
  const p = find(scope, same);
  return p && repeated(p);
}

function readFrom(parent: NodeHandle): StructureList | null {
  const list = repeated(parent);
  if (!list) return null;
  const pointing = list.every(pointsAt);
  let scope: NodeHandle | null = parent;
  for (let i = 0; scope && i < CLIMB; i++, scope = scope.parent()) {
    const other = pointing ? targetsOf(scope, list) : mirrorOf(scope, list);
    if (!other) continue;
    const items = list.map((h, k) => itemOf([h, other[k]!], `${nounOf(h)} ${k + 1}`, pointing ? [h] : [h, other[k]!]));
    return { root: scope, parents: [parent, other[0]!.parent()!], items };
  }
  // a track's arrows and dots sit beside it: the box holding them all is the carousel
  const around = isTrack(parent) ? parent.parent() : null;
  const root = around && find(around, (x) => isSlideControl(x) && !contains(parent, x)) ? around : parent;
  return { root, parents: [parent], items: list.map((h, k) => boxed(itemOf([h], `${nounOf(h)} ${k + 1}`), h, `${nounOf(h)} ${k + 1}`)) };
}

const cache = new WeakMap<NodeHandle, { node: unknown; list: StructureList | null }>();

/** The list whose root is exactly `root`, or null. */
export function listAt(root: NodeHandle): StructureList | null {
  if (!root.alive || root.kind === "text") return null;
  const node = root.node();
  const hit = cache.get(root);
  if (hit && hit.node === node) return hit.list;
  // Columns that belong together (a button and what it opens) say more than siblings that merely look alike, so a
  // list spanning several places inside `root` wins over reading `root`'s own children as one.
  const spanning = (h: NodeHandle, depth: number): StructureList | null => {
    for (const c of elements(h)) {
      const found = readFrom(c);
      if (found?.root === root) return found;
      const inner = depth < CLIMB && found?.root !== c ? spanning(c, depth + 1) : null;
      if (inner) return inner;
    }
    return null;
  };
  const own = readFrom(root);
  const list = spanning(root, 1) ?? (own?.root === root ? own : null);
  cache.set(root, { node, list });
  return list;
}

/** The nearest list `h` belongs to: its own, or the closest one around it. */
export function listAround(h: NodeHandle): StructureList | null {
  for (let a: NodeHandle | null = h; a; a = a.parent()) {
    const list = listAt(a);
    if (list) return list;
  }
  return null;
}

/** A box of boxes says so only for itself and its boxes; for everything deeper the next list out is the useful one. */
function listsAbove(h: NodeHandle): StructureList | null {
  for (let a: NodeHandle | null = h; a; a = a.parent()) {
    const list = listAt(a);
    if (list && (!isBox(list.items[0]!.nodes[0]!) || list.items[0]!.nodes.length > 1 || isTrack(list.parents[0]!) || a === h || a === h.parent())) return list;
  }
  return null;
}

/** The list the sidebar shows for `h`: one it belongs to, else the only one inside it (a dropdown's options). */
export function listFor(h: NodeHandle): StructureList | null {
  const own = listsAbove(h);
  if (own || h.kind !== "element") return own;
  // a menu's own button shows what is in the menu
  const menu = isClickable(h) ? hiddenPartOf(h) : null;
  if (menu) return listAt(menu) ?? listInside(menu);
  return BOXES.has(h.tag) || h.tag === "nav" ? listInside(h) : null;
}

function listInside(h: NodeHandle): StructureList | null {
  const inside: StructureList[] = [];
  const look = (x: NodeHandle, depth: number): void => {
    for (const c of elements(x)) {
      const list = listAt(c);
      if (list && !isBox(list.items[0]!.nodes[0]!)) inside.push(list);
      else if (list && isTrack(list.parents[0]!)) inside.push(list);
      else if (depth < CLIMB) look(c, depth + 1);
    }
  };
  look(h, 1);
  return inside.length === 1 ? inside[0]! : null;
}

export const opensOnFocus = (h: NodeHandle) => h.classes().some((c) => /^group-(?:focus-within|hover|focus):/.test(c));
export const isHiddenPart = (h: NodeHandle): boolean => h.kind === "element" && (h.tag === "dialog" || h.attr("popover") !== undefined || (h.tag === "div" && h.classes().includes("hidden") && opensOnFocus(h)));

/** The popup or menu `h` is in, or sits beside in the same wrapper: what "Open on page" opens. */
export function hiddenPartOf(h: NodeHandle): NodeHandle | null {
  for (let a: NodeHandle | null = h; a; a = a.parent()) {
    if (isHiddenPart(a)) return a;
    const beside = a.kind === "element" && (a.classes().includes("contents") || a.classes().includes("group")) ? elements(a).find(isHiddenPart) : undefined;
    if (beside) return beside;
  }
  return null;
}

/** The tab a button opens, by name; null when `h` isn't a tab's button. */
export function tabOpenedBy(h: NodeHandle): string | null {
  if (!h.alive || h.kind !== "element" || h.attr("data-tab-target") === undefined) return null;
  return listAround(h)?.items.find((i) => i.nodes[0] === h && i.nodes[1])?.label ?? null;
}
