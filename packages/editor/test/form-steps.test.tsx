// The settings of a form asked one step at a time: shown only where they do something.
import "./setup.ts";
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { act } from "react";
import { liquidKit } from "@pagehub/engine/kits";
import { buildStepTest, parseStepTest, questionsBefore } from "../src/features/inspector/controls/element/formSteps.ts";
import type { Rendered } from "./harness.tsx";
import { inspector, pageEditor, select } from "./inspectorFixture.tsx";

const F = "index.liquid";
let r: Rendered | null = null;
const close = () => {
  r?.unmount();
  r = null;
};
afterEach(() => {
  close();
  localStorage.clear();
});
const open = (src: string, sel = "#a") => {
  close();
  const e = pageEditor({ [F]: src }, [liquidKit()]);
  select(e, sel);
  r = inspector(e);
  return e;
};
const rows = () => [...r!.container.querySelectorAll("[data-row]")].map((x) => x.getAttribute("data-row")!).filter((x) => x.startsWith("form.step"));

const FIRST = `<div data-step><label><input type="radio" name="service" value="roof">Roof</label><label><input type="radio" name="service" value="gutters">Gutters</label><input name="zip"></div>`;
const steps = (attrs: string) => `{% form 'x', data-steps: 'on' %}${FIRST}<div id="a"${attrs}><input name="size"></div><button id="b">Next</button>{% endform %}\n`;

it("an ordinary box or button has no step settings, in a form or out of one", () => {
  for (const src of [`<div id="a">x</div>`, `<button id="a">x</button>`, `{% form 'x' %}<div id="a">x</div>{% endform %}`, `<form><button id="a">x</button></form>`]) {
    open(src);
    assert.deepEqual(rows(), [], src);
  }
});

it("in a stepped form a box can be a step; Ask only if comes with it", () => {
  open(steps(""));
  assert.deepEqual(rows(), ["form.step"]);
  open(steps(" data-step"));
  assert.deepEqual(rows(), ["form.step", "form.stepIf"]);
  open(steps(""), "#b");
  assert.deepEqual(rows(), ["form.stepNext", "form.stepBack"]);
  open(`<form data-steps>${FIRST}<div id="a"></div></form>`);
  assert.deepEqual(rows(), ["form.step"], "a plain <form>");
  open(`<form data-steps><div data-step><div id="a">x</div></div></form>`);
  assert.deepEqual(rows(), [], "a box inside a step isn't one too");
});

it("a setting already on stays visible outside a stepped form, so it can be turned off", () => {
  open(`<div id="a" data-step>x</div>`);
  assert.ok(rows().includes("form.step"));
});

it("offers the earlier questions and their answers", () => {
  const e = pageEditor({ [F]: steps(" data-step").replace("</button>", `</button><select name="later"><option>One</option></select>`) }, [liquidKit()]);
  const a = e.get("#a");
  assert.deepEqual([...questionsBefore(a.parent()!, a)], [["service", ["roof", "gutters"]], ["zip", []]]);
});

it("reads and writes the test the visitor's page runs", () => {
  for (const s of ["field:service=roof", "field:service!=Windows only", "field:zip", "!field:zip", "field:who=R&B"]) assert.equal(buildStepTest(parseStepTest(s)!), s);
  for (const s of ["field:a=1&&field:b=2", "field:score>=5", "store:x=1"]) assert.equal(parseStepTest(s), null, s);
});

it("an unusual test stays editable as text", () => {
  open(steps(` data-step data-step-if="field:score>=5"`));
  assert.equal((document.getElementById("input-step-if") as HTMLInputElement).value, "field:score>=5");
});

it("Questions on the form turns steps on and off, on a form tag and on a plain <form>", async () => {
  for (const [src, sel, on, off] of [
    [`{% form 'x' %}<div id="a">x</div>{% endform %}\n`, null, `{% form 'x', data-steps: 'on' %}<div id="a">x</div>{% endform %}\n`, `{% form 'x' %}<div id="a">x</div>{% endform %}\n`],
    [`<form id="f"><div id="a">x</div></form>\n`, "#f", `<form id="f" data-steps="on"><div id="a">x</div></form>\n`, `<form id="f"><div id="a">x</div></form>\n`],
  ] as const) {
    close();
    const e = pageEditor({ [F]: src }, [liquidKit()]);
    act(() => e.select(sel ? e.get(sel) : e.get("#a").parent()!));
    r = inspector(e);
    const pick = async (label: string) => {
      await r!.click(document.getElementById("input-form-steps")!);
      const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => o.textContent!.trim() === label);
      assert.ok(option, label);
      await r!.click(option);
    };
    await pick("One step at a time");
    assert.equal(e.text(), on);
    await pick("All at once");
    assert.equal(e.text(), off);
  }
});
