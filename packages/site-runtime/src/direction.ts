/** 1 on a left-to-right element, -1 on a right-to-left one, where `scrollLeft` runs from 0 down to negative. */
export function inlineSign(el: Element): 1 | -1 {
  return el.ownerDocument.defaultView?.getComputedStyle(el).direction === "rtl" ? -1 : 1;
}
