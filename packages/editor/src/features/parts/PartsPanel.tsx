/**
 * The list a selected element belongs to, on top of the inspector: a tab's siblings, an accordion's questions, a
 * menu's links, slides, rows. Click one to select it and show it on the canvas, rename it in place, drag to reorder,
 * delete it, add another. A popup or menu that is hidden on the page gets "Open on page". The list comes from the
 * page's structure (`structure.ts`), so any markup built that way has it.
 *
 *   <PartsPanel handle={handle} />
 */
import { AutoHideScrollbar } from "../../primitives/AutoHideScrollbar";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { NodeHandle } from "@pagehub/engine";
import { editSrcOf } from "@pagehub/engine/canvas";
import { useEditorState, useEditorStore, useRunCommand } from "../../react/bindings";
import { Icon } from "../../primitives/icons";
import { tooltip } from "../../primitives/tooltip";
import { useDragGesture } from "../../primitives/useDragGesture";
import { nodeName } from "../../state/nodeName";
import { canvasOf } from "../canvas/canvasState";
import { useRenderStatus } from "../canvas/renderStatus";
import { listWord } from "./partNames";
import { canRemoveItem } from "./partsCommands";
import { contains, type PartItem } from "./partsModel";
import { showItem } from "./showOnCanvas";
import { hiddenPartOf, isBox, isTrack, kindOf, listFor, type StructureList } from "./structure";

/** Row height in pixels: how far a drag goes before it passes a row. */
const ROW = 30;

const NOUNS: Readonly<Record<string, string>> = { details: "question", li: "item", tr: "row", field: "field", picture: "image" };
function nounOf(list: StructureList): string {
  const first = list.items[0]!.nodes[0]!;
  if (isTrack(list.parents[0]!)) return "slide";
  if (listWord(list) === "Tabs") return "tab";
  if (listWord(list) === "Options") return "option";
  if (isBox(first)) return "box";
  return kindOf(first) === "clickable" ? (first.tag === "a" ? "link" : "button") : (NOUNS[kindOf(first)] ?? "item");
}

const holds = (item: PartItem, h: NodeHandle) => item.nodes.some((n) => n && contains(n, h));

export function PartsPanel({ handle }: { handle: NodeHandle }) {
  // read again after every edit of the file; the read itself is cached per parse
  useEditorState((s) => (handle.alive ? s.files.get(handle.path) : null));
  if (!handle.alive) return null;
  const list = listFor(handle);
  const hidden = hiddenPartOf(handle);
  if (!list && !hidden) return null;
  return (
    <div data-parts-panel="" className="border-base-300 flex flex-col gap-1 border-b px-3 py-2">
      {list && <PartList key={list.root.path} list={list} handle={handle} />}
      {hidden && <OpenOnPage part={hidden} />}
    </div>
  );
}

function OpenOnPage({ part }: { part: NodeHandle }) {
  const run = useRunCommand();
  const src = editSrcOf(part);
  const name = nodeName(part).replace(/ panel$/, "").toLowerCase();
  const what = name === "options" ? "menu" : name;
  const open = useEditorState((s) => canvasOf(s).openOverlays.includes(src));
  return (
    <button type="button" data-parts-open={open ? "open" : "closed"} aria-pressed={open} className="border-base-300 text-base-content hover:bg-base-200 flex items-center justify-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors" {...tooltip("Only here in the editor. Visitors still open it themselves.", "bottom")} onClick={() => run("canvas.toggleOverlay", { src })}>
      <Icon name={open ? "eye-off" : "eye"} className="size-3.5" />
      {open ? "Close" : "Open"} the {what}
    </button>
  );
}

