import { fire, resetDom, tick } from "../setup.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as calc from "../../src/chunks/calc.ts";
import * as state from "../../src/chunks/state.ts";
import * as steps from "../../src/chunks/steps.ts";

const $ = <T extends HTMLElement = HTMLInputElement>(sel: string) => document.querySelector<T>(sel)!;
const visible = () => [...document.querySelectorAll<HTMLElement>("[data-step]")].filter((s) => !s.hidden).map((s) => s.id);

function page(attrs = "") {
  resetDom(`<form method="post" action="/s" data-steps${attrs}>
    <p data-step-label></p><progress data-step-progress></progress>
    <fieldset data-step id="a"><legend>Service</legend>
      <input type="radio" name="service" value="Roof" data-amount="500" required><input type="radio" name="service" value="Paint" data-amount="200"></fieldset>
    <fieldset data-step id="b" data-step-if="field:service=Roof"><legend>Size</legend><input type="number" name="sq-ft" required></fieldset>
    <fieldset data-step id="c"><legend>You</legend><input type="email" name="email" required>
      <input type="checkbox" name="extras" value="Gutters" data-amount="50"><input type="checkbox" name="extras" value="Skylight" data-amount="75"></fieldset>
    <input type="hidden" name="estimate" data-calc="service_amount + sq_ft * 2 + extras_amount" data-calc-format="money">
    <strong data-calc="estimate" data-calc-format="money"></strong>
    <p id="big" data-state-show="field:estimate>1000" hidden>Big job</p>
    <button type="button" data-step-back>Back</button><button type="button" data-step-next>Next</button><button type="submit">Send</button>
  </form>`);
  document.querySelectorAll("[data-state-show]").forEach((e) => state.mount(e));
  steps.mount($("form"));
  document.querySelectorAll("[data-calc]").forEach((e) => calc.mount(e));
}
const pick = (sel: string) => (($(sel).checked = true), fire($(sel), "input"), fire($(sel), "change"));
const type = (sel: string, v: string) => (($(sel).value = v), fire($(sel), "input"));
const next = () => $("[data-step-next]").click();

describe("multi-step forms", () => {
  it("shows one step, and won't move on until it's answered", () => {
    page();
    assert.deepEqual(visible(), ["a"]);
    assert.ok($("[data-step-back]").hidden && $("[type=submit]").hidden && !$("[data-step-next]").hidden);
    next();
    assert.deepEqual(visible(), ["a"]);
    pick('[value="Roof"]');
    next();
    assert.deepEqual(visible(), ["b"]);
    assert.equal($("[data-step-label]").textContent, "Step 2 of 3");
    assert.equal($("progress").getAttribute("max"), "3");
    $("[data-step-back]").click();
    assert.deepEqual(visible(), ["a"]);
  });

  it("leaves out a step that doesn't apply: not asked, sent or counted", () => {
    page();
    pick('[value="Roof"]');
    type('[name="sq-ft"]', "100");
    assert.equal($('[name="estimate"]').value, "$700");
    pick('[value="Paint"]');
    assert.ok($('[name="sq-ft"]').disabled);
    assert.equal($('[name="estimate"]').value, "$200");
    next();
    assert.deepEqual(visible(), ["c"]);
    assert.equal($("[data-step-label]").textContent, "Step 2 of 2");
    assert.ok($("[data-step-next]").hidden && !$("[type=submit]").hidden);
    pick('[value="Roof"]');
    assert.ok(!$('[name="sq-ft"]').disabled);
    assert.equal($('[name="estimate"]').value, "$700");
  });

  it("Enter moves on, and only the last step sends", () => {
    page();
    let sent = 0;
    $("form").addEventListener("submit", (e) => (e.preventDefault(), sent++));
    pick('[value="Paint"]');
    fire($("form"), "submit");
    assert.deepEqual(visible(), ["c"]);
    fire($("form"), "submit");
    assert.equal(sent, 0); // no email yet
    type('[name="email"]', "a@b.co");
    fire($("form"), "submit");
    assert.equal(sent, 1);
  });

  it("auto moves on for a pointer, not for arrow keys", async () => {
    page('="auto"');
    $('[value="Paint"]').click();
    await tick(250);
    assert.deepEqual(visible(), ["a"]);
    fire($('[value="Paint"]'), "pointerup");
    $('[value="Paint"]').click();
    await tick(250);
    assert.deepEqual(visible(), ["c"]);
  });
});

describe("data-calc", () => {
  it("adds ticked amounts, shows the result, and gates on its plain number", () => {
    page();
    pick('[value="Roof"]');
    type('[name="sq-ft"]', "300.25");
    pick('[value="Gutters"]');
    pick('[value="Skylight"]');
    assert.equal($("strong").textContent, "$1,225.50");
    assert.equal($("#big").hidden, false);
    type('[name="sq-ft"]', "10");
    assert.equal($("strong").textContent, "$645");
    assert.equal($("#big").hidden, true);
  });

  it("is blank when it can't be worked out, and so is what uses it", () => {
    resetDom('<form><input name="n" value="0"><input type="hidden" name="x" data-calc="10 / n"><b data-calc="x + 1"></b><i data-calc="nope("></i></form>');
    calc.mount($("[data-calc]"));
    assert.equal($('[name="x"]').value, "");
    assert.equal($("b").textContent, "");
    assert.equal($("i").textContent, "");
    type('[name="n"]', "4");
    assert.equal($("b").textContent, "3.5");
  });

  it("finds the answer picked most, and uses the page's currency", () => {
    const q = (n: number, v: string) => `<input type="radio" name="q${n}" value="${v}" checked>`;
    resetDom(`<form data-currency="cad">${q(1, "Calm")}${q(2, "Bold")}${q(3, "Bold")}<b data-calc="most(q1, q2, q3)"></b><i data-calc="1200" data-calc-format="money"></i></form>`);
    calc.mount($("b"));
    assert.equal($("b").textContent, "Bold");
    assert.equal($("i").textContent, "CA$1,200");
  });

  it("answers that keep changing each other stop", () => {
    resetDom('<form data-steps><div data-step><input name="a" value="1"></div><div data-step data-step-if="field:t<5"><input name="b" value="9"></div><input type="hidden" name="t" data-calc="a + b"></form>');
    steps.mount($("form"));
    calc.mount($("[data-calc]"));
    type('[name="a"]', "2");
    assert.ok($('[name="t"]').value);
  });
});
