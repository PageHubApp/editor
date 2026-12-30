import { resetDom, tick } from "../setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import * as files from "../../src/chunks/files.ts";
import * as formChunk from "../../src/chunks/form.ts";
import { cfg, q, w } from "./chunkHarness.ts";

/** Every signed request and stored file, in order. */
let asked: any[] = [];
let stored: Array<{ url: string; type: string; file: File }> = [];
let refuse: string | null = null;
let putStatus = 200;
let posts: FormData[] = [];
const realFetch = globalThis.fetch;
const realXhr = (globalThis as any).XMLHttpRequest;

class FakeXhr {
  upload: any = {};
  status = 0;
  url = "";
  type = "";
  onload?: () => void;
  open(_m: string, url: string) { this.url = url; }
  setRequestHeader(_n: string, v: string) { this.type = v; }
  send(file: File) {
    this.upload.onprogress?.({ loaded: file.size / 2 });
    seen.push(q("button").textContent!);
    stored.push({ url: this.url, type: this.type, file });
    this.status = putStatus;
    setTimeout(() => this.onload?.());
  }
}
let seen: string[] = [];

beforeEach(() => {
  asked = []; stored = []; posts = []; seen = []; refuse = null; putStatus = 200;
  (globalThis as any).XMLHttpRequest = FakeXhr;
  globalThis.fetch = (async (url: string, init: any) => {
    if (!String(url).endsWith("/upload")) {
      posts.push(init.body);
      return { ok: true, json: async () => ({ ok: true }) };
    }
    const body = JSON.parse(init.body);
    asked.push(body);
    return refuse ? { ok: false, json: async () => ({ error: refuse }) } : { ok: true, json: async () => ({ uploadURL: `https://store/${asked.length}`, contentType: "application/pdf", ticket: `t${asked.length}` }) };
  }) as any;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  (globalThis as any).XMLHttpRequest = realXhr;
});

const wait = async () => { for (let i = 0; i < 12; i++) await tick(); await new Promise((r) => setTimeout(r, 15)); };
function page(inner = "", attrs = "") {
  resetDom(`<form method="post" action="https://x.test/api/submissions" data-form-id="f1"${attrs}>
    <input type="hidden" name="pageId" value="site"><input type="hidden" name="_ph_form" value="f1"><input type="hidden" name="_ph_path" value="/quote">
    <input name="email" required value="a@b.co"><input type="file" name="artwork" multiple>${inner}<button type="submit"><b>Send</b></button></form>`);
  const form = q("form") as HTMLFormElement;
  files.mount(q('input[type="file"]'), cfg as any);
  return form;
}
const pick = (list: File[]) => Object.defineProperty(q('input[type="file"]'), "files", { value: list, configurable: true });
const file = (name: string, text = "art") => new w.File([text], name, { type: "application/pdf" }) as File;
const submit = (form: HTMLFormElement) => form.requestSubmit(q("button"));

describe("file boxes", () => {
  it("sends the files first, then the form with their tickets", async () => {
    const form = page('<p data-form-state="sent" hidden>ok</p>');
    formChunk.mount(q("[data-form-state]"));
    pick([file("a.pdf"), file("b.pdf")]);
    submit(form);
    await wait();
    assert.deepEqual(asked.map((a) => [a.pageId, a._ph_form, a._ph_path, a.box, a.name, a.size]), [["site", "f1", "/quote", "artwork", "a.pdf", 3], ["site", "f1", "/quote", "artwork", "b.pdf", 3]]);
    assert.deepEqual(stored.map((s) => [s.url, s.type]), [["https://store/1", "application/pdf"], ["https://store/2", "application/pdf"]]);
    assert.deepEqual(seen, ["25%", "75%"]);
    assert.equal(q("button").innerHTML, "<b>Send</b>");
    assert.equal(posts.length, 1);
  });
  it("puts the tickets in the post in place of the files", async () => {
    const form = page();
    let sent = 0;
    form.addEventListener("submit", (e) => (e.preventDefault(), sent++));
    pick([file("a.pdf")]);
    submit(form);
    await wait();
    assert.equal(sent, 1);
    const data = new Map<string, string>([["artwork", "a.pdf"], ["email", "a@b.co"]]);
    const e = new w.Event("formdata");
    Object.defineProperty(e, "formData", { value: data });
    form.dispatchEvent(e);
    assert.deepEqual([...data], [["email", "a@b.co"], ["_ph_files", "t1"]]);
    submit(form);
    await wait();
    assert.equal(asked.length, 2, "a ticket is good for one post");
  });
  it("leaves a form with no file picked, or a wrong answer, alone", async () => {
    const form = page();
    let sent = 0;
    form.addEventListener("submit", (e) => (e.preventDefault(), sent++));
    submit(form);
    assert.equal(sent, 1);
    pick([file("a.pdf")]);
    (q('[name="email"]') as HTMLInputElement).value = "";
    form.dispatchEvent(new w.Event("submit", { cancelable: true, bubbles: true }));
    await wait();
    assert.equal(asked.length, 0);
  });
  it("says why a file didn't go, and doesn't post the form", async () => {
    const form = page();
    let sent = 0;
    form.addEventListener("submit", (e) => (e.preventDefault(), sent++));
    pick([file("a.exe")]);
    refuse = "a.exe is an app or installer, which can't be sent here.";
    submit(form);
    await wait();
    assert.equal(q("[data-file-error]").textContent, refuse);
    assert.equal(q("button").innerHTML, "<b>Send</b>");
    refuse = null;
    putStatus = 403;
    submit(form);
    await wait();
    assert.match(q("[data-file-error]").textContent!, /wasn't sent/);
    putStatus = 200;
    submit(form);
    await wait();
    assert.equal(document.querySelector("[data-file-error]"), null);
    assert.equal(sent, 1);
  });
  it("drops a second click while the files are on their way", async () => {
    const form = page();
    let sent = 0;
    form.addEventListener("submit", (e) => (e.preventDefault(), sent++));
    pick([file("a.pdf")]);
    submit(form);
    submit(form);
    await wait();
    assert.deepEqual([asked.length, sent], [1, 1]);
  });
});