function PartList({ list, handle }: { list: StructureList; handle: NodeHandle }) {
  const store = useEditorStore();
  const run = useRunCommand();
  const { version } = useRenderStatus(store);
  const [renaming, setRenaming] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const picked = useRef(0);
  const { root, items } = list;
  const noun = nounOf(list);
  const active = items.findIndex((i) => holds(i, handle));

  const current = useRef({ list, active });
  current.current = { list, active };
  useEffect(() => {
    const now = current.current;
    const item = now.list.items[now.active];
    return item && showItem(store, now.list, item);
  }, [store, version, active]);

  const clamp = (n: number) => Math.max(0, Math.min(items.length - 1, n));
  const gesture = useDragGesture({
    threshold: 4,
    onMove: (_e, m) => (Math.abs(m.dy) >= 4 || drag) && setDrag({ from: picked.current, to: clamp(picked.current + Math.round(m.dy / ROW)) }),
    onEnd: (e) => {
      if (e && drag && drag.to !== drag.from) run("parts.move", { root, index: drag.from, to: drag.to });
      setDrag(null);
    },
  });
  const onHandleKey = (index: number) => (e: KeyboardEvent) => {
    const to = e.key === "ArrowUp" ? index - 1 : e.key === "ArrowDown" ? index + 1 : index;
    if (to === index) return;
    e.preventDefault();
    if (to === clamp(to)) run("parts.move", { root, index, to });
  };

  return (
    <>
      <button type="button" data-parts-title="" aria-pressed={handle === root} className="text-base-content hover:text-primary self-start text-xs font-semibold" {...tooltip(`Select the whole ${nodeName(root).toLowerCase()}`, "bottom")} onClick={() => store.select(root)}>
        {listWord(list) || nodeName(root)}
      </button>
      <AutoHideScrollbar className="max-h-72"><ul className="flex flex-col pr-1.5">
        {items.map((item, i) => (
          <li
            key={i}
            data-part-row={i}
            data-active={i === active || undefined}
            className={`group/part flex h-[30px] shrink-0 items-center gap-1 rounded-md border-y-2 border-transparent px-1 text-xs ${i === active ? "bg-primary/10 text-base-content" : "text-base-content/80 hover:bg-base-200"} ${drag?.from === i ? "opacity-40" : ""} ${drag && drag.to === i && drag.to < drag.from ? "border-t-primary!" : ""} ${drag && drag.to === i && drag.to > drag.from ? "border-b-primary!" : ""}`}
          >
            <button type="button" data-part-drag="" aria-label={`Move ${item.label}. Use the up and down arrow keys.`} className="text-base-content/40 hover:text-base-content flex size-5 shrink-0 cursor-grab touch-none items-center justify-center" onPointerDown={(e) => { picked.current = i; gesture.onPointerDown(e); }} onKeyDown={onHandleKey(i)}>
              <Icon name="menu" className="size-3" />
            </button>
            {renaming === i ? (
              <RenameInput value={item.label} onDone={(name) => { setRenaming(null); if (name && name !== item.label) run("parts.rename", { root, index: i, name }); }} />
            ) : (
              <button type="button" data-part-name="" className="min-w-0 flex-1 truncate py-1 text-left" onClick={() => { const n = item.nodes.find((x) => x); if (n) store.select(n); }} onDoubleClick={() => setRenaming(i)}>
                {item.label}
              </button>
            )}
            <button type="button" data-part-rename="" aria-label={`Rename ${item.label}`} className="text-base-content/50 hover:text-base-content flex size-5 shrink-0 items-center justify-center" {...tooltip("Rename", "bottom")} onClick={() => setRenaming(i)}>
              <Icon name="pencil" className="size-3.5" />
            </button>
            <button type="button" data-part-remove="" aria-label={`Delete ${item.label}`} disabled={!canRemoveItem(list, item, store.registry)} className="text-base-content/50 hover:text-error flex size-5 shrink-0 items-center justify-center disabled:opacity-30" {...tooltip("Delete", "bottom")} onClick={() => run("parts.remove", { root, index: i })}>
              <Icon name="trash" className="size-3.5" />
            </button>
          </li>
        ))}
      </ul></AutoHideScrollbar>
      <button type="button" data-parts-add="" className="border-base-300 hover:bg-base-200 text-base-content flex items-center justify-center gap-1 rounded-md border border-dashed px-2 py-1 text-xs font-medium" onClick={() => run("parts.add", { root })}>
        <Icon name="plus" className="size-3.5" />
        Add {noun}
      </button>
    </>
  );
}

function RenameInput({ value, onDone }: { value: string; onDone(name: string | null): void }) {
  const done = useRef(false);
  const finish = (name: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(name);
  };
  return (
    <input
      autoFocus
      data-part-input=""
      aria-label="Name"
      defaultValue={value}
      className="border-primary bg-base-100 h-6 min-w-0 flex-1 rounded border px-1 text-xs outline-none"
      onFocus={(e) => e.currentTarget.select()}
      onBlur={(e) => finish(e.currentTarget.value.trim())}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") finish(e.currentTarget.value.trim());
        if (e.key === "Escape") finish(null);
      }}
    />
  );
}
