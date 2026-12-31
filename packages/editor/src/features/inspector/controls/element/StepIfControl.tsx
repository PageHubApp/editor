import { useEditorState } from "../../../../react/bindings";
import { useCommit } from "../../../liquid/useCommit";
import { ToolbarItemView } from "../../../toolbar/ToolbarItemView";
import { handleKey, type ElementControlProps } from "./elementControlShared";
import { buildStepTest, formAround, parseStepTest, questionsBefore, type StepTest } from "./formSteps";

const ALWAYS = "Always";
const ANY = "Any answer";

/** Form step **Ask only if**: the earlier question and the answer that brings this step up. */
export function StepIfControl({ handle }: ElementControlProps) {
  const commit = useCommit();
  const source = useEditorState((s) => (void s.files.get(handle.path), handle.alive ? (handle.attr("data-step-if") ?? "") : ""));
  const form = formAround(handle);
  if (!form) return null;
  const write = (value: string | null) => void commit("attr.set", { name: "data-step-if", value, at: handle });
  const test = parseStepTest(source);
  const key = handleKey(handle);
  if (source && !test) return <ToolbarItemView key={key} label="Ask only if" inputId="step-if" type="text" value={source} onChange={(v) => write(String(v) || null)} />;

  const questions = questionsBefore(form, handle);
  const names = [...new Set([...questions.keys(), ...(test ? [test.field] : [])])];
  const answers = test ? [...new Set([...(questions.get(test.field) ?? []), ...(test.answer ? [test.answer] : [])])] : [];
  const set = (patch: Partial<StepTest>) => test && write(buildStepTest({ ...test, ...patch }));
  return (
    <div className="flex min-w-0 flex-col gap-2" data-step-if-control="">
      <ToolbarItemView label="Ask only if" inputId="step-if-question" type="select" value={test?.field ?? ALWAYS} valueLabels={[ALWAYS, ...names]} onChange={(v) => write(!v || v === ALWAYS ? null : buildStepTest({ field: String(v), not: false, answer: "" }))} />
      {test && (
        <>
          <ToolbarItemView label="Answer" inputId="step-if-not" type="radio" value={test.not ? "not" : "is"} onChange={(v) => set({ not: v === "not" })} options={[{ value: "is", label: "Is" }, { value: "not", label: "Is not" }]} />
          {questions.get(test.field)?.length ? (
            <ToolbarItemView label="" inputId="step-if-answer" type="select" value={test.answer || ANY} valueLabels={[ANY, ...answers]} onChange={(v) => set({ answer: !v || v === ANY ? "" : String(v) })} />
          ) : (
            <ToolbarItemView key={`${key}:${test.field}`} label="" inputId="step-if-answer" type="text" placeholder={ANY} value={test.answer} onChange={(v) => set({ answer: String(v ?? "").replace(/&&|\|\|/g, "").trim() })} />
          )}
        </>
      )}
      {!names.length && <span className="text-base-content/50 text-[11px]">Add a question in an earlier step first.</span>}
    </div>
  );
}
