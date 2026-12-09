/**
 * Overlays that never close. A closed `[popover]` or `<dialog>` is hidden only by the browser's own stylesheet
 * (`[popover]:not(:popover-open) { display: none }`), and any author CSS beats that: a display utility on the element
 * itself (`flex`, `grid`, `block`, …) keeps it on screen while closed. A full-screen viewer written that way covered a
 * whole published site with a 95%-black layer. The working pattern starts the element `hidden` (the site runtime drops
 * it while open) and puts the layout on an inner wrapper, or uses `ph-overlay hidden` / `ph-drawer hidden`, whose
 * shown-state layout applies only while open.
 */
import { elementName, type ElementNode } from "../../parse/parse";
import { defineRule } from "../defineRule";
import { attrOf } from "../util";

/** Tailwind's display utilities. A variant (`md:flex`, `open:flex`, `popover-open:flex`) is not one: it has a colon. */
const DISPLAY = new Set([
  "block", "inline-block", "inline", "flex", "inline-flex", "grid", "inline-grid", "table", "inline-table", "flow-root",
  "contents", "list-item", "table-caption", "table-cell", "table-column", "table-column-group", "table-footer-group",
  "table-header-group", "table-row-group", "table-row",
]);

export const noShownClosedOverlay = defineRule({
  meta: {
    id: "no-shown-closed-overlay",
    severity: "error",
    description: "A [popover] or <dialog> may not carry a display class (flex, grid, block, …) without `hidden`: it would show while closed.",
  },
  create: (ctx) => ({
    Element(el: ElementNode) {
      const tag = elementName(el).toLowerCase();
      if (tag !== "dialog" && !attrOf(el, "popover")) return;
      const cls = attrOf(el, "class");
      if (!cls) return;
      const tokens = cls.value.split(/\s+/).map((t) => t.replace(/^!|!$/g, ""));
      if (tokens.includes("hidden")) return;
      const shown = tokens.find((t) => DISPLAY.has(t));
      if (!shown) return;
      const what = tag === "dialog" ? "<dialog>" : `<${tag} popover>`;
      ctx.report({
        node: cls.node,
        message:
          `${what} has class "${shown}", which keeps it on screen while it is closed (a display class beats the browser's hiding of a closed popover or dialog). ` +
          `Put "ph-overlay hidden" (centred overlay) or "ph-drawer hidden" (side panel) on the ${tag === "dialog" ? "dialog" : "popover"} instead of "${shown}", ` +
          `and move the layout classes (${shown}, items-*, justify-*, gap-*) to an inner wrapper element.`,
      });
    },
  }),
});
