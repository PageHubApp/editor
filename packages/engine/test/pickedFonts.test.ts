import assert from "node:assert/strict";
import { test } from "node:test";
import { pickedFontUrl } from "../src/canvas/fontLinks.ts";

test("a font picked for some text is loaded; one the theme already loads, or declares itself, is not asked for twice", () => {
  const page = `<p><span class="text-xl font-['Great_Vibes']">Hi</span></p><b class="font-['Lora']">x</b>`;
  const url = pickedFontUrl([page], "", [])!;
  assert.ok(url.includes("Great+Vibes:400,600,700") && url.includes("Lora:400,600,700"), url);
  assert.ok(url.startsWith("https://fonts.googleapis.com/css?"), "the endpoint that skips a weight the family lacks");
  const css2 = "https://fonts.googleapis.com/css2?family=Great%20Vibes:wght@400&family=Lora:wght@400;700&display=swap";
  assert.equal(pickedFontUrl([page], "", [css2]), null);
  assert.equal(pickedFontUrl([`<b class="font-['Lora']">`], `@font-face{font-family:"Lora";src:url(/a.woff2)}`, []), null);
  assert.equal(pickedFontUrl([page], "", [url]), null, "its own stylesheet counts");
});

test("a theme font with no import is loaded; a system or unknown font never is", () => {
  const url = pickedFontUrl([], `:root{--heading-font-family: "Montserrat", system-ui, sans-serif; --body-font-family: Inter;}`, []);
  assert.ok(url?.includes("Montserrat") && url.includes("Inter"), String(url));
  assert.equal(pickedFontUrl([`<p class="font-['Arial'] font-['My_Own_Font'] font-bold">`], `:root{--body-font-family: system-ui}`, []), null);
});

test("Sarina, a font a site was given before the picker listed it, loads", () => {
  assert.ok(pickedFontUrl([`<p class="font-['Sarina']">`], "", [])?.includes("family=Sarina:"));
});
