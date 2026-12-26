import assert from "node:assert/strict";
import { test } from "node:test";
import { langDir } from "../src/canvas.ts";

test("langDir: right-to-left languages and scripts, everything else left to right", () => {
  for (const l of ["he", "iw", "ar", "ar-EG", "AR_sa", "fa", "ur-PK", "az-Arab", "ckb"]) assert.equal(langDir(l), "rtl", l);
  for (const l of ["en", "pt-BR", "arn", "ks-Deva", "ur-Latn", "", null, undefined]) assert.equal(langDir(l), "ltr", String(l));
});
