/**
 * The TipTap schema for a rich-text leaf: an inline-only document (no paragraphs — the leaf
 * element itself is the block), text, `<br>`, `{{ output }}` chips, raw inline atoms (`<img>`,
 * `<wbr>`) and one mark per inline element kind. Every mark keeps the element's original open
 * tag in `src`, so untouched markup serializes back byte-exact; a mark a command creates or
 * changes has `src: null` and serializes canonically.
 */
import { Mark, Node, mergeAttributes, type Extensions, type KeyboardShortcutCommand } from "@tiptap/core";
import { tooltip } from "../../primitives/tooltip";

export const NODE = { output: "liquidOutput", raw: "rawInline", br: "hardBreak" } as const;

/** Mark name → its canonical tag and the tags it parses from. */
export const MARK_TAGS = {
  bold: { tag: "strong", tags: ["strong", "b"], key: "Mod-b" },
  italic: { tag: "em", tags: ["em", "i"], key: "Mod-i" },
  underline: { tag: "u", tags: ["u"], key: "Mod-u" },
  strike: { tag: "s", tags: ["s", "del", "strike"], key: undefined },
  superscript: { tag: "sup", tags: ["sup"], key: undefined },
  subscript: { tag: "sub", tags: ["sub"], key: undefined },
  code: { tag: "code", tags: ["code"], key: undefined },
} as const;
export type SimpleMark = keyof typeof MARK_TAGS;

