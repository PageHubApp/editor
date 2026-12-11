import { resetDom, tick } from "../setup.ts";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { setChunkLoader, type ChunkModule } from "../../src/chunks.ts";
import { start } from "../../src/core.ts";
import * as agent from "../../src/chunks/agent.ts";
import * as form from "../../src/chunks/form.ts";
import { agentLoader } from "../../src/head/agent.ts";

/** WebMCP: the `agent` chunk against a fake `document.modelContext`, loaded through the real core. */
const g = globalThis as any;
const cfg = { chunkBase: "https://cdn.test/c/" };
const MODULES: Record<string, ChunkModule> = { "agent.js": agent, "form.js": form };
let requested: string[] = [];
let tools: Map<string, any>;
let signals: Map<string, AbortSignal>;
let posts: { url: string; init: any }[];
let stops: (() => void)[] = [];

function fakeModelContext(where: "document" | "navigator" = "document") {
  const mc = {
    async registerTool(tool: any, opts: { signal: AbortSignal }) {
      if (tools.has(tool.name)) throw new DOMException("taken", "InvalidStateError");
      tools.set(tool.name, tool);
      signals.set(tool.name, opts.signal);
      opts.signal.addEventListener("abort", () => tools.delete(tool.name));
    },
  };
  if (where === "document") Object.defineProperty(document, "modelContext", { value: mc, configurable: true });
  else Object.defineProperty(navigator, "modelContext", { value: mc, configurable: true });
}
function dropModelContext() {
  delete (document as any).modelContext;
  delete (navigator as any).modelContext;
}
const go = () => void stops.push(start(document, cfg));
const answer = (status: number, body: unknown) => async (url: string, init: any) => (posts.push({ url, init }), { ok: status < 400, status, json: async () => body });
const fields = (init: any) => [...(init.body as FormData).keys()].sort();

beforeEach(() => {
  requested = [];
  tools = new Map();
  signals = new Map();
  posts = [];
  setChunkLoader(async (url) => (requested.push(url), MODULES[url.slice(cfg.chunkBase.length)] ?? {}));
});
afterEach(() => {
  stops.splice(0).forEach((f) => f());
  agent.stop(document);
  dropModelContext();
  document.documentElement.removeAttribute("data-ph-agent");
  document.documentElement.removeAttribute("data-ph-edit");
});

const CONTACT =
  '<form method="post" action="/api/submissions" data-form-id="fabc" id="fabc" toolname="contact_form" tooldescription="Send an inquiry to Moss.">' +
  '<input type="hidden" name="form_type" value="contact"><input type="hidden" name="pageId" value="s1"><input type="hidden" name="_ph_form" value="fabc">' +
  '<input type="text" name="_ph_hp" value="">' +
  '<label for="n">Name</label><input id="n" name="name" required toolparamdescription="Your name">' +
  '<input name="email" type="email" required toolparamdescription="Email">' +
  '<select name="topic"><option value="">Pick</option><option value="sales">Sales</option><option value="help">Help</option></select>' +
  '<input type="checkbox" name="agree" value="yes"><textarea name="message" placeholder="Your message"></textarea>' +
  "<button>Send</button>__SLOTS__</form>";
const SLOTS = '<p data-form-state="sending" hidden></p><p data-form-state="sent" hidden>Thanks</p><p data-form-state="error" hidden>No</p>';

describe("agent chunk loading", () => {
  it("is never requested in a browser without a model context", async () => {
    resetDom(CONTACT.replace("__SLOTS__", ""));
    document.documentElement.setAttribute("data-ph-agent", "");
    go();
    await tick(5);
    assert.ok(!requested.some((u) => u.endsWith("agent.js")));
  });

  it("loads for a tool form or a site open to AI when `document.modelContext` exists, and not in the editing canvas", async () => {
    fakeModelContext();
    resetDom("<p>hi</p>");
    document.documentElement.setAttribute("data-ph-agent", "");
    go();
    await tick(5);
    assert.deepEqual(requested, ["https://cdn.test/c/agent.js"]);
    assert.deepEqual([...tools.keys()].sort(), ["list_pages", "read_page"]);
    stops.splice(0).forEach((f) => f());
    agent.stop(document);
    requested = [];
    document.documentElement.setAttribute("data-ph-edit", "");
    go();
    await tick(5);
    assert.deepEqual(requested, []);
    assert.equal(tools.size, 0);
  });

  it("falls back to `navigator.modelContext` (older Chrome)", async () => {
    fakeModelContext("navigator");
    resetDom(CONTACT.replace("__SLOTS__", ""));
    go();
    await tick(5);
    assert.ok(tools.has("contact_form"));
    assert.ok(!tools.has("list_pages")); // no data-ph-agent: no site tools
  });
});

