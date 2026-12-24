import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { createEngine } from "../src/liquid/engine.ts";
import { SAMPLE } from "./helpers.ts";
import { TestFormTag } from "./formTag.ts";

// Test-only fills for the host plug-in filters the sample uses.
const filters = {
  image_url: (src: unknown, ...args: unknown[]) => {
    const opts = Object.fromEntries(args.filter(Array.isArray) as Array<[string, unknown]>);
    return src ? `https://cdn.example/${String(src)}/w=${String(opts.width ?? "public")}` : "";
  },
  money: (cents: unknown) => (cents == null ? "" : `$${(Number(cents) / 100).toFixed(2)}`),
  icon: (ref: unknown) => `<svg data-icon="${String(ref)}" aria-hidden="true"></svg>`,
};
const partials = { header: `<header class="site-header"><a href="/">{{ site.name }}</a></header>` };
const DATA = {
  site: { name: "Moss & Fern Painting", city: "Torrance", founded: 2009 },
  customer: null,
  collections: {
    services: [
      { title: "Interior painting", summary: "Walls, trim, ceilings.", image: "img-int", price: 45000 },
      { title: "Exterior painting", summary: "Siding & stucco.", image: "img-ext", price: 120000 },
      { title: "Cabinet refinishing", summary: "Kitchens & baths.", image: "img-cab", price: 80000 },
    ],
  },
  product: { title: "Deck stain kit", price: 4999 },
  blog: { articles: Array.from({ length: 12 }, (_, i) => ({ title: `Post ${i + 1}`, url: `/blog/p${i + 1}`, published_at: `2026-0${(i % 9) + 1}-15` })) },
  request: { path: "/", query: { page: "2", sort: "new" } },
};

const engine = createEngine({ partials, filters, tags: { form: TestFormTag } });

test("a price object printed whole is its stored amount; its fields and other objects are unchanged", async () => {
  const car = { price: { amount: 450000, currency: "usd", formatted: "$4,500.00" }, free: { amount: 0, formatted: "$0.00" } };
  const render = (src: string) => engine.parseAndRender(src, { car, name: "A & B", tags: ["x", "y"] });
  assert.equal(await render("${{ car.price }}"), "$450000");
  assert.equal(await render("{{ car.price | default: 0 }}"), "450000");
  assert.equal(await render("{{ car.price | escape }}"), "450000");
  assert.equal(await render("{{ car.free }}"), "0");
  assert.equal(await render("{{ car.price.formatted }}"), "$4,500.00");
  assert.equal(await render("{{ car.price.amount }}"), "450000");
  assert.equal(await render("{{ name }}|{{ tags }}"), "A &amp; B|xy");
});

test("a price object compares and does math as its stored amount", async () => {
  const car = { price: { amount: 450000, currency: "usd", formatted: "$4,500.00" }, tag: { amount: "n/a" } };
  const render = (src: string) => engine.parseAndRender(src, { car });
  assert.equal(await render("{{ car.price | plus: 1 }}"), "450001");
  assert.equal(await render("{{ 1 | plus: car.price }}"), "450001");
  assert.equal(await render("{{ car.price | divided_by: 1000 }}"), "450");
  assert.equal(await render("{{ car.price | money }}"), "$4500.00");
  for (const [cond, want] of [["> 1000", "y"], ["< 1000", "n"], [">= 450000", "y"], ["<= 449999", "n"], ["== 450000", "y"], ["!= 450000", "n"]]) {
    assert.equal(await render(`{% if car.price ${cond} %}y{% else %}n{% endif %}`), want, cond);
  }
  assert.equal(await render(`{% if 1000 < car.price %}y{% else %}n{% endif %}`), "y");
  assert.equal(await render(`{% if car.tag == car.tag %}y{% else %}n{% endif %}`), "y");
  assert.equal(await render(`{% if car.price.currency == "usd" and car.price %}y{% else %}n{% endif %}`), "y");
  assert.equal(await render("{{ 7 | plus: 1 }}|{{ 7.5 | round }}|{{ 'a' | size }}"), "8|8|1");
});

