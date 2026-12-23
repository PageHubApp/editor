/**
 * WebMCP (https://webmachinelearning.github.io/webmcp/): the tools a visitor's browser agent can call on a published
 * site. Loaded only when the browser has a model context (`document.modelContext`, or `navigator.modelContext` on older
 * Chrome; `core.ts` checks before asking for this chunk), never in the editing canvas.
 *
 *   <html data-ph-agent>   (on the root only) the host says the site is public and open to AI: `list_pages` (its `/llms.txt`, else its
 *                          `/sitemap.xml`) and `read_page` (a page as Markdown, else its visible text); with a
 *                          `<meta name="agent:endpoint">` in the head (Search for Agents) also `search_site`, which asks
 *                          the site's own `/.well-known/search`
 *   [data-ph-commerce]     (on the root, with `data-ph-commerce-collections`) the site sells: `search_catalog`,
 *                          `check_dates` (when it rents stays), `add_to_cart`, `checkout`, loaded from `../agentCommerce`
 *                          only on such a page
 *   <form toolname>        one tool per PageHub form, named and described by the form's `toolname` / `tooldescription`;
 *                          its input schema is the form's own fields. `execute` fills them in and submits the form, so
 *                          the post takes the visitor's path: the submit event (its `_ph_t` / attribution stamps), the
 *                          same endpoint, its rate limit and spam checks, its JSON answer.
 *
 * A browser that also reads the declarative attributes may register the form itself; the name is then taken, the
 * imperative copy is dropped, and the browser's agent-invoked submit is answered by the same listener (`respondWith`).
 */
import type { RuntimeConfig } from "../config";
import { agentAnswer, cancelAgentSubmit, expectAgentSubmit, postForm, type FormOutcome } from "../formPost";

type Json = Record<string, unknown>;
interface Tool {
  name: string;
  description: string;
  inputSchema: Json;
  annotations?: { readOnlyHint?: boolean; untrustedContentHint?: boolean };
  execute(args: Json, options?: { signal?: AbortSignal }): Promise<unknown>;
}
interface ModelContext {
  registerTool(tool: Tool, options?: { signal?: AbortSignal }): unknown;
}

/** The page's model context: the spec's `document.modelContext`, else the older `navigator.modelContext`. */
export function modelContextOf(doc: Document): ModelContext | null {
  const mc = (doc as unknown as { modelContext?: ModelContext }).modelContext ?? (doc.defaultView?.navigator as unknown as { modelContext?: ModelContext } | undefined)?.modelContext;
  return mc && typeof mc.registerTool === "function" ? mc : null;
}

const registered = new WeakMap<Document, { names: Set<string>; ac: AbortController }>();
function stateOf(doc: Document) {
  let s = registered.get(doc);
  if (!s) registered.set(doc, (s = { names: new Set(), ac: new AbortController() }));
  return s;
}

/** Unregisters every tool this chunk registered on `doc` (aborting the registration signal is how WebMCP removes one). */
export function stop(doc: Document = document): void {
  registered.get(doc)?.ac.abort();
  registered.delete(doc);
}

function register(doc: Document, tool: Tool): void {
  const mc = modelContextOf(doc);
  const s = stateOf(doc);
  if (!mc || s.names.has(tool.name)) return;
  s.names.add(tool.name);
  const all = s.ac.signal;
  all.addEventListener("abort", () => s.names.delete(tool.name), { once: true });
  Promise.resolve()
    .then(() => mc.registerTool(tool, { signal: all }))
    // An older implementation hands back `{ unregister }` instead of watching the signal.
    .then((r) => {
      const un = (r as { unregister?: () => void } | undefined)?.unregister;
      if (typeof un === "function") all.addEventListener("abort", () => un.call(r), { once: true });
    })
    .catch(() => s.names.delete(tool.name)); // a name the browser already holds (its declarative copy of a form)
}

/** `cfg` is absent when the inline `agentLoader` mounts the chunk on a page with no runtime (and so no cart). */
export function mount(el: Element, cfg?: RuntimeConfig): void {
  const doc = el.ownerDocument;
  if (doc.documentElement.hasAttribute("data-ph-edit") || !modelContextOf(doc)) return;
  if (el === doc.documentElement) {
    siteTools(doc);
    if (el.hasAttribute("data-ph-commerce")) void import("../agentCommerce").then((m) => m.commerceTools(doc, cfg, register), () => {});
    return;
  }
  if (el.tagName === "FORM") formTool(el as HTMLFormElement);
}

// ── Site tools ──

const MAX_PAGES = 200;
const MAX_TEXT = 100_000;

