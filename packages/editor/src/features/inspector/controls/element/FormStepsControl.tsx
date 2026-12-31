import { useEditorState } from "../../../../react/bindings";
import { useCommit } from "../../../liquid/useCommit";
import { ToolbarItemView } from "../../../toolbar/ToolbarItemView";
import type { ElementControlProps } from "./elementControlShared";
import { stepsMode, type StepsMode } from "./formSteps";

const CHOICES: Readonly<Record<StepsMode, string>> = { off: "All at once", on: "One step at a time", auto: "One step at a time, moving on when an answer is picked" };

/** Form **Questions**: all at once, or one step at a time (`data-steps` on a `<form>` or a `{% form %}`). */
export function FormStepsControl({ handle }: ElementControlProps) {
  const commit = useCommit();
  const mode = useEditorState((s) => (void s.files.get(handle.path), handle.alive ? stepsMode(handle) : "off"));
  const set = (v: string) => {
    if (v === mode) return;
    if (handle.kind === "element") commit("attr.set", { name: "data-steps", value: v === "off" ? null : v, at: handle });
    else commit("liquid.setArg", { name: "data-steps", value: v === "off" ? "" : `'${v}'`, at: handle });
  };
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <ToolbarItemView label="Questions" inputId="form-steps" type="select" value={mode} valueLabels={["off", "on", "auto"]} formatLabel={(v) => CHOICES[v as StepsMode] ?? v} onChange={(v) => set(String(v || "off"))} />
      {mode !== "off" && (
        <span className="text-base-content/50 text-[11px]">
          Select each part of the form and turn on Is a step, then turn on Goes to next step on a button. You see every step here. Visitors see one at a time.
        </span>
      )}
    </div>
  );
}
