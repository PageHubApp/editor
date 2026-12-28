// "Encrypt answer" on a form box writes the box's name in its form tag's `private:` list.
import "./setup.ts";
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { liquidKit } from "@pagehub/engine/kits";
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
const toggle = () => document.getElementById("input-formelement-private") as HTMLInputElement | null;
const form = (args = "", more = "") => `{% form 'rental'${args} %}<div><input id="a" name="license"></div><input id="b" name="passport">${more}{% endform %}\n`;

it("turns on and off, one undo step each", async () => {
  const e = open(form(", to: 'a@b.co'"));
  assert.equal(toggle()!.checked, false);
  await r!.click(toggle()!);
  assert.equal(e.text(), form(", to: 'a@b.co', private: 'license'"));
  assert.equal(toggle()!.checked, true);
  await r!.click(toggle()!);
  assert.equal(e.text(), form(", to: 'a@b.co'"));
  assert.ok(e.undo());
  assert.equal(e.text(), form(", to: 'a@b.co', private: 'license'"));
});

it("keeps the form's other private boxes and drops names no box has any more", async () => {
  const e = open(form(", private: 'passport,old_name'"));
  await r!.click(toggle()!);
  assert.equal(e.text(), form(", private: 'passport,license'"));
});

it("only shows on a named box in a form that goes to the inbox", () => {
  for (const src of [form(", map: 'x=license'"), form(", request: 'cars'"), `<form><input id="a" name="license"></form>`, form().replace(' name="license"', ""), form().replace('name="license"', 'name="{{ n }}"')]) {
    open(src);
    assert.equal(toggle(), null, src);
  }
});
