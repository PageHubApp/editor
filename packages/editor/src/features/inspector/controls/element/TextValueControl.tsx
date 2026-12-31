import { useRef } from "react";
import { useRunCommand } from "../../../../react/bindings";
import { ToolbarItemView } from "../../../toolbar/ToolbarItemView";
import { handleKey, useLeafInner, type ElementControlProps } from "./elementControlShared";
import { buildLeafInner, parseLeafInner } from "./IconValueControl";

/**
 * Button / Link **Text** — the label for a button or link, without its icon (the Icon control owns that; an icon-only
 * button reads as empty). Writing the label rebuilds the inner around the icon's own markup, so the icon, its wrapper
 * span and its attributes survive every edit. Writes the element's inner source through
 * `text.setInner` (the element's `text()` binding). `button` / `a` are text leaves even when empty,
 * so the write always applies.
 */
export function TextValueControl({ handle }: ElementControlProps) {
  const run = useRunCommand();
  const leaf = parseLeafInner(useLeafInner(handle));
  // The field is uncontrolled: it resets per element, and when the label changes anywhere but here (the canvas, the
  // parts list, undo). While the person types in it, it stays as it is.
  const seen = useRef({ text: leaf.text, count: 0 });
  if (seen.current.text !== leaf.text) seen.current = { text: leaf.text, count: seen.current.count + (typeof document !== "undefined" && document.activeElement?.id === "component-text" ? 0 : 1) };
  return (
    <ToolbarItemView
      key={`${handleKey(handle)}:${seen.current.count}`}
      label="Text"
      inputId="component-text"
      type="text"
      value={leaf.text}
      onChange={(v) => run("text.setInner", { target: handle, source: buildLeafInner(leaf.source, leaf.position, v) })}
    />
  );
}

