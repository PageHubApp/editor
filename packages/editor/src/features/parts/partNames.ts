/**
 * What an element is called when nobody named it: its place in a list ("Pricing", "Pricing content", "Tab buttons"),
 * else what its tag, role or layout says ("Table", "Divider", "Row"). Null: nothing better than the element's own label.
 */
import type { NodeHandle } from "@pagehub/engine";
import { elements, find, firstText, hasClass, isClickable, shorten, titleOf, titleText } from "./partsModel";
import { isBox, isTrack, kindOf, listAt, opensOnFocus, type StructureList } from "./structure";

const TAGS: Readonly<Record<string, string>> = {
  header: "Header", footer: "Footer", nav: "Navigation", aside: "Sidebar", article: "Article", figure: "Figure", dialog: "Popup", table: "Table", thead: "Table head", tbody: "Table body", tfoot: "Table foot",
  tr: "Row", td: "Cell", th: "Column heading", li: "List item", summary: "Question", svg: "Icon", textarea: "Text box", select: "Select", option: "Option", label: "Label", blockquote: "Quote", iframe: "Embed", hr: "Divider",
};
const INPUTS: Readonly<Record<string, string>> = { email: "Email field", tel: "Phone field", number: "Number field", date: "Date field", file: "File upload", range: "Slider", checkbox: "Checkbox", radio: "Radio button", submit: "Submit button" };

const SPOTS: Readonly<Record<string, string>> = { "Embedded content": "Embed", Map: "Map" };

/** The word for a list, from what its items are and how they show. */
export function listWord(list: StructureList): string {
  const first = list.items[0]!.nodes[0]!;
  const other = list.items[0]!.nodes[1];
  const parent = list.parents[0]!;
  const kind = kindOf(first);
  if (kind === "details") return "Accordion";
  if (kind === "clickable" && other) return kindOf(other) === "clickable" ? "Navbar" : "Tabs";
  if (isTrack(parent)) return "Carousel";
  if (kind === "li") return parent.tag === "ol" ? "Numbered list" : "List";
  if (kind === "picture") return "Images";
  if (kind === "tr") return TAGS[parent.tag] ?? "Table";
  if (kind === "field") return "Fields";
  if (kind !== "clickable") return "";
  if (opensOnFocus(parent)) return "Options";
  if (list.items.every((i) => !firstText(i.nodes[0]!))) return "Icon buttons";
  return first.tag === "a" ? "Links" : "Buttons";
}

function layoutName(h: NodeHandle): string | null {
  const c = h.classes();
  if (c.includes("grid")) return "Grid";
  if (c.some((x) => /^(?:[a-z]+:)*columns-\d/.test(x))) return "Masonry";
  if (!c.includes("flex") && !c.includes("inline-flex")) return null;
  return !c.includes("flex-col") || c.some((x) => /^(?:sm|md|lg|xl|2xl):flex-row$/.test(x)) ? "Row" : "Column";
}

/** An element that shows a hidden one (`popover`, a menu opened by focus or hover), named by what it holds. */
function revealName(h: NodeHandle): string | null {
  const inside = elements(h);
  if (inside.some(isTrack)) return "Carousel";
  if (hasClass(h, "overflow-hidden") && inside.length === 1 && hasClass(inside[0]!, "w-max")) return "Marquee";
  if (h.attr("popover") !== undefined) return /cookie/i.test(`${h.attr("id")} ${h.attr("data-show-if")}`) ? "Cookie notice panel" : find(h, (x) => /^h[1-6]$/.test(x.tag)) ? "Popup panel" : "Menu panel";
  const hidden = inside.find((c) => c.attr("popover") !== undefined);
  if (hidden && hasClass(h, "contents")) return revealName(hidden)?.replace(/ panel$/, "") ?? null;
  return inside.some(isClickable) && inside.some((c) => c.classes().some((x) => /^group-(?:focus-within|hover|focus):/.test(x))) ? "Dropdown" : null;
}

function boxName(h: NodeHandle): string | null {
  const spot = h.attr("role") === "region" ? h.attr("aria-label") : undefined;
  if (spot) return SPOTS[spot] ?? spot.split(":")[0]!;
  if (h.attr("data-map") !== undefined) return "Map";
  if (h.attr("role") === "separator") return "Divider";
  if (hasClass(h, "badge")) return "Badge";
  if (hasClass(h, "alert") || h.attr("role") === "alert") return "Alert";
  const inside = elements(h);
  if (!inside.length && h.attr("aria-hidden") === "true") return "Spacer";
  if (hasClass(h, "rounded-full", "overflow-hidden")) return "Avatar";
  if (!inside.length && firstText(h)) return "Text";
  const field = inside.length === 2 && inside[0]!.tag === "label" ? inside[1]! : null;
  return revealName(h) ?? (field?.tag === "input" ? (INPUTS[field.attr("type") ?? ""] ?? "Field") : null);
}

/** A button by what pressing it does, when that is in the markup. */
function buttonName(h: NodeHandle): string | null {
  const step = h.attr("data-state-step");
  if (h.attr("data-carousel-prev") !== undefined || step?.includes(":-")) return "Previous button";
  if (h.attr("data-carousel-next") !== undefined || step) return "Next button";
  const command = h.attr("command");
  return !command ? null : /^(?:hide|close)/.test(command) ? "Close button" : "Open button";
}

/** `h`'s place in a list around it: an item, an item's content, the row holding the items. */
function placeInList(h: NodeHandle): string | null {
  for (let a = h.parent(); a; a = a.parent()) {
    const list = listAt(a);
    if (!list) continue;
    for (const item of list.items) {
      const column = item.nodes.indexOf(h);
      if (column < 0) continue;
      return column && kindOf(h) !== "clickable" ? `${item.label} content` : item.label;
    }
    const row = list.parents.indexOf(h);
    if (row >= 0) return isTrack(h) ? "Slides" : listWord(list) === "Tabs" ? (row ? "Tab contents" : "Tab buttons") : row ? "Menu links" : "Links";
  }
  return null;
}

export function partName(h: NodeHandle): string | null {
  if (!h.alive || h.kind !== "element") return null;
  const place = h.tag === "tr" && h.parent()?.tag === "thead" ? null : placeInList(h);
  if (place && !(isBox(h) && /^Box \d+$/.test(place))) return place;
  if (isTrack(h)) return "Slides";
  if (h.tag === "th") return shorten(titleText(titleOf(h))) || TAGS.th!;
  const list = listAt(h);
  const word = list && listWord(list);
  if (word) return word;
  if (h.tag === "button") return buttonName(h);
  if (h.tag === "tr" && h.parent()?.tag === "thead") return "Heading row";
  if (h.parent()?.tag === "details" && h.tag !== "summary") return "Answer";
  if (h.tag === "address" && h.attr("data-lat") !== undefined) return "Map pin";
  if (h.tag === "span" && h.attr("data-path") !== undefined) return "Map route";
  if (h.tag === "input") return INPUTS[h.attr("type") ?? ""] ?? null;
  return TAGS[h.tag] ?? (h.tag === "div" ? (boxName(h) ?? place ?? layoutName(h)) : null);
}