/** `class="…"` of a raw open tag, to its own closing quote: a font's class holds the other kind (`font-['Lora']`). */
export const classOfSrc = (src: string | null | undefined): string | null => (src ? (/\sclass\s*=\s*(["'])([\s\S]*?)\1/i.exec(src)?.[2] ?? null) : null);

const srcAttrs = (tag: string) => ({
  tag: { default: tag, rendered: false },
  src: { default: null, rendered: false },
});

function simpleMark(name: SimpleMark) {
  const spec = MARK_TAGS[name];
  return Mark.create({
    name,
    excludes: name === "superscript" ? "subscript" : name === "subscript" ? "superscript" : undefined,
    addAttributes: () => srcAttrs(spec.tag),
    parseHTML: () => spec.tags.map((tag) => ({ tag })),
    renderHTML: ({ mark }) => [mark.attrs.tag ?? spec.tag, { class: classOfSrc(mark.attrs.src) }, 0],
    addKeyboardShortcuts() {
      return spec.key ? { [spec.key]: () => this.editor.commands.toggleMark(name, { src: null }) } : {};
    },
  });
}

const Link = Mark.create({
  name: "link",
  inclusive: false,
  addAttributes: () => ({ ...srcAttrs("a"), href: { default: null }, target: { default: null }, rel: { default: null } }),
  parseHTML: () => [{ tag: "a[href]" }],
  renderHTML: ({ HTMLAttributes }) => ["a", mergeAttributes(HTMLAttributes), 0],
});

/** Text colour / highlight: a `<span>` whose class is one theme token (`text-primary`, `bg-accent`). */
function tokenMark(name: "textColor" | "highlight", prefix: "text" | "bg") {
  return Mark.create({
    name,
    addAttributes: () => ({ ...srcAttrs("span"), token: { default: null, rendered: false } }),
    renderHTML: ({ mark }) => ["span", { class: `${prefix}-${mark.attrs.token}` }, 0],
  });
}

/** Any other inline element (`<span class>`, `<small>`, `<abbr>`, …), kept as written. */
const InlineEl = Mark.create({
  name: "inlineEl",
  addAttributes: () => srcAttrs("span"),
  renderHTML: ({ mark }) => [mark.attrs.tag, { class: classOfSrc(mark.attrs.src) }, 0],
});

const Doc = Node.create({ name: "doc", topNode: true, content: "inline*" });
const Text = Node.create({ name: "text", group: "inline" });

const HardBreak = Node.create({
  name: NODE.br,
  group: "inline",
  inline: true,
  selectable: false,
  parseHTML: () => [{ tag: "br" }],
  renderHTML: () => ["br"],
  addKeyboardShortcuts() {
    const br: KeyboardShortcutCommand = () => this.editor.commands.insertContent({ type: NODE.br });
    return { Enter: br, "Shift-Enter": br };
  },
});

/** What a `{{ output }}` chip reads as: the owner's name for the field it prints ("Price"), or null to show the source. */
export type OutputLabel = (source: string) => string | null;

/** A chip's text and extra attributes; a named field keeps its source in a tooltip. */
export function chipLabel(source: string, named: string | null): { text: string; attrs: Record<string, string | undefined> } {
  return named ? { text: named, attrs: { "data-rt-field": named, ...tooltip(source.trim(), "top") } } : { text: source, attrs: {} };
}

/** Icon ref → its SVG markup (the canvas host's `icon` provider), or undefined when unknown. */
export type IconSvg = (ref: string) => string | undefined;

/** The icon ref a `{{ 'tb/TbPhone' | icon }}` output prints, or null for any other output. */
export function iconRefOf(source: string): string | null {
  return /^\{\{-?\s*(['"])([a-z0-9]+\/[A-Za-z0-9]+)\1\s*\|\s*icon\b[^}]*-?\}\}$/.exec(source.trim())?.[2] ?? null;
}

/** An icon output drawn as the icon itself (not its source); null when it isn't one or the icon is unknown. */
function iconChip(source: string, iconSvg: IconSvg | undefined, attrs: Record<string, unknown>): HTMLElement | null {
  const ref = iconRefOf(source);
  const svg = ref && iconSvg?.(ref);
  if (!ref || !svg || typeof document === "undefined") return null;
  const span = document.createElement("span");
  for (const [k, v] of Object.entries(attrs)) if (v != null) span.setAttribute(k, String(v));
  span.setAttribute(`data-rt-${NODE.output}`, source);
  span.setAttribute("data-rt-icon", ref);
  span.setAttribute("class", "ph-rt-icon");
  span.setAttribute("contenteditable", "false");
  span.setAttribute("aria-label", ref);
  span.innerHTML = svg;
  return span;
}

function atom(name: string, label: (source: string) => { text: string; attrs: Record<string, string | undefined> }, iconSvg?: IconSvg) {
  return Node.create({
    name,
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,
    addAttributes: () => ({ source: { default: "", rendered: false } }),
    parseHTML: () => [{ tag: `span[data-rt-${name}]`, getAttrs: (el) => ({ source: (el as HTMLElement).getAttribute(`data-rt-${name}`) }) }],
    renderHTML: ({ node, HTMLAttributes }) => {
      const icon = iconSvg ? iconChip(node.attrs.source as string, iconSvg, HTMLAttributes) : null;
      if (icon) return icon;
      const { text, attrs } = label(node.attrs.source as string);
      return ["span", mergeAttributes(HTMLAttributes, { [`data-rt-${name}`]: node.attrs.source, class: "ph-rt-chip", contenteditable: "false", ...attrs }), text];
    },
  });
}

/**
 * Every extension a rich-text leaf uses (plus the host's keyboard extension). `outputLabel` names field chips;
 * `iconSvg` draws `{{ '…' | icon }}` outputs as the icon. The stored source never changes.
 */
export function richTextSchema(outputLabel?: OutputLabel, iconSvg?: IconSvg): Extensions {
  return [
    Doc,
    Text,
    HardBreak,
    atom(NODE.output, (s) => chipLabel(s, outputLabel?.(s) ?? null), iconSvg),
    atom(NODE.raw, (s) => ({ text: `<${/^<\s*([a-z0-9-]+)/i.exec(s)?.[1] ?? "?"}>`, attrs: {} })),
    ...(Object.keys(MARK_TAGS) as SimpleMark[]).map(simpleMark),
    Link,
    tokenMark("textColor", "text"),
    tokenMark("highlight", "bg"),
    InlineEl,
  ];
}

/** Theme tokens the colour panels offer. */
export const COLOR_TOKENS = ["primary", "secondary", "accent", "neutral", "base-content", "info", "success", "warning", "error"] as const;
