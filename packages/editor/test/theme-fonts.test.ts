import assert from "node:assert/strict";
import { test } from "node:test";
import { FONT_VARS, readTheme, setThemeVar, themeVarsCss } from "../src/features/theme/themeModel.ts";

const SITE = `:root {\n  --heading-font-family: "Playfair Display";\n  --body-font-family: Inter;\n  --heading-font-family: "Playfair Display";\n}\nh1 { font-family: var(--heading-font-family, Inter); }\n`;

test("the Heading font row reads and writes the variable the page uses, in every copy of it", () => {
  assert.deepEqual(readTheme(SITE).fonts, { heading: "Playfair Display", body: "Inter" });
  const next = setThemeVar(SITE, FONT_VARS.heading, `"Montserrat", system-ui, sans-serif`);
  assert.equal(next.match(/--heading-font-family: "Montserrat", system-ui, sans-serif;/g)?.length, 2);
  assert.ok(!next.includes("Playfair") && !next.includes("--font-heading"), next);
  assert.ok(next.includes("var(--heading-font-family, Inter)"), "a use of it is left alone");
  assert.equal(readTheme(next).fonts.heading, "Montserrat");
});

test("a leftover --font-heading beside the real variable is not what the row shows; alone (@theme), it is", () => {
  assert.equal(readTheme(`:root{--font-heading: "Montserrat";}\n${SITE}`).fonts.heading, "Playfair Display");
  const utility = `@theme {\n  --font-heading: "Lora", serif;\n}\n`;
  assert.equal(readTheme(utility).fonts.heading, "Lora");
  assert.ok(setThemeVar(utility, FONT_VARS.heading, `"Inter"`).includes(`--font-heading: "Inter";`));
});

test("the live canvas sets both names, so font-heading text and plain headings change", () => {
  const css = themeVarsCss(readTheme(SITE));
  assert.ok(css.includes(`--heading-font-family: "Playfair Display"`) && css.includes(`--font-heading: "Playfair Display"`), css);
});
