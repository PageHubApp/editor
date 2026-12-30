import type { RuntimeConfig } from "../config";

/** The posted field the server reads the tickets from. */
const FIELD = "_ph_files";
const MAX_FILES = 10;
const FAILED = "Your file wasn't sent. Check your connection and try again.";
const mounted = new WeakSet<HTMLFormElement>();

const boxes = (form: HTMLFormElement) => [...form.querySelectorAll<HTMLInputElement>('input[type="file"]')].filter((b) => b.name && !b.disabled);

/** A signed PUT straight to storage. `XMLHttpRequest`, because `fetch` can't say how much has gone. */
function put(url: string, type: string, file: File, sent: (bytes: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", type);
    x.upload.onprogress = (e) => sent(e.loaded);
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error(FAILED)));
    x.onerror = () => reject(new Error(FAILED));
    x.send(file);
  });
}

/** Asks the site for a place to put the file, sends it there, and returns the ticket the form is posted with. */
async function upload(form: HTMLFormElement, box: HTMLInputElement, file: File, sent: (bytes: number) => void): Promise<string> {
  const own = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value ?? "";
  const res = await fetch(form.action + "/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ pageId: own("pageId"), _ph_form: own("_ph_form"), _ph_path: own("_ph_path"), box: box.name, name: file.name, size: file.size, type: file.type }),
  }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as { error?: string; uploadURL?: string; contentType?: string; ticket?: string } | null;
  if (!res?.ok || !body?.uploadURL || !body.ticket) throw new Error(body?.error || FAILED);
  await put(body.uploadURL, body.contentType || "application/octet-stream", file, sent);
  return body.ticket;
}

/** The submit button counts up while the files go, at the width it had. Returns what puts it back. */
function progress(button: HTMLElement | null) {
  if (!button || button.tagName !== "BUTTON") return { show: () => {}, done: () => {} };
  const was = [...button.childNodes];
  const width = button.style.minWidth;
  button.style.minWidth = button.offsetWidth + "px";
  return {
    show: (part: number) => (button.textContent = Math.min(99, Math.floor(part * 100)) + "%"),
    done: () => {
      button.replaceChildren(...was);
      button.style.minWidth = width;
    },
  };
}

function say(form: HTMLFormElement, button: HTMLElement | null, message: string) {
  let p = form.querySelector<HTMLElement>("[data-file-error]");
  if (!message) return p?.remove();
  if (!p) {
    p = form.ownerDocument.createElement("p");
    p.setAttribute("data-file-error", "");
    p.setAttribute("role", "alert");
    p.style.color = "var(--color-error)";
    button ? button.before(p) : form.append(p);
  }
  p.textContent = message;
}

/**
 * A PageHub form with file boxes. Its submit waits while each picked file goes straight to storage, then runs again and
 * carries the files' tickets in place of the files, whether the browser posts the form or the `form` chunk does.
 */
export function mount(el: Element, _cfg?: RuntimeConfig) {
  const form = el.closest("form");
  if (!form?.hasAttribute("data-form-id") || mounted.has(form)) return;
  mounted.add(form);
  let tickets: string[] = [];
  let ready = false;
  let busy = false;

  form.addEventListener("formdata", (e) => {
    if (!tickets.length) return;
    for (const b of boxes(form)) e.formData.delete(b.name);
    e.formData.set(FIELD, tickets.join(" "));
  });

  form.addEventListener(
    "submit",
    async (e) => {
      // The submit this started, with the files already up. A ticket is good for one post: the next submit sends again.
      if (ready) return void (ready = false);
      tickets = [];
      const picked = boxes(form).flatMap((box) => [...(box.files ?? [])].map((file) => ({ box, file })));
      // Nothing to send, or a step form that isn't at its end or has a wrong answer: its own checks take this submit.
      if (!busy && (!picked.length || !form.checkValidity() || form.querySelector("[data-step-next]:not([hidden])"))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (busy) return;
      const by = (e as SubmitEvent).submitter;
      const button = by ?? form.querySelector<HTMLElement>('[type="submit"],button:not([type])');
      say(form, button, "");
      if (picked.length > MAX_FILES) return say(form, button, `You can send up to ${MAX_FILES} files at a time.`);
      busy = true;
      form.setAttribute("aria-busy", "true");
      const bar = progress(button);
      const total = picked.reduce((n, p) => n + p.file.size, 0) || 1;
      const gone = picked.map(() => 0);
      let message = "";
      const got: string[] = [];
      try {
        bar.show(0);
        for (const [i, { box, file }] of picked.entries()) {
          got.push(await upload(form, box, file, (n) => ((gone[i] = n), bar.show(gone.reduce((a, b) => a + b, 0) / total))));
          gone[i] = file.size;
        }
      } catch (err) {
        message = (err as Error).message || FAILED;
      }
      bar.done();
      form.removeAttribute("aria-busy");
      busy = false;
      if (message) return say(form, button, message);
      tickets = got;
      ready = true;
      form.requestSubmit(by);
      // The browser's own checks stopped it (an answer changed meanwhile): no submit event ran.
      ready = false;
    },
    true,
  );
}
