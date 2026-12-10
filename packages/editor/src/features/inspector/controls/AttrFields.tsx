/** Labelled fields bound to one attribute on the inspected element ("" removes it): the Animation popover's rows. */
import { useEditorState, useInspectedHandle, useRunCommand } from "../../../react/bindings";
import { TOOLTIP_ID } from "../../../primitives/tooltip";
import { ToolbarItemView } from "../../toolbar/ToolbarItemView";
import { ToolbarSegmentedControl } from "../../toolbar/primitives/ToolbarSegmentedControl";

/** A labelled segmented control bound to one attribute on the inspected element ("" removes it). */
export function AttrSegmented({ attr, label, options, hint }: { attr: string; label: string; options: readonly { value: string; label: string; aria?: string }[]; hint?: string }) {
  const handle = useInspectedHandle();
  const run = useRunCommand();
  const value = useEditorState(() => (handle?.alive && handle.kind === "element" ? (handle.attr(attr) ?? "") : ""));
  if (!handle) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1" data-animation-attr={attr}>
      <span className="text-base-content/60 px-1 text-[11px]">{label}</span>
      <ToolbarSegmentedControl
        dense
        tooltipId={TOOLTIP_ID}
        aria-label={label}
        value={value}
        onChange={(v) => void run("attr.set", { name: attr, value: v || null, at: handle })}
        options={options.map((o) => ({ value: o.value, label: o.label, ariaLabel: o.aria ?? o.label, tooltip: o.aria }))}
      />
      {hint && <span className="text-base-content/50 px-1 text-[10px] leading-snug">{hint}</span>}
    </div>
  );
}

/** A labelled select bound to one attribute on the inspected element ("" removes it). */
export function AttrSelect({ attr, label, options, hint }: { attr: string; label: string; options: readonly { value: string; label: string }[]; hint?: string }) {
  const handle = useInspectedHandle();
  const run = useRunCommand();
  const value = useEditorState(() => (handle?.alive && handle.kind === "element" ? (handle.attr(attr) ?? "") : ""));
  if (!handle) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1" data-animation-attr={attr}>
      <ToolbarItemView
        label={label}
        inputId={attr}
        placeholder="None"
        type="select"
        value={value}
        valueLabels={options.map((o) => o.value)}
        formatLabel={(v) => options.find((o) => o.value === v)?.label ?? v}
        onChange={(v) => void run("attr.set", { name: attr, value: v || null, at: handle })}
      />
      {hint && <span className="text-base-content/50 px-1 text-[10px] leading-snug">{hint}</span>}
    </div>
  );
}
