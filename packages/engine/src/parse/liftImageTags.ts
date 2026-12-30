/**
 * Pictures written as `{{ id | image_url: … | image_tag: … }}` become plain `<img>` elements.
 *
 * The editor selects elements. An `image_tag` output prints an `<img>` the source has no element for, so a click on it
 * selects the box around it and the picture can't be swapped, styled or moved. Files therefore open with it written
 * out; the stored text changes when that file is next saved. The page renders the same either way:
 *
 *   {{ 'a1' | image_url: width: 800 | image_tag: alt: 'Shop', class: 'w-full' }}
 *   <img src="{{ 'a1' | image_url: width: 800 }}" alt="Shop" loading="lazy" class="w-full">
 *
 * `image_tag` prints nothing for a blank value, so a picture read from a variable (a logo, an entry's photo) sits in an
 * `{% if … != blank %}`. An output that can't be written out exactly is left as it is.
 */
import type { Environment } from "./environment";
import { NodeTypes, allNodes, elementName, isElement, isLiquidBlock, parseSource, type LiquidHtmlNode } from "./parse";
import { escapeAttr } from "../runtime/escape";
import { IMG_ATTRS } from "../runtime/filters/html";

interface Expression {
  type: string;
  value?: unknown;
  position: { start: number; end: number };
}
interface Filter {
  name: string;
  args: Array<Expression & { name?: string }>;
  position: { start: number; end: number };
}
interface Output {
  position: { start: number; end: number };
  whitespaceStart: string;
  whitespaceEnd: string;
  markup: { expression: Expression; filters: Filter[] } | string;
}

/** Elements whose content is text, not markup. */
const RAW_PARENTS = new Set(["script", "style", "title", "textarea", "option"]);
const RAW_BLOCKS = new Set(["javascript", "stylesheet", "style", "schema", "raw", "comment"]);
/** Attributes for which an empty value means the same as no attribute. */
const MAY_BE_EMPTY = new Set(["alt", "class", "style"]);

/** The `<img>` for one output, or null when it can't be written out exactly. */
function imgFor(source: string, out: Output): string | null {
  if (typeof out.markup === "string") return null;
  const { expression, filters } = out.markup;
  const tag = filters[filters.length - 1];
  if (tag?.name !== "image_tag" || filters.some((f, i) => i < filters.length - 1 && f.name !== "default" && f.name !== "image_url")) return null;
  const text = (e: Expression) => source.slice(e.position.start, e.position.end);

  // The values that can fill the picture in: the expression, then each `default`.
  const values = [expression, ...filters.filter((f) => f.name === "default").map((f) => f.args[0])];
  if (values.some((v) => !v || (v.type !== NodeTypes.VariableLookup && v.type !== NodeTypes.String))) return null;
  const literal = values.some((v) => v!.type === NodeTypes.String && String(v!.value ?? "").trim());
  if (!literal && values.some((v) => v!.type === NodeTypes.String)) return null;

  const attrs = new Map<string, string>([["alt", ""], ["loading", "lazy"]]);
  for (const arg of tag.args) {
    if (arg.type !== NodeTypes.NamedArgument || !arg.name || !IMG_ATTRS.includes(arg.name)) continue;
    const value = arg.value as Expression;
    if (value.type === NodeTypes.String || value.type === NodeTypes.Number) attrs.set(arg.name, escapeAttr(String(value.value)));
    else if (value.type === NodeTypes.VariableLookup && MAY_BE_EMPTY.has(arg.name)) attrs.set(arg.name, `{{ ${text(value)} }}`);
    else return null;
  }

  const chain = source.slice(expression.position.start, tag.position.start).trim();
  if (chain.includes('"')) return null;
  const direct = filters.length === 1 && literal && values.length === 1;
  const src = direct ? escapeAttr(String(expression.value).trim()) : `{{ ${chain} }}`;
  if (direct && /^[a-z][a-z0-9+.-]*:/i.test(src) && !/^https?:/i.test(src)) return null;
  const img = `<img src="${src}"${[...attrs].map(([k, v]) => ` ${k}="${v}"`).join("")}>`;
  return literal ? img : `{% if ${values.map((v) => `${text(v!)} != blank`).join(" or ")} %}${img}{% endif %}`;
}

/** `source` with every `image_tag` picture in the markup written as an `<img>`; the same string when there is none. */
export function liftImageTags(source: string, env?: Environment): string {
  if (!source.includes("image_tag")) return source;
  let nodes: Array<[LiquidHtmlNode, LiquidHtmlNode | undefined]>;
  try {
    nodes = allNodes(parseSource(source, "strict", { env }));
  } catch {
    return source; // an unparseable file opens as stored; lint reports it
  }
  const parents = new Map(nodes);
  const inMarkup = (n: LiquidHtmlNode): boolean => {
    for (let p = parents.get(n); p; p = parents.get(p)) {
      if (p.type.startsWith("Attr")) return false;
      if (isElement(p) && (RAW_PARENTS.has(elementName(p).toLowerCase()) || n.position.start < p.blockStartPosition.end)) return false;
      if (isLiquidBlock(p) && RAW_BLOCKS.has(p.name)) return false;
    }
    return true;
  };
  let out = source;
  for (const [n] of nodes.reverse()) {
    if (n.type !== NodeTypes.LiquidVariableOutput || !inMarkup(n)) continue;
    const o = n as unknown as Output;
    const img = imgFor(source, o);
    if (!img) continue;
    // `{{-` / `-}}` trim the whitespace beside the output.
    const before = o.whitespaceStart ? out.slice(0, o.position.start).trimEnd() : out.slice(0, o.position.start);
    const after = o.whitespaceEnd ? out.slice(o.position.end).trimStart() : out.slice(o.position.end);
    out = before + img + after;
  }
  return out;
}