test("render: the sample page with partials, loops, branches, filters and paginate", async () => {
  const html = await engine.parseAndRender(SAMPLE, DATA);
  assert.ok(html.includes(`<header class="site-header"><a href="/">Moss &amp; Fern Painting</a></header>`));
  assert.equal(html.match(/<article class="card bg-base-200/g)?.length, 3);
  assert.ok(html.includes("https://cdn.example/img-int/w=800"));
  assert.ok(html.includes("From $450.00") && html.includes("$49.99"));
  assert.ok(html.includes(`href="/login"`) && !html.includes(`href="/account"`));
  assert.ok(html.includes("Page 2 of 3") && html.includes(">Post 6<") && !html.includes(">Post 5<"));
  assert.ok(html.includes(`href="/?sort=new&amp;page=1"`) && html.includes(`href="/?sort=new&amp;page=3"`));
  assert.ok(html.includes(`commandfor="quote-modal" command="show-modal"`));
  assert.ok(html.includes(`<form method="post" action="/forms/leads" class="grid gap-space-sm">`));
});

test("render: for…else empty state and the logged-in branch", async () => {
  assert.ok((await engine.parseAndRender(SAMPLE, { ...DATA, collections: { services: [] } })).includes("No services yet"));
  assert.ok((await engine.parseAndRender(SAMPLE, { ...DATA, customer: { first_name: "Ana" } })).includes("Hi, Ana"));
});

test("render: output is escaped by default; HTML filters need | raw", async () => {
  const evil = { t: "<img src=x onerror=alert(1)>" };
  const out = await engine.parseAndRender(`<h3>{{ t }}</h3><a title="{{ t }}">`, evil);
  assert.ok(!out.includes("<img"));
  assert.ok(out.includes("&lt;img src=x onerror=alert(1)&gt;"));
  const icon = await engine.parseAndRender(`{{ 'tb/TbSend' | icon }}|{{ 'tb/TbSend' | icon | raw }}`, {});
  assert.ok(icon.startsWith("&lt;svg") && icon.includes("|<svg data-icon"));
});

test("render: | escape is applied once, not escaped again by the output escaping", async () => {
  assert.equal(await engine.parseAndRender(`{{ t | escape }}`, { t: "a & <b>" }), "a &amp; &lt;b&gt;");
  assert.equal(await engine.parseAndRender(`{{ t }}`, { t: "a & <b>" }), "a &amp; &lt;b&gt;");
});

test("sandbox: prototype tricks render empty; size and first still work", async () => {
  const probes = [
    "{{ x.constructor }}",
    "{{ x.__proto__ }}",
    "{{ s.constructor }}",
    "{{ x.constructor.constructor }}",
    "{{ x.hasOwnProperty }}",
    `{{ arr | map: "constructor" | join: "," }}`,
    "{{ x['constructor'] }}",
    "{% assign c = x.constructor %}{{ c.name }}{{ c.prototype }}",
    "{{ x.toString }}",
  ];
  for (const t of probes) assert.equal((await engine.parseAndRender(t, { x: { a: 1 }, s: "abc", arr: [{ a: 1 }] })).trim(), "", t);
  assert.equal(await engine.parseAndRender("{{ arr.size }} {{ s.size }} {{ arr.first.a }}", { s: "abc", arr: [{ a: 1 }] }), "1 3 1");
});

test("strictFilters: an unknown filter is a parse error", async () => {
  await assert.rejects(engine.parseAndRender("{{ x | nope }}", {}), /undefined filter: nope/);
});

test("removed tags: include, layout and block are parse errors", async () => {
  for (const t of [`{% include 'header' %}`, `{% layout 'x' %}`, `{% block a %}x{% endblock %}`]) {
    await assert.rejects(engine.parseAndRender(t, {}), /tag .* not found/, t);
  }
});

test("limits: runaway templates stop with an error", async () => {
  const cases: Array<[string, string]> = [
    ["huge range", "{% for i in (1..1000000000) %}{{ i }}{% endfor %}"],
    ["nested loops", "{% for i in (1..10000) %}{% for j in (1..10000) %}.{% endfor %}{% endfor %}"],
    ["string doubling", `{% assign s = "xxxxxxxxxx" %}{% for i in (1..40) %}{% assign s = s | append: s %}{% endfor %}{{ s.size }}`],
    ["template over parseLimit", "x".repeat(1_000_001)],
  ];
  for (const [label, tpl] of cases) await assert.rejects(engine.parseAndRender(tpl, {}), /limit/i, label);
});

test("date: date-only strings do not shift by the server timezone", async () => {
  assert.equal(await engine.parseAndRender(`{{ d | date: "%b %d, %Y" }}`, { d: "2026-06-15" }), "Jun 15, 2026");
});

test("edge-safety: the liquidjs build has no eval or new Function", () => {
  const require = createRequire(import.meta.url);
  const dist = path.dirname(require.resolve("liquidjs"));
  for (const f of ["liquid.node.mjs", "liquid.browser.mjs", "liquid.browser.min.js"]) {
    const src = fs.readFileSync(path.join(dist, f), "utf8");
    assert.ok(!/new Function|\beval\(/.test(src), f);
  }
});

test("capture: rendered markup prints as markup (also through a render partial); untrusted strings stay escaped", async () => {
  const eng = createEngine({ partials: { rules: `<ul>{% for r in rows %}<li>{{ r }}</li>{% endfor %}</ul>`, show: `<div>{{ html }}</div>` }, filters });
  const data = { rows: ["a & b", "<script>x</script>"], item: { note: "<script>alert(1)</script>" } };
  const out = await eng.parseAndRender(`{% capture c %}{% render 'rules', rows: rows %}{% endcapture %}{{ c }}|{% render 'show', html: c %}|{{ item.note }}`, data);
  assert.equal(out, `<ul><li>a &amp; b</li><li>&lt;script&gt;x&lt;/script&gt;</li></ul>|<div><ul><li>a &amp; b</li><li>&lt;script&gt;x&lt;/script&gt;</li></ul></div>|&lt;script&gt;alert(1)&lt;/script&gt;`);
  // A value captured on one render is not trusted on the next, and a field with the same text is escaped.
  assert.equal(await eng.parseAndRender(`{{ item.note }}`, { item: { note: "<ul><li>a &amp; b</li></ul>" } }), "&lt;ul&gt;&lt;li&gt;a &amp;amp; b&lt;/li&gt;&lt;/ul&gt;");
  // A capture holding an escaped untrusted value stays escaped.
  assert.equal(await eng.parseAndRender(`{% capture c %}{{ item.note }}{% endcapture %}{{ c }}`, data), "&lt;script&gt;alert(1)&lt;/script&gt;");
});

test("echo and cycle print as {{ }} does: escaped, unless the last filter returns markup", async () => {
  const eng = createEngine({ filters: { icon: { handler: () => "<svg></svg>", raw: true } as never } });
  const data = { v: `<img src=x onerror="a()">`, price: { amount: 5, currency: "usd", formatted: "$5" } };
  const safe = await eng.parseAndRender("{{ v }}", data);
  assert.ok(!safe.includes("<"));
  const same: [string, string][] = [
    ["{% echo v %}", safe],
    ["{% liquid\n echo v %}", safe],
    ["{% cycle v, 'b' %}", safe],
    ["{% cycle 'g': v, 'b' %}", safe],
    ["{% cycle '<i class=\"a\">', v %}{% cycle '<i class=\"a\">', v %}", `<i class="a">${safe}`],
    ["{% capture c %}{% echo v %}{% endcapture %}{{ c }}", safe],
    ["{% capture c %}<b>{{ v }}</b>{% endcapture %}{% echo c %}", `<b>${safe}</b>`],
    ["{% echo v | upcase %}", await eng.parseAndRender("{{ v | upcase }}", data)],
    ["{% echo v | escape %}", await eng.parseAndRender("{{ v | escape }}", data)],
    ["{% echo 'x' | icon %}", "<svg></svg>"],
    ["{% echo price %}", "5"],
    ["[{% echo nope %}{% echo %}]", "[]"],
    ["{% for i in (1..3) %}{% cycle 'odd', 'even' %} {% endfor %}", "odd even odd "],
  ];
  for (const [source, out] of same) assert.equal(await eng.parseAndRender(source, data), out, source);
  assert.equal(eng.parseAndRenderSync("{% echo v %}{% cycle v %}", data), safe + safe);
});
