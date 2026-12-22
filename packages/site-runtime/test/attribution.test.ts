import { fire, resetDom } from "./setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { start } from "../src/core.ts";

const cfg = { chunkBase: "https://cdn.test/c/" };
let stops: (() => void)[] = [];
const go = () => void stops.push(start(document, cfg));
const visit = (url: string) => (window as any).happyDOM.setURL(url);
const FORM = '<form method="post" data-form-id="f0123456789ab"><input name="email"></form>';

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  document.documentElement.removeAttribute("data-ph-ads");
  visit("https://example.test/");
});
afterEach(() => stops.splice(0).forEach((f) => f()));

describe("attribution", () => {
  it("remembers the first page of the session and posts it with a form on a later page", () => {
    visit("https://example.test/?utm_source=google&utm_campaign=test&gclid=abc");
    resetDom("<p>landing</p>");
    go();
    stops.splice(0).forEach((f) => f());

    visit("https://example.test/contact?utm_source=other");
    resetDom(FORM);
    go();
    const form = document.querySelector("form")!;
    fire(form, "submit");
    const posted = JSON.parse((form.querySelector('input[name="_ph_attribution"]') as HTMLInputElement).value);
    assert.equal(posted.utm_source, "google");
    assert.equal(posted.utm_campaign, "test");
    assert.equal(posted.gclid, "abc");
    assert.equal(posted.landingPath, "/?utm_source=google&utm_campaign=test&gclid=abc");
  });

  it("does not touch a form that is not a PageHub form, and adds one field only", () => {
    visit("https://example.test/?utm_source=google");
    resetDom('<form id="plain"><input name="q"></form>' + FORM);
    go();
    fire(document.getElementById("plain")!, "submit");
    assert.equal(document.querySelectorAll('input[name="_ph_attribution"]').length, 0);
    const form = document.querySelector("form[data-form-id]")!;
    fire(form, "submit");
    fire(form, "submit");
    assert.equal(form.querySelectorAll('input[name="_ph_attribution"]').length, 1);
  });

  it("caps long values at 200 characters", () => {
    visit("https://example.test/?utm_source=" + "x".repeat(500));
    resetDom(FORM);
    go();
    const form = document.querySelector("form")!;
    fire(form, "submit");
    const posted = JSON.parse((form.querySelector('input[name="_ph_attribution"]') as HTMLInputElement).value);
    assert.equal(posted.utm_source.length, 200);
  });

  it("stays off in the editing canvas", () => {
    visit("https://example.test/?utm_source=google");
    resetDom(FORM);
    document.documentElement.setAttribute("data-ph-edit", "");
    go();
    assert.equal(sessionStorage.getItem("ph_attribution"), null);
    document.documentElement.removeAttribute("data-ph-edit");
  });

  const land = (url: string, html = FORM) => {
    sessionStorage.clear();
    visit(url);
    document.body.innerHTML = html;
    go();
  };
  const send = () => {
    const form = document.querySelector("form")!;
    fire(form, "submit");
    const read = (name: string) => {
      const input = form.querySelector(`input[name="${name}"]`) as HTMLInputElement | null;
      return input ? JSON.parse(input.value) : null;
    };
    const out = { last: read("_ph_attribution"), first: read("_ph_attribution_first") };
    stops.splice(0).forEach((f) => f());
    return out;
  };
  const ads = (value: string) => document.documentElement.setAttribute("data-ph-ads", value);

  it("keeps nothing past the session, and says so, until the visitor allows it", () => {
    land("https://example.test/?gclid=abc");
    const { last, first } = send();
    assert.equal(last.consent, "denied");
    assert.equal(last.gclid, "abc");
    assert.equal(first, null);
    assert.equal(localStorage.length, 0);
  });

  it("remembers the first visit and the newest ad click across sessions", () => {
    ads("open");
    land("https://example.test/hello");
    send();
    land("https://example.test/?gclid=monday");
    send();
    land("https://example.test/");
    const { last, first } = send();
    assert.equal(last.gclid, "monday");
    assert.equal(last.consent, undefined);
    assert.equal(first.landingPath, "/hello");
  });

  it("counts a yes given after the page loaded, and forgets on a no", () => {
    land("https://example.test/?fbclid=f1");
    ads("granted");
    document.cookie = "_fbp=fb.1.1.2";
    const { last, first } = send();
    assert.equal(last.consent, "granted");
    assert.equal(last.fbp, "fb.1.1.2");
    assert.equal(first.fbclid, "f1");
    document.documentElement.removeAttribute("data-ph-ads");
    localStorage.setItem("ph-cookie-consent", "rejected");
    land("https://example.test/");
    assert.equal(localStorage.getItem("ph_attr_first"), null);
    assert.equal(localStorage.getItem("ph_attr_last"), null);
  });

  it("ignores a visit older than 90 days", () => {
    ads("open");
    localStorage.setItem("ph_attr_last", JSON.stringify({ v: { gclid: "old" }, exp: Date.now() - 1 }));
    land("https://example.test/");
    assert.equal(send().last.gclid, undefined);
  });

  it("rides along on an appointment booking", () => {
    land("https://example.test/?gclid=abc", '<form method="post" action="/api/site-appointments/s1/book"><input name="email"></form>');
    assert.equal(send().last.gclid, "abc");
  });
});
