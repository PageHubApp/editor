import { resetDom, tick } from "./setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { start } from "../src/core.ts";
import type { CallsConfig } from "../src/core/callNumber.ts";

const calls: CallsConfig = {
  main: ["5551234567"],
  numbers: [
    { tel: "+15550000001", text: "(555) 000-0001", when: [{ gclid: "*" }, { utm_source: ["google"], utm_medium: ["cpc"] }] },
    { tel: "+15550000002", text: "(555) 000-0002", when: [{ referrer: ["google"] }] },
    { tel: "+15550000003", text: "(555) 000-0003", when: [{ referrer: ["facebook.com"] }] },
  ],
};
const EVERYONE = { tel: "+15550000009", text: "(555) 000-0009", when: [{}] };
const PAGE = '<a id="a" href="tel:+1 (555) 123-4567" aria-label="Call 555.123.4567"><svg></svg> Call us <b>+1 555 123 4567</b></a>';

let stop = () => {};
const referrer = (value: string) => Object.defineProperty(document, "referrer", { value, configurable: true });
function land(html: string, { url = "https://example.test/", from = "", config = calls as CallsConfig | undefined } = {}) {
  stop();
  (window as any).happyDOM.setURL(url);
  referrer(from);
  resetDom(html);
  stop = start(document, { chunkBase: "https://cdn.test/c/", calls: config });
}
const link = () => document.getElementById("a")!;
const href = () => link().getAttribute("href");

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  stop();
  referrer("");
  document.documentElement.removeAttribute("data-ph-edit");
});

describe("tracking numbers", () => {
  it("swaps the link, its text and its label, and keeps the words and icon", () => {
    land(PAGE, { url: "https://example.test/?gclid=abc" });
    assert.equal(href(), "tel:+15550000001");
    assert.equal(link().textContent, " Call us (555) 000-0001");
    assert.equal(link().getAttribute("aria-label"), "Call (555) 000-0001");
    assert.ok(link().querySelector("svg"));
  });

  it("leaves the page alone when nothing matches, and without a config", () => {
    for (const config of [calls, undefined]) {
      land(PAGE, { config });
      assert.equal(href(), "tel:+1 (555) 123-4567");
    }
  });

  it("gives everyone else the number with an empty rule", () => {
    land(PAGE, { config: { ...calls, numbers: [...calls.numbers, EVERYONE] } });
    assert.equal(href(), "tel:+15550000009");
  });

  it("needs every key of a rule, ignoring case", () => {
    land(PAGE, { url: "https://example.test/?utm_source=Google" });
    assert.equal(href(), "tel:+1 (555) 123-4567");
    sessionStorage.clear();
    land(PAGE, { url: "https://example.test/?utm_source=Google&utm_medium=CPC" });
    assert.equal(href(), "tel:+15550000001");
  });

  it("matches a referrer by domain, and a bare name in any country but no other subdomain", () => {
    for (const [from, to] of [
      ["https://www.google.com/", "+15550000002"],
      ["https://google.co.uk/search", "+15550000002"],
      ["https://google.de/", "+15550000002"],
      ["https://mail.google.com/", "+1 (555) 123-4567"],
      ["https://google.example.com/", "+1 (555) 123-4567"],
      ["https://m.facebook.com/x", "+15550000003"],
      ["https://notfacebook.com/", "+1 (555) 123-4567"],
    ]) {
      sessionStorage.clear();
      land(PAGE, { from });
      assert.equal(href(), "tel:" + to, from);
    }
  });

  it("changes marked text, and no other number, sms link, script or input", () => {
    land(
      '<p data-call-number>Ring (555) 123-4567, suite 100</p><p id="plain">555-123-4567</p><a id="a" href="tel:5559999999">555-999-9999</a>' +
        '<div data-call-number><a href="sms:5551234567">555-123-4567</a><script type="application/ld+json">{"telephone":"555-123-4567"}</script><input value="555-123-4567"><span>Unit 4 555 123 4567</span></div>',
      { url: "https://example.test/?gclid=abc" },
    );
    assert.equal(document.querySelector("p")!.textContent, "Ring (555) 000-0001, suite 100");
    assert.equal(document.getElementById("plain")!.textContent, "555-123-4567");
    assert.equal(href(), "tel:5559999999");
    assert.equal(link().textContent, "555-999-9999");
    assert.equal(document.querySelector('a[href^="sms:"]')!.outerHTML, '<a href="sms:5551234567">555-123-4567</a>');
    assert.ok(document.querySelector("script")!.textContent!.includes("555-123-4567"));
    assert.equal(document.querySelector("input")!.value, "555-123-4567");
    assert.equal(document.querySelector("span")!.textContent, "Unit 4 (555) 000-0001");
  });

  it("swaps what is added later", async () => {
    land("<div></div>", { url: "https://example.test/?gclid=abc" });
    document.querySelector("div")!.innerHTML = PAGE;
    await tick(10);
    assert.equal(href(), "tel:+15550000001");
    assert.equal(link().textContent, " Call us (555) 000-0001");
  });

  it("stays off in the editing canvas", () => {
    stop();
    resetDom(PAGE);
    document.documentElement.setAttribute("data-ph-edit", "");
    stop = start(document, { chunkBase: "https://cdn.test/c/", calls: { ...calls, numbers: [EVERYONE] } });
    assert.equal(href(), "tel:+1 (555) 123-4567");
  });
});
