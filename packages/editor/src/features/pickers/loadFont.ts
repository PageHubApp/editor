/**
 * Load a Google font into a document so its name can be shown in its own letters: the picker's rows and chips (the
 * editor's document), and text whose font is being tried or was just picked (the canvas document). The next canvas
 * render loads a picked font through the site's own fonts (`pickedFontUrl`).
 */
import { useEffect } from "react";
import { fontCatalogueFacet, type FontCatalogue } from "@pagehub/engine/host";
import { googleFontUrl } from "@pagehub/engine/canvas";
import { useEditorState } from "../../react/bindings";

const ATTR = "data-ph-font";

/** `className`: the picker's class for the family, given a rule here until the site's CSS is compiled with it. */
export function loadFont(doc: Document | null | undefined, family: string, className?: string): void {
  if (!doc?.head || !family) return;
  const name = family.replace(/["\\\n<]/g, "");
  if ([...doc.querySelectorAll(`link[${ATTR}]`)].some((l) => l.getAttribute(ATTR) === name)) return;
  const link = doc.createElement("link");
  link.rel = "stylesheet";
  link.href = googleFontUrl([name]);
  link.setAttribute(ATTR, name);
  doc.head.appendChild(link);
  if (!className) return;
  const style = doc.createElement("style");
  style.textContent = `[class~="${className}"]{font-family:"${name}"}`;
  doc.head.appendChild(style);
}

/** Load into the editor's own document, through the host's loader when it has one. */
export function loadInEditor(catalogue: FontCatalogue, family: string, weights: readonly string[] = ["400"]): void {
  if (!family) return;
  if (catalogue.load) catalogue.load(family, weights);
  else if (typeof document !== "undefined") loadFont(document, family);
}

/** The family's letters for a row or chip on screen. */
export function useFontFace(family: string): void {
  const catalogue = useEditorState((s) => s.facet(fontCatalogueFacet));
  useEffect(() => loadInEditor(catalogue, family), [catalogue, family]);
}
