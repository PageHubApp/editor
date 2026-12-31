import { it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dirname, "../src");
/** The CSS values the overflow control offers for the person's own elements. */
const VALUES = "features/inspector/controlSpecs.tsx";

it("everything that scrolls in the editor uses AutoHideScrollbar, never a native scrollbar", () => {
  const native: string[] = [];
  for (const file of readdirSync(SRC, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".tsx") || file === VALUES || file === "primitives/AutoHideScrollbar.tsx") continue;
    readFileSync(join(SRC, file), "utf8").split("\n").forEach((line, i) => {
      if (/(?<![\w-])(?:overflow-(?:y-)?(?:auto|scroll)|scrollbar)(?=[\s"'`])/.test(line)) native.push(`${file}:${i + 1}`);
    });
  }
  assert.deepEqual(native, [], "use primitives/AutoHideScrollbar: same className, minus the overflow class");
});