describe("form tools", () => {
  it("registers one tool per form with a schema from its fields; the machinery's own fields are left out", async () => {
    fakeModelContext();
    resetDom(CONTACT.replace("__SLOTS__", SLOTS) + CONTACT.replace("__SLOTS__", "").replace(/fabc/g, "fabc-2"));
    go();
    await tick(5);
    assert.deepEqual([...tools.keys()], ["contact_form"]); // the same form twice is one tool
    const t = tools.get("contact_form");
    assert.equal(t.description, "Send an inquiry to Moss.");
    assert.deepEqual(t.inputSchema, {
      type: "object",
      properties: {
        name: { type: "string", description: "Your name" },
        email: { type: "string", format: "email", description: "Email" },
        topic: { type: "string", enum: ["sales", "help"], description: "topic" },
        agree: { type: "boolean", description: "agree" },
        message: { type: "string", description: "Your message" },
      },
      required: ["name", "email"],
    });
  });

  it("execute posts the same request a visitor's submit does, through the form's submit event", async () => {
    fakeModelContext();
    resetDom(CONTACT.replace("__SLOTS__", SLOTS));
    go();
    await tick(5);
    g.fetch = answer(200, { ok: true });
    const f = document.querySelector("form")!;
    // The visitor.
    (f.querySelector('[name="name"]') as HTMLInputElement).value = "Ann";
    (f.querySelector('[name="email"]') as HTMLInputElement).value = "ann@example.com";
    (f.querySelector('[name="agree"]') as HTMLInputElement).checked = true;
    f.requestSubmit();
    await tick(5);
    // The agent.
    const result = await tools.get("contact_form").execute({ name: "Bob", email: "bob@example.com", topic: "sales", agree: true, message: "Hi there" }, { signal: new AbortController().signal });
    assert.deepEqual(result, { ok: true, message: "Sent." });
    assert.equal(posts.length, 2);
    const [visitor, bot] = posts;
    assert.equal(bot!.url, visitor!.url);
    assert.equal(bot!.url, "https://example.test/api/submissions");
    assert.equal(bot!.init.method, "POST");
    assert.deepEqual(bot!.init.headers, visitor!.init.headers);
    assert.deepEqual(fields(bot!.init), fields(visitor!.init));
    // The page-open stamp the server's spam check reads rides on both.
    assert.ok(fields(bot!.init).includes("_ph_t"));
    const sent = bot!.init.body as FormData;
    assert.equal(sent.get("name"), "Bob");
    assert.equal(sent.get("topic"), "sales");
    assert.equal(sent.get("agree"), "yes");
    assert.equal(sent.get("_ph_form"), "fabc");
    // The form shows its own sent state.
    assert.equal((document.querySelector('[data-form-state="sent"]') as HTMLElement).hidden, false);
  });

  it("a form that posts natively is sent with fetch for the agent (no navigation), and answers in JSON", async () => {
    fakeModelContext();
    resetDom(CONTACT.replace("__SLOTS__", ""));
    go();
    await tick(5);
    g.fetch = answer(200, { ok: true });
    const result = await tools.get("contact_form").execute({ name: "Bob", email: "bob@example.com" });
    assert.deepEqual(result, { ok: true, message: "Sent." });
    assert.equal(posts.length, 1);
    assert.equal(posts[0]!.init.headers.Accept, "application/json");
    assert.ok(fields(posts[0]!.init).includes("_ph_t"));
    assert.equal((document.querySelector('[name="name"]') as HTMLInputElement).value, ""); // reset after sending
  });

  it("passes on the server's refusal, and refuses invalid fields before posting", async () => {
    fakeModelContext();
    resetDom(CONTACT.replace("__SLOTS__", ""));
    go();
    await tick(5);
    g.fetch = answer(429, { error: "Too many requests" });
    assert.deepEqual(await tools.get("contact_form").execute({ name: "Bob", email: "bob@example.com" }), { ok: false, message: "Too many requests" });
    posts = [];
    const bad = await tools.get("contact_form").execute({ name: "", email: "bob@example.com" });
    assert.equal(bad.ok, false);
    assert.match(bad.message, /^Fix these fields: name:/);
    assert.equal(posts.length, 0);
  });

  it("answers a browser's declarative agent submit through respondWith", async () => {
    fakeModelContext();
    resetDom(CONTACT.replace("__SLOTS__", ""));
    go();
    await tick(5);
    g.fetch = answer(200, { ok: true });
    const f = document.querySelector("form")!;
    (f.querySelector('[name="name"]') as HTMLInputElement).value = "Cy";
    (f.querySelector('[name="email"]') as HTMLInputElement).value = "cy@example.com";
    let responded: Promise<unknown> | null = null;
    const e = new Event("submit", { bubbles: true, cancelable: true }) as any;
    e.agentInvoked = true;
    e.respondWith = (p: Promise<unknown>) => (responded = p);
    f.dispatchEvent(e);
    assert.ok(e.defaultPrevented);
    assert.deepEqual(await responded, { ok: true, message: "Sent." });
    assert.equal(posts.length, 1);
  });

  it("stop() unregisters every tool", async () => {
    fakeModelContext();
    resetDom(CONTACT.replace("__SLOTS__", ""));
    document.documentElement.setAttribute("data-ph-agent", "");
    go();
    await tick(5);
    assert.equal(tools.size, 3);
    agent.stop(document);
    assert.equal(tools.size, 0);
    assert.ok(signals.get("contact_form")!.aborted);
  });
});

