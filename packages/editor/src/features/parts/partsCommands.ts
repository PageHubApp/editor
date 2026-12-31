/**
 * Editing a list read from the page (`structure.ts`): rename, move, add and delete an item. Every element that belongs
 * to the item changes with it (a tab's button and its content), in one undo step.
 */
import { defineCommand, EditError, selectAfter, setSelection, type CommandContext, type EditorState, type NodeHandle, type TransactionBuilder } from "@pagehub/engine";
import { deletable, uniqueIds } from "@pagehub/engine/kits";
import { escapeAttr, escapeMarkupText } from "@pagehub/engine/render";
import { cloneMarkup, findAll, firstText, kids, titleOf, type PartItem } from "./partsModel";
import { isTrack, kindOf, listAt, type StructureList } from "./structure";

interface ItemArgs {
  root: NodeHandle;
  index: number;
}

function edit(ctx: CommandContext, build: (tr: TransactionBuilder) => void): boolean {
  try {
    build(ctx.tr);
    ctx.tr.done();
  } catch (e) {
    if (e instanceof EditError) return false;
    throw e;
  }
  ctx.dispatch?.(ctx.tr);
  return true;
}

const read = (args: { root: NodeHandle } | undefined): StructureList | null => (args?.root.alive ? listAt(args.root) : null);
const live = (item: PartItem) => item.nodes.filter((n): n is NodeHandle => !!n);

// ── which one opens first ───────────────────────────────────────────────────────

const opensFirst = (item: PartItem) => item.nodes[1]?.attr("data-state-on") === "load";
const setClass = (tr: TransactionBuilder, h: NodeHandle, name: string, on: boolean) => {
  const rest = h.classes().filter((c) => c !== name);
  tr.setAttr(h, "class", (on ? [...rest, name] : rest).join(" ") || null);
};

/** The tab that opened first was the first one: keep it so after a move or a delete. */
function keepFirstOpen(tr: TransactionBuilder, before: readonly PartItem[], after: readonly PartItem[]): void {
  const was = before[0];
  const now = after[0];
  if (!was || !now || was === now || !opensFirst(was)) return;
  const [button, content] = now.nodes;
  if (!button || !content) return;
  tr.setAttr(content, "data-state-set", button.attr("data-state-set") ?? null);
  tr.setAttr(content, "data-state-on", "load");
  setClass(tr, content, "hidden", false);
  if (!after.includes(was)) return;
  const old = was.nodes[1]!;
  tr.setAttr(old, "data-state-set", null);
  tr.setAttr(old, "data-state-on", null);
  setClass(tr, old, "hidden", true);
}

/** The author's own dots under a carousel: one per slide. */
const dotsOf = (list: StructureList) => (isTrack(list.parents[0]!) ? findAll(list.root, (x) => x.kind === "element" && x.attr("data-carousel-dot") !== undefined) : []);

// ── a new item ──────────────────────────────────────────────────────────────────

/** The item a new one is copied from: the last that looks like most of them (not the "Get started" button ending a menu). */
function pattern(list: StructureList): number {
  const looks = list.items.map((i) => i.nodes[0]?.attr("class") ?? "");
  const count = (c: string) => looks.filter((x) => x === c).length;
  const most = Math.max(...looks.map(count));
  return looks.map((c) => count(c) === most).lastIndexOf(true);
}

const NEW_NAME: Readonly<Record<string, string>> = { details: "New question", li: "New item", tr: "New row", field: "New field" };

const newId = (state: EditorState, id: string): string => {
  const base = id.replace(/-\d+$/, "");
  const all = [...state.files].map(([, text]) => text).join("\n");
  let n = 1;
  while (all.includes(`${base}-${n}`)) n++;
  return `${base}-${n}`;
};

