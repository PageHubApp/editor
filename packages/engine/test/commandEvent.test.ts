import { test } from "node:test";
import assert from "node:assert/strict";
import { defineCommand } from "../src/commands/defineCommand.ts";
import { htmlKit } from "../src/kits.ts";
import { createTestEditor } from "../src/testing/index.ts";

test("command event: every applied command, with its args; nothing for a dry run or a command that didn't apply", () => {
  const ok = defineCommand({ id: "test.ok", title: "OK", run: () => true });
  const no = defineCommand({ id: "test.no", title: "No", run: () => false });
  const e = createTestEditor({ files: { "index.liquid": "<p>hi</p>" }, extensions: [htmlKit(), ok, no] });
  const seen: Array<{ id: string; args: unknown }> = [];
  const off = e.on("command", (c) => void seen.push(c));
  assert.equal(e.can("test.ok"), true);
  assert.deepEqual(seen, [], "can() is a dry run");
  e.run("test.ok", { auto: true });
  e.run("test.no");
  assert.deepEqual(seen, [{ id: "test.ok", args: { auto: true } }]);
  off();
  e.run("test.ok");
  assert.equal(seen.length, 1, "unsubscribed");
});