async function listPages(doc: Document): Promise<Json> {
  const origin = doc.defaultView!.location.origin;
  const get = async (path: string) => {
    try {
      const res = await fetch(origin + path);
      return res.ok ? await res.text() : "";
    } catch {
      return "";
    }
  };
  const pages: { title: string; url: string; description?: string }[] = [];
  for (const m of (await get("/llms.txt")).matchAll(/^- \[([^\]]*)\]\(([^)\s]+)\)(?::\s*(.*))?$/gm)) {
    pages.push({ title: m[1]!, url: m[2]!, ...(m[3] ? { description: m[3].trim() } : {}) });
  }
  if (!pages.length) for (const m of (await get("/sitemap.xml")).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) pages.push({ title: "", url: m[1]! });
  return { pages: pages.slice(0, MAX_PAGES) };
}

async function readPage(doc: Document, args: Json): Promise<Json> {
  const win = doc.defaultView!;
  let url: URL;
  try {
    url = new URL(String(args.path ?? "/"), win.location.href);
  } catch {
    return { ok: false, message: "That is not a page address." };
  }
  if (url.origin !== win.location.origin) return { ok: false, message: "Only pages of this website can be read." };
  url.hash = "";
  let res: Response;
  try {
    res = await fetch(url.href, { headers: { Accept: "text/markdown, text/html;q=0.9" } });
  } catch {
    return { ok: false, message: "The page could not be loaded." };
  }
  if (!res.ok) return { ok: false, message: `The page answered ${res.status}.`, url: url.href };
  const body = await res.text();
  if (/markdown/i.test(res.headers.get("content-type") ?? "")) return { ok: true, url: url.href, markdown: body.slice(0, MAX_TEXT) };
  const page = new win.DOMParser().parseFromString(body, "text/html");
  page.querySelectorAll("script,style,noscript,template,svg,iframe,dialog:not([open])").forEach((n) => n.remove());
  // Blocks end a line: `textContent` alone runs a heading into the paragraph under it.
  page.querySelectorAll("p,h1,h2,h3,h4,h5,h6,li,dt,dd,tr,div,section,article,header,footer,blockquote,pre,br").forEach((n) => n.after("\n"));
  const text = (page.querySelector("main") ?? page.body)?.textContent?.replace(/[ \t]*\n\s*/g, "\n").replace(/[ \t]+/g, " ").trim() ?? "";
  return { ok: true, url: url.href, title: page.title, text: text.slice(0, MAX_TEXT) };
}

async function searchSite(doc: Document, args: Json): Promise<Json> {
  try {
    const res = await fetch(`${doc.defaultView!.location.origin}/.well-known/search?q=${encodeURIComponent(String(args.query ?? ""))}`, { headers: { Accept: "text/markdown" } });
    return res.ok ? { ok: true, markdown: (await res.text()).slice(0, MAX_TEXT) } : { ok: false, message: `The search answered ${res.status}.` };
  } catch {
    return { ok: false, message: "The search could not be reached." };
  }
}

function siteTools(doc: Document): void {
  if (doc.querySelector('meta[name="agent:endpoint"]'))
    register(doc, {
      name: "search_site",
      description: "Search this website: the pages that best match the query, as Markdown.",
      inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute: (args) => searchSite(doc, args ?? {}),
    });
  register(doc, {
    name: "list_pages",
    description: "List the pages of this website: each page's title, address and short description.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: () => listPages(doc),
  });
  register(doc, {
    name: "read_page",
    description: "Read one page of this website as Markdown, or its visible text.",
    inputSchema: { type: "object", properties: { path: { type: "string", description: "The page's path (/about) or full address on this site." } }, required: ["path"] },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: (args) => readPage(doc, args ?? {}),
  });
}

// ── Form tools ──

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
/** Fields the form machinery owns (forms.ts `RESERVED_FORM_FIELDS`), and controls an agent can't fill. */
const RESERVED = /^(_ph_|pageId$|form_type$)/;
const SKIP_TYPES = new Set(["hidden", "submit", "button", "reset", "image", "file"]);

function fieldsOf(form: HTMLFormElement): Map<string, Control[]> {
  const out = new Map<string, Control[]>();
  for (const el of form.querySelectorAll<Control>("input[name],select[name],textarea[name]")) {
    if (el.form !== form || RESERVED.test(el.name) || el.matches(":disabled:not([data-step-if] *)") || SKIP_TYPES.has(el.type)) continue;
    (out.get(el.name) ?? out.set(el.name, []).get(el.name)!).push(el);
  }
  return out;
}

const optionValues = (s: HTMLSelectElement) => [...s.options].map((o) => o.value).filter(Boolean);
const FORMATS: Record<string, string> = { email: "email", url: "uri", date: "date", "datetime-local": "date-time", time: "time" };

function describe(el: Control): string {
  return el.getAttribute("toolparamdescription") || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.name.replace(/[_-]+/g, " ");
}

