import "./setup.ts";
import { it } from "node:test";
import assert from "node:assert/strict";
import type { NodeHandle } from "@pagehub/engine";
import { nodeName } from "../src/state/nodeName.ts";
import { toolboxTiles } from "../src/features/add/toolboxCatalog.ts";
import { pageEditor } from "./inspectorFixture.tsx";

const tree = (html: string): string[] => {
  const e = pageEditor({ "index.liquid": html });
  const out: string[] = [];
  const go = (h: NodeHandle, d: number) => {
    if (h.kind !== "element") return;
    out.push("  ".repeat(d) + nodeName(h));
    h.children().forEach((c) => go(c, d + 1));
  };
  for (const n of e.state.tree("index.liquid").nodes) go(e.registry.of("index.liquid", n), 0);
  return out;
};

it("nothing the Add panel inserts reads as a Container at its top", () => {
  const top = toolboxTiles().map((t) => [t.label, tree((t.insert as { snippet: string }).snippet)] as const);
  if (process.env.SHOW) for (const [l, t] of top) console.log(`## ${l}\n${t.slice(0, 12).join("\n")}`);
  assert.deepEqual(top.filter(([label, t]) => label !== "Data" && t[0] === "Container").map(([l]) => l), []);
});

it("tabs name their buttons and their content", () => {
  const t = tree((toolboxTiles().find((x) => x.label === "Tabs")!.insert as { snippet: string }).snippet).filter((l) => !/^ {4,}Text$/.test(l));
  assert.deepEqual(t, ["Tabs", "  Tab buttons", "    Overview", "    Features", "    Pricing", "  Overview content", "  Features content", "  Pricing content"]);
});

it("a name the person typed wins", () => {
  assert.equal(tree(`<div class="flex" data-edit-name="Team"></div>`)[0], "Team");
});