describe("site tools", () => {
  beforeEach(async () => {
    fakeModelContext();
    resetDom("<p>hi</p>");
    document.documentElement.setAttribute("data-ph-agent", "");
    go();
    await tick(5);
  });

  it("list_pages reads the site's llms.txt, else its sitemap", async () => {
    g.fetch = async (url: string) => ({
      ok: true,
      text: async () => (url.endsWith("/llms.txt") ? "# Moss\n\n## Pages\n\n- [Home](https://example.test/): The shop\n- [About](https://example.test/about)\n" : ""),
    });
    assert.deepEqual(await tools.get("list_pages").execute({}), {
      pages: [
        { title: "Home", url: "https://example.test/", description: "The shop" },
        { title: "About", url: "https://example.test/about" },
      ],
    });
    g.fetch = async (url: string) => (url.endsWith("/llms.txt") ? { ok: false, text: async () => "" } : { ok: true, text: async () => "<urlset><url><loc>https://example.test/a</loc></url></urlset>" });
    assert.deepEqual(await tools.get("list_pages").execute({}), { pages: [{ title: "", url: "https://example.test/a" }] });
  });

  it("read_page asks for Markdown, falls back to the visible text, and stays on the site", async () => {
    const asked: any[] = [];
    g.fetch = async (url: string, init: any) => (asked.push([url, init]), { ok: true, status: 200, headers: new Headers({ "content-type": "text/markdown; charset=utf-8" }), text: async () => "# About\n\nHello" });
    assert.deepEqual(await tools.get("read_page").execute({ path: "/about#team" }), { ok: true, url: "https://example.test/about", markdown: "# About\n\nHello" });
    assert.match(asked[0][1].headers.Accept, /^text\/markdown/);
    g.fetch = async () => ({ ok: true, status: 200, headers: new Headers({ "content-type": "text/html" }), text: async () => "<html><head><title>About</title><style>p{}</style></head><body><nav>Menu</nav><main><h1>About</h1><script>x()</script><p>We  grow ferns.</p></main></body></html>" });
    const html = await tools.get("read_page").execute({ path: "/about" });
    assert.equal(html.title, "About");
    assert.match(html.text, /About\s+We grow ferns\./);
    assert.ok(!html.text.includes("Menu") && !html.text.includes("x()"));
    assert.deepEqual(await tools.get("read_page").execute({ path: "https://elsewhere.test/" }), { ok: false, message: "Only pages of this website can be read." });
  });

  it("search_site only where the head names a search endpoint; it asks the site's own /.well-known/search", async () => {
    assert.ok(!tools.has("search_site"));
    stops.splice(0).forEach((f) => f());
    agent.stop(document);
    resetDom("<p>hi</p>");
    const meta = document.createElement("meta");
    meta.setAttribute("name", "agent:endpoint");
    meta.setAttribute("content", "https://example.test/.well-known/search?q={query}");
    document.head.appendChild(meta);
    document.documentElement.setAttribute("data-ph-agent", "");
    go();
    await tick(5);
    assert.ok(tools.has("search_site"));
    const asked: any[] = [];
    g.fetch = async (url: string, init: any) => (asked.push([url, init]), { ok: true, status: 200, text: async () => '# Search results for: "opening hours"\n' });
    assert.deepEqual(await tools.get("search_site").execute({ query: "opening hours" }), { ok: true, markdown: '# Search results for: "opening hours"\n' });
    assert.equal(asked[0][0], "https://example.test/.well-known/search?q=opening%20hours");
    assert.equal(asked[0][1].headers.Accept, "text/markdown");
    g.fetch = async () => ({ ok: false, status: 503, text: async () => "" });
    assert.deepEqual(await tools.get("search_site").execute({ query: "x" }), { ok: false, message: "The search answered 503." });
    meta.remove();
  });
});

describe("agentLoader", () => {
  it("imports the chunk only where a model context exists", () => {
    const s = agentLoader("https://cdn.test/v1/chunks/agent.js</script>");
    assert.match(s, /^\(function\(u\)\{var d=document;if\(d\.modelContext\|\|navigator\.modelContext\)import\(u\)/);
    assert.ok(s.includes('"https://cdn.test/v1/chunks/agent.js\\u003c/script>"'));
    assert.doesNotThrow(() => new Function(s)); // parses; with no model context nothing is imported
    new Function(s)();
  });
});
