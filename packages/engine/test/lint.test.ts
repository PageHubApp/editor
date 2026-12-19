import { test } from "node:test";
import assert from "node:assert/strict";
import { lint, type LintRuleId } from "../src/index.ts";
import { SAMPLE } from "./helpers.ts";

const cases: Array<[string, string, LintRuleId[]]> = [
  ["tag in attribute list", `<div {% if x %}class="a"{% endif %} id="b">hi</div>`, ["no-liquid-in-attr-list"]],
  ["output in attribute list", `<input {{ attrs }} name="q">`, ["no-liquid-in-attr-list"]],
  // The gated action the editor's "only fire when" writes (editor actionGate.ts): one {% if %} of action attributes.
  ["a gated action", `<button class="btn" {% if customer %}data-cart="add"{% endif %}>Buy</button>`, []],
  ["a gated action with several attributes and an output value", `<a class="btn" {% if customer == blank %}data-cart="add" data-cart-id="{{ p.id }}" href="/shop"{% endif %}>Buy</a>`, []],
  ["a gated action with else", `<button {% if customer %}data-cart="add"{% else %}data-cart="open"{% endif %}>x</button>`, ["no-liquid-in-attr-list"]],
  ["a gated action with elsif", `<button {% if a %}data-cart="add"{% elsif b %}data-cart="open"{% endif %}>x</button>`, ["no-liquid-in-attr-list"]],
  ["unless in an attribute list", `<button {% unless customer %}data-cart="add"{% endunless %}>x</button>`, ["no-liquid-in-attr-list"]],
  ["an on* handler in a gate", `<button {% if customer %}onclick="go()"{% endif %}>x</button>`, ["no-liquid-in-attr-list"]],
  ["a javascript: URL in a gate", `<a {% if customer %}href="javascript:alert(1)"{% endif %}>x</a>`, ["no-liquid-in-attr-list"]],
  ["an editor attribute in a gate", `<button {% if customer %}data-edit-id="abcdef"{% endif %}>x</button>`, ["no-liquid-in-attr-list"]],
  ["a tag nested in a gate", `<button {% if a %}{% if b %}data-cart="add"{% endif %}{% endif %}>x</button>`, ["no-liquid-in-attr-list"]],
  ["an empty gate", `<button {% if a %}{% endif %}>x</button>`, ["no-liquid-in-attr-list"]],
  ["element split across branches", `{% if x %}<a href="/">{% else %}<span>{% endif %}text{% if x %}</a>{% else %}</span>{% endif %}`, ["no-dangling-close", "no-dangling-open"]],
  ["{% if %} inside an attribute value is allowed (Shopify Liquid)", `<div class="card {% if x %}active{% else %}idle{% endif %}" aria-current="{% if here %}page{% endif %}">hi</div>`, []],
  ["{{ output }} inside an attribute value is allowed", `<div class="card {{ variant }}" data-id="{{ item.id | escape }}">hi</div>`, []],
  ["Liquid in an attribute name", `<div data-{{ k }}="v">hi</div>`, ["static-attr-name"]],
  ["Liquid as a tag name", `<{{ tag }} class="a">x</{{ tag }}>`, ["static-tag-name"]],
  ["unclosed HTML", `<div>\n<p>x</div>`, ["parse"]],
  ["the sample page", SAMPLE, []],
  ["where with a true/false, number or variable value", `{% assign a = rows | where: 'featured', true %}{% assign b = rows | where: 'rating', 5 %}{% assign c = rows | where: 'cat', request.query.cat %}`, []],
  ["where with no field", `{% assign a = rows | where %}`, ["filter-literal-args"]],
  ["image_url with a text width", `{{ id | image_url: width: 'big' }}`, ["filter-literal-args"]],
  ["image_url with a variable width", `{{ id | image_url: width: w | image_tag: alt: 'x' }}`, []],
  ["image_url with an unknown option", `{{ id | image_url: size: 800 }}`, ["filter-literal-args"]],
  ["handleize with an argument", `{{ t | handleize: 'x' }}`, ["filter-literal-args"]],
  ["a filter outside the built-ins", `{{ t | upcase | append: 5 }}`, []],
  ["blank or true", `{% if item.inStock == blank or item.inStock == true %}<button>Add</button>{% endif %}`, ["no-blank-or-true"]],
  ["true or blank", `{% unless p.ok == true or p.ok == blank %}x{% endunless %}`, ["no-blank-or-true"]],
  ["blank or true in elsif", `{% if a %}x{% elsif item.inStock == blank or item.inStock == true %}y{% endif %}`, ["no-blank-or-true"]],
  ["blank or true inside an attribute gate", `<button {% if item.inStock == blank or item.inStock == true %}data-cart="add"{% endif %}>x</button>`, ["no-blank-or-true"]],
  ["!= false", `{% if item.inStock != false %}x{% endif %}{% if item.inStock == false %}y{% endif %}`, []],
  ["blank or true on two different values", `{% if a == blank or b == true %}x{% endif %}`, []],
  ["blank on its own", `{% if company.phone == blank %}x{% endif %}`, []],
  ["a popover with a display class", `<div id="v" popover="manual" class="fixed inset-0 bg-neutral/95 flex items-center justify-center"><img src="a.jpg" alt=""></div>`, ["no-shown-closed-overlay"]],
  ["a dialog with a display class", `<dialog id="d" class="grid place-items-center"><p>x</p></dialog>`, ["no-shown-closed-overlay"]],
  ["an important display class on a popover", `<ul popover class="!block">x</ul>`, ["no-shown-closed-overlay"]],
  ["ph-overlay hidden on the popover, layout inside", `<div id="v" popover class="ph-overlay hidden fixed inset-0"><div class="flex items-center justify-center">x</div></div>`, []],
  ["hidden with a display class", `<div popover class="hidden flex">x</div>`, []],
  ["a variant display class on a popover", `<div popover class="fixed inset-0 popover-open:flex md:grid">x</div>`, []],
  ["a display class on a plain div", `<div class="flex">x</div>`, []],
  ["a DaisyUI modal dialog", `<dialog id="m" class="modal" closedby="any"><div class="modal-box flex">x</div></dialog>`, []],
];

