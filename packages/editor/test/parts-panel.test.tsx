import "./setup.ts";
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import type { TestEditor } from "@pagehub/engine/testing";
import { listFor } from "../src/features/parts/structure.ts";
import { toolboxTiles } from "../src/features/add/toolboxCatalog.ts";
import { inspector, pageEditor, select } from "./inspectorFixture.tsx";
import type { Rendered } from "./harness.tsx";

let shown: Rendered | null = null;
afterEach(() => { shown?.unmount(); shown = null; });

const preset = (label: string) => (toolboxTiles().find((t) => t.label === label)!.insert as { snippet: string }).snippet;
const src = (e: TestEditor) => e.state.files.get("index.liquid")!;
const setup = (label: string, sel: string) => {
  const e = pageEditor({ "index.liquid": `<section>${preset(label)}</section>` });
  select(e, sel);
  const r = (shown = inspector(e));
  return { e, r, rows: () => r.all("[data-part-name]").map((x) => x.textContent) };
};

describe("the parts list in the sidebar", () => {
  it("adds a tab: a button and its content, connected and closed", async () => {
    const { e, r, rows } = setup("Tabs", "[data-tab-group] div");
    assert.deepEqual(rows(), ["Overview", "Features", "Pricing"]);
    await r.click(r.get("[data-parts-add]"));
    assert.deepEqual(rows(), ["Overview", "Features", "Pricing", "Tab 4"]);
    const id = e.state.selection.primary!.attr("data-tab-target")!;
    const content = e.get(`#${id}`);
    assert.ok(content.classes().includes("hidden"));
    assert.match(content.text(), /Tab 4 content goes here/);
    assert.equal(e.state.selection.primary!.attr("data-state-class")!.includes(`=${id}=>`), true);
    assert.equal(new Set([...src(e).matchAll(/ id="([^"]+)"/g)].map((m) => m[1])).size, 4);
    act(() => void e.run("history.undo"));
    select(e, "button");
    assert.deepEqual(rows(), ["Overview", "Features", "Pricing"], "one undo step");
  });

  it("moving and deleting takes the content along, and the first tab opens first", async () => {
    const { e, r, rows } = setup("Tabs", "button");
    act(() => void e.run("parts.move", { root: listFor(e.get("button"))!.root, index: 2, to: 0 }));
    assert.deepEqual(rows(), ["Pricing", "Overview", "Features"]);
    const contents = () => [...src(e).matchAll(/<div class="([^"]*)" id="([^"]+)"[^>]*?(data-state-on="load")?>/g)].map((m) => [m[2]!.at(-1), m[1]!.includes("hidden"), !!m[3]]);
    assert.deepEqual(contents(), [["2", false, true], ["0", true, false], ["1", true, false]]);
    await r.click(r.all("[data-part-remove]")[0]!);
    assert.deepEqual(contents(), [["0", false, true], ["1", true, false]]);
  });

  it("renaming a menu link changes the phone menu too", async () => {
    const { e, r } = setup("Navbar", "a");
    await r.click(r.all("[data-part-rename]")[1]!);
    await r.type(r.get("[data-part-input]"), "Why us & more");
    await act(async () => { const i = r.get("[data-part-input]"); i.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    assert.equal(src(e).split("Why us &amp; more").length - 1, 2);
    await r.click(r.get("[data-parts-add]"));
    assert.equal(src(e).split(">New link<").length - 1, 2);
    assert.ok(src(e).indexOf(">New link<") < src(e).indexOf(">Get started<"), "before the button that ends the menu");
  });

  for (const [label, sel, add] of [["Accordion", "summary p", "Add question"], ["Bulleted List", "li div", "Add item"], ["Image Carousel", "[data-carousel] p", "Add slide"], ["Table", "td div", "Add row"], ["Three columns", "section > div", "Add box"], ["Contact Form", "input", "Add field"], ["Dropdown", "section > div > button", "Add option"], ["Social Icons", "button", "Add button"]] as const)
    it(`${label}: "${add}" adds one, and the page still parses`, async () => {
      const { r, rows } = setup(label, sel);
      const before = rows().length;
      assert.equal(r.get("[data-parts-add]").textContent, add);
      await r.click(r.get("[data-parts-add]"));
      assert.equal(rows().length, before + 1);
      await r.click(r.all("[data-part-remove]").at(-1)!);
      assert.equal(rows().length, before);
    });

  it("a popup, a menu and a cookie notice can be opened from anywhere in them", () => {
    for (const [label, says] of [["Modal", "Open the popup"], ["Dropdown", "Open the menu"], ["Mobile Menu", "Open the menu"], ["Cookie Consent", "Open the cookie notice"]] as const) {
      const { r } = setup(label, "button");
      assert.equal(r.get("[data-parts-open]").textContent, says, label);
      r.unmount();
      shown = null;
    }
  });

  it("text on its own has no list", () => {
    const e = pageEditor({ "index.liquid": "<section><h2>Hi</h2><p>There</p></section>" });
    select(e, "p");
    shown = inspector(e);
    assert.equal(document.querySelector("[data-parts-panel]"), null);
  });
});
