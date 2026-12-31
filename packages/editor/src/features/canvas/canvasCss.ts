// Chrome CSS injected into the canvas document for selection, hover and gridline states.
/**
 * Chrome CSS injected into the canvas document (never into the site's own files). Selection and hover are a 2px
 * `outline` centred on the element's edge. An outline paints over the element's contents (an inset shadow sits under
 * them, so a child with a background cut the line), follows `border-radius`, leaves the element's own shadow alone, and
 * scrolls with the page. Half in, half out: one half still shows where a child covers the inside or a clipping
 * ancestor (or the page edge) cuts the outside. Never redraw these in an overlay layer: it lags behind the page.
 */
export const CANVAS_STYLE_ID = "pagehub-canvas-chrome";

export const CANVAS_CSS = `
:root {
  --ph-editor-accent: rgb(59 130 246);
  --pagehub-outline-halo: inset 0 0 0 2px rgba(255, 255, 255, 0.45), inset 0 0 0 2px rgba(0, 0, 0, 0.15);
}
[data-selected="true"], [data-hover="true"] { cursor: grab; }
[data-selected="true"] iframe, [data-selected="true"] a { pointer-events: none; }
[data-show-gridlines="true"] [data-edit-src]:not([data-selected="true"]) {
  outline: 1px dashed currentColor !important;
  outline-offset: -1px;
  box-shadow: var(--pagehub-outline-halo);
}
[data-selected="true"], [data-hover="true"], [data-parent-of-selected="true"] { outline-offset: -1px !important; }
[data-parent-of-selected="true"] { outline: 1px dashed color-mix(in oklab, var(--ph-editor-accent) 55%, transparent) !important; }
[data-hover="true"] { outline: 2px solid color-mix(in oklab, var(--ph-editor-accent) 45%, transparent) !important; }
[data-selected="true"] { outline: 2px solid var(--ph-editor-accent) !important; }
[data-device="true"] { scrollbar-width: none; }
[data-device="true"]::-webkit-scrollbar { display: none; }
/* Edit mode only (never the published page): the page's own native scrollbar, slim and low-contrast. */
html[data-ph-live="true"]:not([data-device="true"]) { scrollbar-width: thin; scrollbar-color: rgba(120, 120, 130, 0.45) transparent; }
html[data-ph-live="true"]:not([data-device="true"])::-webkit-scrollbar { width: 8px; height: 8px; background: transparent; }
html[data-ph-live="true"]:not([data-device="true"])::-webkit-scrollbar-track { background: transparent; }
html[data-ph-live="true"]:not([data-device="true"])::-webkit-scrollbar-thumb { background-color: rgba(120, 120, 130, 0.45); border-radius: 8px; }
html[data-ph-live="true"]:not([data-device="true"])::-webkit-scrollbar-thumb:hover { background-color: rgba(120, 120, 130, 0.7); }
[data-show-hidden="true"] .hidden { display: flex !important; border: 1px dotted currentColor; }
body[data-ph-edge="right"], body[data-ph-edge="right"] * { cursor: ew-resize !important; }
body[data-ph-edge="bottom"], body[data-ph-edge="bottom"] * { cursor: ns-resize !important; }
body[data-ph-rotate="true"], body[data-ph-rotate="true"] * { cursor: var(--ph-rotate-cursor, grab) !important; }
body[data-is-dragging], body[data-is-dragging] * { cursor: grabbing !important; }
/* Shift+copy drag: keep the source fully visible (it is being duplicated, not lifted). */
body[data-is-dragging][data-ph-drag-copy] [data-dragging] { opacity: 1 !important; }
/* Move drag: the source becomes a flat blue ghost tile — same footprint, no border, no chrome,
   no text, no background image, no children visible — so it reads as "lifted" (not duplicated)
   and dropping it back never shifts the layout. Mirrors canvas-interaction.css. */
body[data-is-dragging]:not([data-ph-drag-copy]) [data-dragging] {
  opacity: 1 !important;
  background: rgb(59 130 246 / 0.18) !important;
  background-image: none !important;
  border-color: transparent !important;
  box-shadow: none !important;
  outline: none !important;
  color: transparent !important;
  border-radius: 4px !important;
}
body[data-is-dragging]:not([data-ph-drag-copy]) [data-dragging] > * { visibility: hidden !important; }
[data-ph-role="client"] [data-editable] { cursor: pointer; }
[data-ph-role="client"] [data-editable]:hover:not([data-selected="true"]) {
  outline: 1px dashed var(--ph-editor-accent) !important;
  outline-offset: 2px;
}
/* An empty collection list's spot (canvas copy only): room for the editor's placeholder, in edit mode only. */
ph-empty-list { display: none; }
html[data-ph-live="true"] ph-empty-list[data-ph-shown] { display: block; width: 100%; min-height: 4.5rem; grid-column: 1 / -1; flex: 1 1 100%; }
body[data-dragging-type="section"] :is(main, header, footer) { outline: 2px dashed currentColor !important; outline-offset: -2px; }
`;
