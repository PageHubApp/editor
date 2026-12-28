import { useEditorState } from "../../../../react/bindings";
import { useCommit } from "../../../liquid/useCommit";
import { ToolbarItemView } from "../../../toolbar/ToolbarItemView";
import type { ElementControlProps } from "./elementControlShared";
import { privateArg, privateFormOf, privateNames } from "./privateBoxes";

/** Form box **Encrypt answer**: puts the box's name in its form's `private:` list. */
export function PrivateAnswerControl({ handle }: ElementControlProps) {
  const commit = useCommit();
  const on = useEditorState((s) => {
    void s.files.get(handle.path);
    const form = privateFormOf(handle);
    return !!form && privateNames(form).includes(handle.attr("name") ?? "");
  });
  const set = (next: boolean) => {
    const form = privateFormOf(handle);
    if (form) commit("liquid.setArg", { name: "private", value: privateArg(form, handle.attr("name")!, next), at: form });
  };
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <ToolbarItemView key={String(on)} label="Encrypt answer" inputId="formelement-private" type="toggle" on="on" value={on ? "on" : ""} onChange={(v) => set(!!v)} />
      <span className="text-base-content/50 text-[11px]">For a license, passport or tax ID. It stays out of emails, and an owner opens it in the inbox with a code.</span>
    </div>
  );
}
