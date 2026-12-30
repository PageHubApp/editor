import { test } from "node:test";
import assert from "node:assert/strict";
import { createEditor, liftImageTags, checkContentChanges } from "../src/index.ts";
import { memoryStorage } from "../src/storage/memory.ts";

test("image_tag on a library file becomes an <img> with the same attributes", () => {
  assert.equal(
    liftImageTags(`<div>{{ 'a1' | image_url: width: 845 | image_tag: alt: "Bob's shop", class: 'w-full', loading: 'eager', width: 845 }}</div>`),
    `<div><img src="{{ 'a1' | image_url: width: 845 }}" alt="Bob's shop" loading="eager" class="w-full" width="845"></div>`,
  );
  assert.equal(liftImageTags(`<p>{{ 'https://x.com/a.png' | image_tag }}</p>`), `<p><img src="https://x.com/a.png" alt="" loading="lazy"></p>`);
});

test("a picture read from a variable shows nothing when it is blank, as before", () => {
  assert.equal(
    liftImageTags(`<a>{{ company.logo | image_url: width: 160 | image_tag: alt: company.name, class: 'h-9' }}</a>`),
    `<a>{% if company.logo != blank %}<img src="{{ company.logo | image_url: width: 160 }}" alt="{{ company.name }}" loading="lazy" class="h-9">{% endif %}</a>`,
  );
  assert.match(liftImageTags(`<a>{{ company.logoDark | default: company.logo | image_url | image_tag }}</a>`), /\{% if company\.logoDark != blank or company\.logo != blank %\}<img src="\{\{ company\.logoDark \| default: company\.logo \| image_url \}\}"/);
});

test("outputs that aren't a plain picture in markup stay as written", () => {
  for (const s of [
    `<div data-x="{{ 'a' | image_tag }}"></div>`,
    `<div>{{ 'a' | image_url | image_tag | upcase }}</div>`,
    `<div>{{ 'a' | image_url | image_tag: width: w }}</div>`,
    `<div>{{ 'javascript:alert(1)' | image_tag }}</div>`,
    `<script>var a = "{{ 'a' | image_url | image_tag }}";</script>`,
    `<div>{% raw %}{{ 'a' | image_url | image_tag }}{% endraw %}</div>`,
    `<div>{{ 'a' | image_url | image_tag }}`,
  ]) assert.equal(liftImageTags(s), s);
});

const P = "pages/index.liquid";
const PAGE = `<div>{{ 'a1' | image_url: width: 800 | image_tag: alt: 'Old', class: 'w-full' }}</div>\n`;

test("an opened file has the picture as an element, isn't dirty, and saves the swap", async () => {
  const storage = memoryStorage({ [P]: PAGE });
  const e = await createEditor({ storage });
  assert.deepEqual(e.dirty(), []);
  const img = e.find(P, "img")[0]!;
  assert.ok(img);
  e.dispatch((tr) => tr.setAttr(img, "src", "{{ 'b2' | image_url: width: 800 }}"));
  assert.deepEqual((await e.save()).written, [P]);
  assert.match((await storage.read(P))!.text, /<div><img src="\{\{ 'b2' \| image_url: width: 800 \}\}" alt="Old"[^>]*class="w-full"><\/div>/);
  e.destroy();
});

test("a client's save of a lifted file passes the content check", () => {
  assert.deepEqual(checkContentChanges({ [P]: PAGE + `<p data-editable="text">a</p>` }, { [P]: liftImageTags(PAGE) + `<p data-editable="text">b</p>` }), { ok: true });
});
