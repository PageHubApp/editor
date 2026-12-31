/**
 * Where a tile or block card added from the Add panel goes, as one `element.insert` (one transaction,
 * one undo step, smart defaults included — the Automatic tile morphs to where it lands):
 *
 * - a component tile: relative to the selection (inside a selected empty container, else after
 *   it); with nothing selected, at the end of the page the canvas shows.
 * - a block card: at the pending "Add block above / below" position once; else at the end of
 *   the page (the selection's page when it is one, else the canvas page), through the drop rules.
 *
 * A successful insert is selected and scrolled into view (the "Added …" notice comes from
 * `noticesKit`); a failed one shows a notice saying why. Where the sidebar lies over the canvas
 * (a phone), it closes so the result and the notice can be seen.
 */
import type { Store } from "@pagehub/engine";
import type { InsertArgs } from "@pagehub/engine/kits";
import { canvasOf, canvasPage } from "../canvas/canvasState";
import { addPanelOf } from "./addPanelState";
import { type BlockItem, type BlockSource } from "@pagehub/engine/host";
import { resolveBlock } from "./blockDetail";
import { sidebarCoversCanvas } from "./addClick";
import { showAction, showNotice, UNDO_ACTION } from "../notices/noticeState";
import { revealNode } from "../notices/revealNode";

/** The overlay sidebar covers the canvas and the notice under it. */
function uncoverCanvas(store: Store): void {
  if (sidebarCoversCanvas()) store.run("sidebar.close");
}

/**
 * After an insert: scroll the new element into view and name it by what was picked ("Added Booking CTA split", where
 * the insert's own notice only knows the tag), or say why nothing was added.
 */
function settle(store: Store, ok: boolean, name: string, reason = "It can't go there."): boolean {
  uncoverCanvas(store);
  if (!ok) {
    showNotice(store, { tone: "error", message: `Couldn't add ${name}. ${reason}` });
    return ok;
  }
  revealNode(store);
  const h = store.state.selection.primary;
  if (name !== "this" && h?.alive) showNotice(store, { message: `Added ${name}`, actions: [UNDO_ACTION, showAction(h)] });
  return ok;
}

/** The page a block lands in: the selection's file when the canvas shows it as the page, else the canvas page. */
function targetPage(store: Store): string | null {
  const page = canvasPage(store.state);
  const sel = store.state.selection.primary;
  if (sel?.alive && sel.path === page) return sel.path;
  return page && !canvasOf(store.state).includes.includes(page) ? page : null;
}

function componentInsertArgs(store: Store, insert: InsertArgs): InsertArgs {
  const page = canvasPage(store.state);
  return store.state.selection.primary?.alive || !page ? insert : { ...insert, path: page };
}

export function insertComponent(store: Store, insert: InsertArgs, name = "this"): boolean {
  return settle(store, store.run("element.insert", componentInsertArgs(store, insert)), name);
}

function blockInsertArgs(store: Store, block: BlockItem): InsertArgs | null {
  const pending = addPanelOf(store.state).pending;
  const base = { snippet: block.source, block: block.slug };
  if (pending?.anchor.alive) return { ...base, to: pending.position === "above" ? { before: pending.anchor } : { after: pending.anchor } };
  const page = targetPage(store);
  return page ? { ...base, to: { file: page, where: "end" } } : null;
}

export function insertBlock(store: Store, block: BlockItem): boolean {
  if (block.source === undefined) return settle(store, false, block.name, "It has no content yet.");
  const args = blockInsertArgs(store, block);
  if (!args) return settle(store, false, block.name, "Open a page first.");
  const ok = store.run("element.insert", args);
  if (ok && addPanelOf(store.state).pending) store.run("insert.set", { pending: null });
  return settle(store, ok, block.name);
}

/** Blocks whose source is being asked for, so clicking one again while it loads doesn't add it twice. */
const loading = new WeakMap<Store, Set<string>>();

/** `insertBlock` for a block listed without its source: asks the host for it first (false when it can't, or already is). */
export async function insertBlockLazy(store: Store, source: BlockSource | null, block: BlockItem): Promise<boolean> {
  const busy = loading.get(store) ?? new Set<string>();
  if (busy.has(block.slug)) return false;
  loading.set(store, busy.add(block.slug));
  let full: BlockItem;
  try {
    full = await resolveBlock(source, block);
  } catch {
    return settle(store, false, block.name, "It didn't load. Try again.");
  } finally {
    busy.delete(block.slug);
  }
  return insertBlock(store, full);
}