function schemaFor(fields: Map<string, Control[]>): Json {
  const properties: Json = {};
  const required: string[] = [];
  for (const [name, els] of fields) {
    const first = els[0]!;
    const type = first.tagName === "INPUT" ? (first as HTMLInputElement).type : first.tagName.toLowerCase();
    let prop: Json;
    if (type === "radio") prop = { type: "string", enum: els.map((e) => e.value) };
    else if (type === "checkbox") prop = els.length > 1 ? { type: "array", items: { type: "string", enum: els.map((e) => e.value) } } : { type: "boolean" };
    else if (type === "select") prop = (first as HTMLSelectElement).multiple ? { type: "array", items: { type: "string", enum: optionValues(first as HTMLSelectElement) } } : { type: "string", enum: optionValues(first as HTMLSelectElement) };
    else if (type === "number" || type === "range") prop = { type: "number" };
    else prop = { type: "string", ...(FORMATS[type] ? { format: FORMATS[type] } : {}) };
    properties[name] = { ...prop, description: describe(first) };
    // A step asked only sometimes can't be demanded every time.
    if (els.some((e) => e.required && !e.matches("[data-step-if] *"))) required.push(name);
  }
  return { type: "object", properties, ...(required.length ? { required } : {}) };
}

function fill(fields: Map<string, Control[]>, args: Json): void {
  for (const [name, value] of Object.entries(args)) {
    const els = fields.get(name);
    if (!els) continue;
    const list = Array.isArray(value) ? value.map(String) : null;
    for (const el of els) {
      const type = el.tagName === "INPUT" ? (el as HTMLInputElement).type : "";
      if (type === "checkbox") (el as HTMLInputElement).checked = list ? list.includes(el.value) : els.length > 1 ? String(value) === el.value : value === true || value === "true" || value === "on";
      else if (type === "radio") (el as HTMLInputElement).checked = String(value) === el.value;
      else if (el.tagName === "SELECT" && (el as HTMLSelectElement).multiple) for (const o of (el as HTMLSelectElement).options) o.selected = (list ?? [String(value)]).includes(o.value);
      else el.value = value == null ? "" : String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
}

/** Invalid fields after filling, in the browser's own words. */
function invalid(fields: Map<string, Control[]>): string[] {
  const out: string[] = [];
  for (const [name, els] of fields) {
    const bad = els.find((e) => !e.checkValidity());
    if (bad) out.push(`${name}: ${bad.validationMessage || "invalid"}`);
  }
  return out;
}

/** Page-open time an agent's submit waits for: the server's 3 s spam floor plus a margin. */
const MIN_OPEN_MS = 3500;

async function submit(form: HTMLFormElement, args: Json, signal?: AbortSignal): Promise<FormOutcome> {
  if (!form.isConnected) return { ok: false, message: "This form is no longer on the page." };
  if (signal?.aborted) return { ok: false, message: "Cancelled." };
  const fields = fieldsOf(form);
  const unknown = Object.keys(args).filter((k) => !fields.has(k));
  fill(fields, args);
  const errors = invalid(fields);
  if (errors.length) return { ok: false, message: `Fix these fields: ${errors.join("; ")}` };
  // The server files a post sent within 3 s of the page opening as spam (`MIN_SUBMIT_MS`,
  // utils/submissions/spamCheck.ts in the app) and still answers ok. An agent fills a form at once, so wait out the rest.
  const win = form.ownerDocument.defaultView;
  const wait = win ? MIN_OPEN_MS - win.performance.now() : 0;
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  if (signal?.aborted || !form.isConnected) return { ok: false, message: "Cancelled." };
  const answer = expectAgentSubmit(form);
  form.requestSubmit();
  // Nothing took the submit (the site's own script stopped it): nothing was sent.
  if (cancelAgentSubmit(form)) return { ok: false, message: "The page did not send the form." };
  const outcome = await answer;
  return unknown.length && outcome.ok ? { ...outcome, message: `${outcome.message} Ignored unknown fields: ${unknown.join(", ")}.` } : outcome;
}

const forms = new WeakSet<HTMLFormElement>();

function formTool(form: HTMLFormElement): void {
  const name = form.getAttribute("toolname");
  if (!name || forms.has(form)) return;
  forms.add(form);
  // A form without `[data-form-state]` posts natively (it navigates). An agent's submit of it is sent with fetch here
  // instead, so the agent gets its answer; a visitor's submit is untouched. `chunks/form.ts` answers the others.
  if (!form.querySelector("[data-form-state]")) {
    let busy = false;
    form.addEventListener("submit", (e) => {
      const answer = agentAnswer(form, e);
      if (!answer) return;
      e.preventDefault();
      if (busy) return answer({ ok: false, message: "The form is already being sent." });
      busy = true;
      void postForm(form).then((outcome) => {
        busy = false;
        if (outcome.ok) form.reset();
        answer(outcome);
      });
    });
  }
  const label = form.querySelector<HTMLInputElement>('input[name="form_type"]')?.value || name;
  register(form.ownerDocument, {
    name,
    description: form.getAttribute("tooldescription") || `Send the "${label}" form on this page.`,
    inputSchema: schemaFor(fieldsOf(form)),
    execute: (args, options) => submit(form, args ?? {}, options?.signal),
  });
}
