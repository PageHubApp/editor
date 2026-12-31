import "./setup.ts";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { listAround, listFor } from "../src/features/parts/structure.ts";
import { TOOLBOX_PRESETS } from "../src/features/add/toolboxPresets.generated.ts";
import { pageEditor } from "./inspectorFixture.tsx";

const preset = (label: string) => TOOLBOX_PRESETS.find((p) => p.label === label)!.snippet;
const open = (html: string) => pageEditor({ "index.liquid": html });

describe("lists read from the page's structure", () => {
  it("a tab is its button and its content, found from anywhere inside", () => {
    const e = open(preset("Tabs"));
    for (const sel of ["button", "[data-tab-group]", "[data-tab-group] > div"]) {
      const list = listAround(e.get(sel))!;
      assert.deepEqual(list.items.map((i) => i.label), ["Overview", "Features", "Pricing"], sel);
      assert.deepEqual(list.items.map((i) => i.nodes[1]!.attr("id")), list.items.map((i) => i.nodes[0]!.attr("data-tab-target")), sel);
      assert.equal(list.root.parent(), null, sel);
    }
  });

  it("hand-made markup reads the same way: any buttons that open something by id", () => {
    const e = open(`<section><div><button aria-controls="a">One</button><button aria-controls="b">Two</button></div><div><div id="a">x</div><div id="b">y</div></div></section>`);
    const list = listAround(e.get("button"))!;
    assert.deepEqual(list.items.map((i) => [i.label, i.nodes.length]), [["One", 2], ["Two", 2]]);
    assert.equal(list.root.tag, "section");
  });

  it("a menu and its phone copy are one list", () => {
    const list = listAround(open(preset("Navbar")).get("a"))!;
    assert.deepEqual(list.items.map((i) => i.label), ["Home", "Features", "Pricing", "Get started"]);
    assert.ok(list.items.every((i) => i.nodes.length === 2 && i.titles.length === 2));
  });

  it("two copies of an accordion on one page are two lists, and nothing near them shows either", () => {
    const e = open(`<main><div id="t">${preset("Tabs")}</div><div id="one">${preset("Accordion")}</div><div id="two">${preset("Accordion")}</div></main>`);
    for (const at of ["#one", "#two"]) {
      const list = listAround(e.get(`${at} details`))!;
      assert.ok(list.items.length > 1 && list.items.every((i) => i.nodes.length === 1), at);
      assert.ok(e.get(at).range.from <= list.root.range.from && list.root.range.to <= e.get(at).range.to, `${at}: its own questions`);
    }
    assert.deepEqual(listFor(e.get("#t"))!.items.map((i) => i.label), ["Overview", "Features", "Pricing"], "the box around the tabs shows the tabs");
  });

  it("list points, dropdown options and boxes in a grid", () => {
    assert.deepEqual(listAround(open(preset("Bulleted List")).get("li"))!.items.map((i) => i.label), ["First point", "Second point", "Third point"]);
    assert.deepEqual(listAround(open(preset("Dropdown")).get("div > div > button"))!.items.map((i) => i.label), ["Option 1", "Option 2", "Option 3"]);
    assert.equal(listAround(open(preset("Three columns")).get("div > div"))!.items.length, 3);
  });

  it("one box holding different things is not a list", () => {
    assert.equal(listAround(open(`<section><h2>Hi</h2><p>There</p><a href="#">Go</a></section>`).get("p")), null);
  });
});