test("lint: blank-or-true names the value and its fix is != false", () => {
  const src = `{% if item.inStock == blank or item.inStock == true %}x{% endif %}`;
  const issues = lint(src).filter((i) => i.rule === "no-blank-or-true");
  assert.equal(issues.length, 1);
  assert.equal(src.slice(issues[0]!.range.start, issues[0]!.range.end), "item.inStock == blank or item.inStock == true");
  assert.match(issues[0]!.message, /item\.inStock != false/);
});

test("lint: a filter argument error names the filter and points at the argument", () => {
  const src = `{{ id | image_url: width: 'big' }}`;
  const [issue] = lint(src);
  assert.equal(issue!.message, `filter "image_url" option width: expected a number`);
  assert.equal(src.slice(issue!.range.start, issue!.range.end), "width: 'big'");
});

for (const [label, src, expected] of cases) {
  test(`lint: ${label}`, () => {
    const issues = lint(src);
    assert.deepEqual([...new Set(issues.map((i) => i.rule))].sort(), [...expected].sort());
    for (const i of issues) assert.ok(i.range.start >= 0 && i.range.end <= src.length && i.range.start <= i.range.end);
  });
}

test("lint: a parse error points at the offending tag", () => {
  const src = `<div>\n<p>x</div>`;
  const [issue] = lint(src);
  assert.equal(src.slice(issue!.range.start, issue!.range.end), "</div>");
});

test("lint: issue ranges point at the offending source", () => {
  const src = `<input class="q" {{ attrs }} name="q">`;
  const [issue] = lint(src);
  assert.equal(src.slice(issue!.range.start, issue!.range.end), "{{ attrs }}");
});

test("lint: a shown closed overlay names the class and the fix", () => {
  const [issue] = lint(`<div popover class="fixed inset-0 flex items-center">x</div>`).filter((i) => i.rule === "no-shown-closed-overlay");
  assert.ok(issue);
  assert.match(issue.message, /class "flex"/);
  assert.match(issue.message, /ph-overlay hidden/);
  assert.match(issue.message, /inner wrapper/);
});

test("lint: Liquid in an attribute list quotes the spot and gives the rewrite", () => {
  const opt = lint(`<select><option value="a" {% if sort == "a" %}selected{% endif %}>A</option></select>`).find((i) => i.rule === "no-liquid-in-attr-list");
  assert.ok(opt);
  assert.match(opt.message, /`\{% if sort == "a" %\}selected\{% endif %\}`/);
  assert.match(opt.message, /\{% if sort == "a" %\}<option selected>…<\/option>\{% else %\}<option>…<\/option>\{% endif %\}/);
  const out = lint(`<input {{ attrs }} name="q">`).find((i) => i.rule === "no-liquid-in-attr-list");
  assert.ok(out);
  assert.match(out.message, /`\{\{ attrs \}\}`.*inside an attribute's value/);
});
