import { test } from "node:test";
import assert from "node:assert/strict";
import { createEditor } from "../src/editor/createEditor.ts";
import { htmlKit } from "../src/kits/html/htmlKit.ts";
import { liquidKit } from "../src/kits/liquid/liquidKit.ts";
import { defineFilter } from "../src/runtime/defineFilter.ts";
import { onBatchComplete } from "../src/normalize/hooks.ts";

const P = "index.liquid";

test("rules in the editor: diagnostics after each dispatch that changed text", async () => {
  const e = await createEditor({ storage: { [P]: `<main>\n  <img src="a.png">\n</main>\n`, "data.json": "{" } });
  assert.deepEqual(e.diagnostics.map((d) => [d.rule, d.path]), [["img-alt", P]], "markup files only");
  const img = e.find(P, "img")[0]!;
  e.dispatch((tr) => tr.setAttr(img, "alt", "A"));
  assert.deepEqual(e.diagnostics, []);
});

test("rules in the editor: diagnostics are current inside onBatchComplete listeners order (before subscribers)", async () => {
  let seen = -1;
  const e = await createEditor({ storage: { [P]: `<p>x</p>\n` } });
  e.subscribe((s) => s.files, () => (seen = e.diagnostics.length));
  e.dispatch((tr) => tr.insert({ after: e.find(P, "p")[0]! }, `<img src="b.png">`));
  assert.equal(seen, 1);
});

test("rules on save: an error blocks the write; sanitize fixes are applied to the written text", async () => {
  const e = await createEditor({ storage: { [P]: `<p>x</p>\n` } });
  const p = e.find(P, "p")[0]!;
  e.dispatch((tr) => tr.insert({ after: p }, `<button onclick="go()" data-edit-src="x.liquid#1">Go</button>`));
  const ok = await e.save();
  assert.equal(ok.ok, true);
  // data-edit-src is never stored; the site's own handler is.
  assert.equal((await e.storage.read(P))!.text, `<p>x</p>\n<button onclick="go()">Go</button>\n`);
  assert.equal(e.state.files.get(P), `<p>x</p>\n<button onclick="go()">Go</button>\n`, "the editor holds what was written");
  e.dispatch((tr) => tr.insert({ after: e.find(P, "p")[0]! }, `{{ name | shout }}`));
  const r = await e.save();
  assert.equal(r.ok, false);
  assert.match(r.blocked[0]!.errors[0]!, /^rules: unknown-filter: unknown filter "shout" \(line 2/);
  assert.equal((await e.storage.read(P))!.text, `<p>x</p>\n<button onclick="go()">Go</button>\n`, "not written");
});

test("rules: the registry comes from the configured tags and filters (unknown-tag, unknown-filter, raw-only-trusted)", async () => {
  const shout = defineFilter({ name: "shout", returns: "string", describe: "Upper-case.", args: [], run: (v) => String(v).toUpperCase() });
  const badge = defineFilter({ name: "badge", returns: "html", describe: "A badge.", args: [], run: (v) => `<b>${v}</b>` });
  const src = `{{ a | shout }}\n{{ a | badge | raw }}\n{{ a | shout | raw }}\n{% foo %}\n{% include 'x' %}\n{% map lat: 1, lng: 2 %}{% endmap %}\n`;
  const e = await createEditor({ storage: { [P]: src }, extensions: [htmlKit(), liquidKit(), shout, badge] });
  const at = (severity: string) => e.diagnostics.filter((d) => d.severity === severity).map((d) => `${d.rule}@${src.slice(0, d.range.start).split("\n").length}`).sort();
  assert.deepEqual(at("error"), ["unknown-tag@4", "unknown-tag@5"]);
  assert.deepEqual(at("warning"), ["raw-only-trusted@3"]);
  const plain = await createEditor({ storage: { [P]: src } });
  assert.ok(plain.diagnostics.some((d) => d.rule === "unknown-filter" && d.message.includes("shout")));
});

test("rules on save: a page that prints a collection's rich text with | raw saves, with a warning", async () => {
  const src = `{% assign b = collections.book | first %}\n<div class="letter">{{ b.letter | raw }}</div>\n`;
  const e = await createEditor({ storage: { [P]: src }, extensions: [htmlKit(), liquidKit()] });
  e.dispatch((tr) => tr.setAttr(e.find(P, "div")[0]!, "class", "letter text-center"));
  const r = await e.save();
  assert.deepEqual(r.blocked, []);
  assert.equal((await e.storage.read(P))!.text, src.replace(`"letter"`, `"letter text-center"`));
  assert.deepEqual(e.diagnostics.map((d) => [d.rule, d.severity]), [["raw-only-trusted", "warning"]]);
});

test("rules on save: a page whose JSON script is written by a Liquid loop saves, the script unchanged", async () => {
  const src = `<p>x</p>\n<script type="application/json" id="cal">[{% for n in item.calendar %}{"a":{% if n.available %}1{% else %}0{% endif %}}{% unless forloop.last %},{% endunless %}{% endfor %}]</script>\n`;
  const e = await createEditor({ storage: { [P]: src }, extensions: [htmlKit(), liquidKit()] });
  e.dispatch((tr) => tr.setAttr(e.find(P, "p")[0]!, "class", "lead"));
  const r = await e.save();
  assert.deepEqual(r.blocked, []);
  assert.equal((await e.storage.read(P))!.text, src.replace("<p>", `<p class="lead">`));
  assert.ok(e.diagnostics.every((d) => d.rule === "no-liquid-tag-in-script" && d.severity === "warning"));
});

test("rules on save: a note for the AI, a name filled in by Liquid and an unknown data-edit-* attribute never block the save", async () => {
  const src = `<p data-edit-name="Photo {{ forloop.index }}" data-edit-mood="calm">x</p>\n`;
  const e = await createEditor({ storage: { [P]: src }, extensions: [htmlKit(), liquidKit()] });
  e.dispatch((tr) => tr.setAttr(e.find(P, "p")[0]!, "data-edit-note", "Swap once the page exists."));
  const r = await e.save();
  assert.deepEqual(r.blocked, []);
  assert.match((await e.storage.read(P))!.text, /data-edit-name="Photo \{\{ forloop\.index \}\}" data-edit-mood="calm" data-edit-note="Swap once the page exists\."/);
});

test("rules: an editor configured without kits runs no rules", async () => {
  const e = await createEditor({ storage: { [P]: `<img src="a">` }, extensions: [onBatchComplete("noop", () => {})] });
  assert.deepEqual(e.diagnostics, []);
  assert.equal((await e.save()).ok, true);
});
