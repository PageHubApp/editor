/**
 * ScrollMotionControl — the "Move with scroll" half of the Animation popover. Toggles the scroll-linked presets on
 * `data-scroll-motion` (space-separated, so several combine), picks when in the scroll they play (`data-scroll-range`),
 * and on a section turns on pinning (`data-scroll-effect` + `data-scroll-runway`) so the motion inside it plays while
 * the section stays on screen. Runtime: `site-runtime/src/chunks/scroll-motion.ts` and `scroll-effect.ts`.
 */
import { useEditorState, useInspectedHandle, useRunCommand } from "../../../react/bindings";
import { AttrSegmented, AttrSelect } from "./AttrFields";
import { SCROLL_MOTION_PRESETS, SCROLL_PINS, SCROLL_RANGES, SCROLL_RUNWAYS } from "./animationPresets";

const MOTION_ATTR = "data-scroll-motion";
const PIN_ATTR = "data-scroll-effect";

export function ScrollMotionControl() {
  const handle = useInspectedHandle();
  const run = useRunCommand();
  const motion = useEditorState(() => (handle?.alive && handle.kind === "element" ? (handle.attr(MOTION_ATTR) ?? "") : ""));
  const pin = useEditorState(() => (handle?.alive && handle.kind === "element" ? (handle.attr(PIN_ATTR) ?? "") : ""));
  const tag = useEditorState(() => (handle?.alive && handle.kind === "element" ? handle.tag : ""));
  if (!handle || handle.kind !== "element") return null;

  const on = new Set(motion.split(/\s+/).filter(Boolean));
  const toggle = (key: string) => {
    if (on.has(key)) on.delete(key);
    else on.add(key);
    const value = SCROLL_MOTION_PRESETS.map((p) => p.key).filter((k) => on.has(k)).join(" ");
    run("attr.set", { name: MOTION_ATTR, value: value || null, at: handle });
    if (!value) run("attr.set", { name: "data-scroll-range", value: null, at: handle });
  };

  return (
    <div className="border-base-300 flex min-w-0 flex-col gap-1.5 border-t pt-2" data-scroll-motion-control="">
      <div className="text-base-content/50 px-1 text-[10px] font-semibold tracking-wide uppercase">Move with scroll</div>
      <span className="text-base-content/50 px-1 text-[10px] leading-snug">Moves as visitors scroll, forward and back, and settles in place. Pick more than one to combine.</span>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Move with scroll">
        {SCROLL_MOTION_PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-pressed={on.has(p.key)}
            onClick={() => toggle(p.key)}
            className={`rounded-full border px-2 py-0.5 text-xs ${on.has(p.key) ? "border-primary bg-primary text-primary-content" : "border-base-300 text-base-content/70 hover:bg-neutral"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      {on.size > 0 && <AttrSegmented attr="data-scroll-range" label="Plays during" options={SCROLL_RANGES} />}
      {(tag === "section" || pin) && (
        <>
          <AttrSelect attr={PIN_ATTR} label="Pin this section" options={SCROLL_PINS} hint="Holds the section on screen while the page scrolls, so the motion inside it plays in turn." />
          {pin && <AttrSegmented attr="data-scroll-runway" label="Screens of scroll" options={SCROLL_RUNWAYS} />}
        </>
      )}
    </div>
  );
}
