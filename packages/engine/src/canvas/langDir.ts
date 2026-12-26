/** Languages written right to left (Arabic, Hebrew, Persian, Urdu and others), by their primary subtag. */
const RTL_LANGS = new Set(["ar", "arc", "ckb", "dv", "fa", "he", "iw", "ks", "nqo", "ps", "sd", "syr", "ug", "ur", "yi"]);
/** Scripts that decide it whatever the language: `az-Arab` reads right to left, `ks-Deva` doesn't. */
const RTL_SCRIPTS = new Set(["adlm", "arab", "hebr", "mand", "mend", "nkoo", "rohg", "samr", "syrc", "thaa"]);

/** The reading direction of a page in `lang` (a `site.json` `lang`: `he`, `ar-EG`). */
export function langDir(lang?: string | null): "ltr" | "rtl" {
  const [primary = "", ...rest] = String(lang ?? "").trim().toLowerCase().split(/[-_]/);
  const script = rest.find((s) => /^[a-z]{4}$/.test(s));
  return (script ? RTL_SCRIPTS.has(script) : RTL_LANGS.has(primary)) ? "rtl" : "ltr";
}
