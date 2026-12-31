import { it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dirname, "../src");

it("every scrolling area of the editor uses the shared slim scrollbar", () => {
  const missing: string[] = [];
  for (const file of readdirSync(SRC, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".tsx")) continue;
    readFileSync(join(SRC, file), "utf8").split("\n").forEach((line, i) => {
      if (/(?<![\w:"-])overflow-(?:y-)?auto|"overflow-(?:y-)?auto /.test(line) && !/(?<![\w-])scrollbar(?![\w-])/.test(line)) missing.push(`${file}:${i + 1}`);
    });
  }
  assert.deepEqual(missing, [], 'add the "scrollbar" class');
});