const swapId = (source: string, from: string, to: string) => source.replace(new RegExp(`(?<![\\w-])${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "g"), to);

/** What a tab's content becomes in a new tab: the same box, holding one line. */
function emptied(state: EditorState, content: NodeHandle, name: string, hide: boolean): string {
  const inside = kids(content);
  const first = inside.find((c) => c.kind === "element" && c.children().every((x) => x.kind === "text")) ?? null;
  const line = first ? cloneMarkup(state, first, firstText(first) ? [{ node: firstText(first)!, source: `${name} content goes here.` }] : []) : `<p>${name} content goes here.</p>`;
  const copy = cloneMarkup(state, content, inside.map((node, i) => ({ node, source: i ? "" : line })));
  const end = copy.indexOf(">") + 1;
  let open = copy.slice(0, end).replace(/\s+data-state-(?:set|on)="[^"]*"/g, "");
  if (hide && !content.classes().includes("hidden")) open = open.replace(/class="/, 'class="hidden ');
  return open + copy.slice(end);
}

function copyOf(state: EditorState, h: NodeHandle, name: string): string {
  const kind = kindOf(h);
  if (kind === "picture" || kind === "div" || kind === "article" || kind === "figure") {
    // "Slide 3" is followed by "Slide 4"
    const texts = findAll(h, (x) => x.tag === "#text" && /^\s*[^\d]*\d+\s*$/.test(x.text()));
    return cloneMarkup(state, h, texts.length === 1 ? [{ node: texts[0]!, source: texts[0]!.text().replace(/\d+/, (n) => String(Number(n) + 1)) }] : []);
  }
  if (kind === "tr") return cloneMarkup(state, h, kids(h).flatMap((c) => firstText(c) ?? []).map((node) => ({ node, source: "Cell" })));
  if (kind === "details") {
    const [summary, ...rest] = kids(h);
    const texts = [...(summary ? [firstText(summary)] : []), ...rest.map(firstText)].filter((t): t is NodeHandle => !!t);
    return cloneMarkup(state, h, texts.map((node, i) => ({ node, source: i ? "Write your answer here." : name }))).replace(/^(<details\b[^>]*?)\s+open(?:="[^"]*")?(?=[\s>])/, "$1");
  }
  const title = titleOf(h);
  let copy = title && "text" in title ? cloneMarkup(state, h, [{ node: title.text, source: name }]) : cloneMarkup(state, h);
  if (title && "attr" in title) copy = copy.replace(new RegExp(`((?:placeholder|aria-label)=")[^"]*"`, "g"), `$1${name}"`);
  if (kind === "field") copy = copy.replace(/(\sname=")[^"]*"/, `$1${`field_${Date.now().toString(36).slice(-4)}`}"`).replace(/\sautocomplete="[^"]*"/, "").replace(/(\stype=")(?:email|tel)"/, '$1text"');
  return copy.replace(/(<a\b[^>]*?\shref=")[^"]*"/, '$1#"');
}

export const addItem = defineCommand<{ root: NodeHandle }>({
  id: "parts.add",
  title: "Add item",
  run(ctx, args) {
    const list = read(args);
    if (!list) return false;
    const at = pattern(list);
    const from = list.items[at]!;
    const [first, second] = from.nodes;
    if (!first) return false;
    const target = second && kindOf(second) !== "clickable" ? second.attr("id") : undefined;
    const name = target ? `Tab ${list.items.length + 1}` : kindOf(first) === "clickable" ? (first.tag === "a" ? "New link" : `Button ${list.items.length + 1}`) : (NEW_NAME[kindOf(first)] ?? "New item");
    const id = target && newId(ctx.state, target);
    const hides = !!target && list.items.some((i) => i.nodes[1]?.classes().includes("hidden"));
    const dot = dotsOf(list).at(-1);
    return edit(ctx, (tr) => {
      for (const node of live(from)) {
        const copy = node === second && target ? emptied(ctx.state, node, name, hides) : copyOf(ctx.state, node, name);
        tr.insert({ after: node }, target && id ? swapId(copy, target, id) : uniqueIds(ctx.state, copy));
      }
      if (dot) tr.insert({ after: dot }, cloneMarkup(ctx.state, dot).replace(/\d+(?="[^>]*>)/, String(list.items.length + 1)));
      tr.effect(setSelection, selectAfter(() => { const all = first.parent()!.children().filter((c) => c.kind !== "text" || c.tag === "#output"); return all.slice(all.indexOf(first) + 1).slice(0, 1); }));
    });
  },
});

export const moveItem = defineCommand<ItemArgs & { to: number }>({
  id: "parts.move",
  title: "Move item",
  run(ctx, args) {
    const list = read(args);
    const item = list?.items[args!.index];
    const target = list?.items[args!.to];
    if (!list || !item || !target || item === target) return false;
    const after = list.items.filter((i) => i !== item);
    after.splice(args!.to, 0, item);
    return edit(ctx, (tr) => {
      item.nodes.forEach((node, k) => {
        const by = target.nodes[k];
        if (node && by) tr.move(node, args!.to < args!.index ? { before: by } : { after: by });
      });
      keepFirstOpen(tr, list.items, after);
    });
  },
});

export const canRemoveItem = (list: StructureList, item: PartItem, registry: CommandContext["registry"]): boolean => list.items.length > 1 && live(item).every((n) => deletable(n, registry));

export const removeItem = defineCommand<ItemArgs>({
  id: "parts.remove",
  title: "Delete item",
  run(ctx, args) {
    const list = read(args);
    const item = list?.items[args!.index];
    if (!list || !item || !canRemoveItem(list, item, ctx.registry)) return false;
    const dot = dotsOf(list).at(-1);
    return edit(ctx, (tr) => {
      keepFirstOpen(tr, list.items, list.items.filter((i) => i !== item));
      for (const n of live(item)) tr.remove(n);
      if (dot) tr.remove(dot);
      tr.effect(setSelection, { handles: [list.root] });
    });
  },
});

export const renameItem = defineCommand<ItemArgs & { name: string }>({
  id: "parts.rename",
  title: "Rename item",
  run(ctx, args) {
    const item = read(args)?.items[args!.index];
    const name = args?.name.trim();
    if (!item || !name) return false;
    return edit(ctx, (tr) => {
      const first = item.nodes[0];
      if (!item.titles.length) {
        if (first?.kind === "element") tr.setAttr(first, "data-edit-name", name);
        return;
      }
      for (const t of item.titles) {
        if ("attr" in t) tr.setAttr(t.on, t.attr, escapeAttr(name));
        else {
          const raw = t.text.text();
          const from = t.text.range.from + raw.length - raw.trimStart().length;
          tr.replace({ path: t.text.path, from, to: from + raw.trim().length }, escapeMarkupText(name));
        }
      }
    });
  },
});

export const PARTS_COMMANDS = [addItem, moveItem, removeItem, renameItem] as const;
