import { test } from "node:test";
import assert from "node:assert/strict";
import { evalExpression, evalFormula, formulaNames } from "../src/formula.ts";

const row = { first: "Ada", last: "Lovelace", price: 12.5, qty: 3, tags: ["a", "b"], author: { name: "Bo" } };

test("evaluates ordinary formulas", () => {
  assert.equal(evalExpression("row.first + ' ' + row.last", row), "Ada Lovelace");
  assert.equal(evalExpression("row.price * row.qty", row), 37.5);
  assert.equal(evalExpression("Math.round(row.price * row.qty)", row), 38);
  assert.equal(evalExpression("(row.price * row.qty).toFixed(2)", row), "37.50");
  assert.equal(evalExpression("row.qty > 2 ? 'bulk' : 'single'", row), "bulk");
  assert.equal(evalExpression("row.author.name.toUpperCase()", row), "BO");
  assert.equal(evalExpression("row.missing ?? 'n/a'", row), "n/a");
  assert.equal(evalExpression("row.tags.join(', ')", row), "a, b");
  assert.equal(evalExpression("row.first.length", row), 3);
  assert.equal(evalExpression("-row.qty + Math.PI * 0", row), -3);
});

test("has no path to Node or the global scope", () => {
  for (const expr of [
    "process.env",
    "process.getBuiltinModule('child_process')",
    "globalThis",
    "require('fs')",
    "row.constructor",
    "row.constructor.constructor('return process')()",
    "row.first.constructor",
    "row.__proto__",
    "row.toString()",
    "Math.constructor",
    "Math.random()",
    "''.constructor.constructor('return process')()",
    "row['constructor']",
    "(() => process)()",
    "this",
    "`${process}`",
  ]) {
    assert.equal(evalExpression(expr, row), null, expr);
  }
});

test("literal indexing and number formatting", () => {
  assert.equal(evalExpression("row.tags[0]", row), "a");
  assert.equal(evalExpression("row.author['name']", row), "Bo");
  assert.equal(evalExpression("row.tags[5] ?? 'none'", row), "none");
  assert.equal(evalExpression("row.author['constructor']", row), null);
  assert.equal(evalExpression("row.tags[row.qty]", row), null);
  assert.equal(typeof evalExpression("(1234.5).toLocaleString()", row), "string");
});

test("string size is capped", () => {
  for (const expr of [
    "''.padStart(500000000)",
    "'x'.padEnd(20000)",
    "'x'.repeat(1000).repeat(1000).repeat(500)",
    "'abcdefghij'.repeat(1001)",
  ]) {
    assert.equal(evalExpression(expr, row), null, expr);
  }
  assert.equal(evalExpression("'ab'.repeat(3)", row), "ababab");
  assert.equal(evalExpression("'7'.padStart(3, '0')", row), "007");
});

test("bad input returns null", () => {
  assert.equal(evalExpression("row.first +", row), null);
  assert.equal(evalExpression("'unterminated", row), null);
  assert.equal(evalExpression("x".repeat(2000), row), null);
  assert.equal(evalExpression("'a'.repeat(100000)", row), null);
});

test("a tool's formula writes names bare, and rounds to a number of decimals", () => {
  const values = { sqft: 100, rate: 1.255, rush: true, service: { price: 40 }, extras: ["gutters"], row: 7 };
  assert.equal(evalFormula("sqft * rate + (rush ? 50 : 0)", values), 175.5);
  assert.equal(evalFormula("round(rate * 3, 1) + max(1, service.price)", values), 43.8);
  assert.equal(evalFormula("extras.includes('gutters') ? 'yes' : 'no'", values), "yes");
  assert.equal(evalFormula("row + 1", values), 8, "a field can be called row");
  assert.equal(evalExpression("sqft * 2", values), null, "a collection's formula still needs row.");
  for (const bad of ["process.env", "constructor", "random()", "eval('1')", "sqft *"]) assert.equal(evalFormula(bad, values), null, bad);
  assert.deepEqual(formulaNames("round(sqft * service.price, 2) + (rush ? extras.length : -sqft)"), ["sqft", "service.price", "rush", "extras.length"]);
  assert.equal(formulaNames("sqft *"), null);
});

test("rounding inside rounding is read once a level, so a long formula can't hold up a page", () => {
  const nested = `${"round(1.26,".repeat(40)}1${")".repeat(40)}`;
  const start = performance.now();
  assert.deepEqual(formulaNames(nested), []);
  assert.equal(typeof evalFormula(nested, {}), "number");
  assert.ok(performance.now() - start < 200);
  assert.equal(evalFormula("round(2.345, 2)", {}), Math.round(2.345 * 100) / 100);
});
