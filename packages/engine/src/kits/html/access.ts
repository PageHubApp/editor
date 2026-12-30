/**
 * Who may be copied, duplicated, cut or deleted: the document's own elements (`html`, `head`,
 * `body`) never, and any element locked with `data-edit-lock="delete"` (or `sealed`) not either.
 * Copy shares the delete rule — an element you can't remove you can't clone — except for a file's
 * only page (`<main>`): it may be copied, never deleted or cut, or the file would be left empty.
 */
import type { CommandContext } from "../../commands/defineCommand";
import type { HandleRegistry, NodeHandle } from "../../state/handles";
import { primary } from "./commandEdit";
import { roleOf } from "./dnd/layout";
import { locked, siblingsOf } from "./nodes";

const DOCUMENT_TAGS: ReadonlySet<string> = new Set(["html", "head", "body"]);

export const isDocumentElement = (h: NodeHandle): boolean => h.kind === "element" && DOCUMENT_TAGS.has(h.tag.toLowerCase());

/** The node is unlocked and not the document's own: it may be copied, and deleted unless it is the only page. */
export const removable = (h: NodeHandle): boolean => !isDocumentElement(h) && !locked(h, "delete");

/** The node may be deleted or cut: `removable`, and not the file's only page. */
export const deletable = (h: NodeHandle, registry: HandleRegistry | undefined): boolean =>
  removable(h) && !(roleOf(h) === "page" && siblingsOf(h, registry).filter((x) => roleOf(x) === "page").length < 2);

/** The selection when a copy-like command may use it: removable, and not while typing in a text leaf. */
export const copyable = (ctx: CommandContext): NodeHandle | null => {
  const h = ctx.ui.textEditing ? null : primary(ctx);
  return h && removable(h) ? h : null;
};
