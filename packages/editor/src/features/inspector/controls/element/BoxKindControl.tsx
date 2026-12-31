import { useEditorStore } from "../../../../react/bindings";
import { closeHistoryGroup } from "@pagehub/engine";
import { ToolbarItemView } from "../../../toolbar/ToolbarItemView";
import { useLiveTag, type ElementControlProps } from "./elementControlShared";

const KINDS: Readonly<Record<string, string>> = {
  div: "Plain box",
  section: "Page section",
  header: "Header",
  footer: "Footer",
  nav: "Menu",
  article: "Article or post",
  aside: "Side note",
};

/** A box whose tag can change without breaking what is inside it (not a list, table or accordion). */
export const isPlainKind = (tag: string): boolean => Object.hasOwn(KINDS, tag);

/** Box **Used as**: the tag, in plain words. */
export function BoxKindControl({ handle }: ElementControlProps) {
  const store = useEditorStore();
  const tag = useLiveTag(handle);
  if (!isPlainKind(tag)) return null;
  const set = (next: string) => {
    if (!isPlainKind(next) || next === tag || !handle.alive) return;
    store.dispatch((tr) => tr.setTagName(handle, next));
    store.dispatch((tr) => tr.effect(closeHistoryGroup, null));
  };
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <ToolbarItemView label="Used as" inputId="box-kind" type="select" value={tag} valueLabels={Object.keys(KINDS)} formatLabel={(v) => KINDS[v] ?? v} onChange={(v) => set(String(v))} />
      <span className="text-base-content/50 text-[11px]">It looks the same. This tells Google and screen readers what the box is for.</span>
    </div>
  );
}
