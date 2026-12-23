import { agentAnswer, FAILED_MESSAGE, postForm } from "../formPost";

type State = "idle" | "sending" | "sent" | "error";

const FALLBACK_MESSAGE = FAILED_MESSAGE;
const mounted = new WeakSet<HTMLFormElement>();

const slots = (form: HTMLFormElement) => [...form.querySelectorAll<HTMLElement>("[data-form-state]")];

/**
 * Shows the `[data-form-state=<state>]` children of a form and hides the rest. `error` keeps the `idle`
 * fields visible (their values untouched) next to the error slot, so the visitor can fix and resubmit.
 */
function show(form: HTMLFormElement, state: State) {
  const visible = state === "error" ? ["idle", "error"] : [state];
  slots(form).forEach((el) => (el.hidden = !visible.includes(el.getAttribute("data-form-state")!)));
}

/** The authored `error` slot, or a small message element the runtime adds. Themed by the site's `--color-error`. */
function errorSlot(form: HTMLFormElement): HTMLElement {
  const authored = slots(form).find((el) => el.getAttribute("data-form-state") === "error");
  if (authored) return authored;
  const p = document.createElement("p");
  p.setAttribute("data-form-error", "");
  p.style.color = "var(--color-error)";
  p.textContent = FALLBACK_MESSAGE;
  p.hidden = true;
  const submit = form.querySelector<HTMLElement>('[type="submit"], button:not([type])');
  submit ? submit.before(p) : form.append(p);
  return p;
}

/** Shows why: the server's words in the runtime's own message element. An authored error slot keeps the author's. */
function fail(form: HTMLFormElement, message: string) {
  const msg = errorSlot(form);
  if (msg.hasAttribute("data-form-error")) msg.textContent = message;
  show(form, "error");
  msg.hidden = false;
  msg.setAttribute("role", "alert");
  msg.tabIndex = -1;
  msg.focus();
}

const SIGN_IN: Record<string, string> = {
  expired: "That sign-in link has expired or was already used. Enter your email to get a new one.",
  blocked: "This account can't sign in. Contact the business.",
  failed: "We couldn't sign you in. Enter your email to get a new link.",
};

/**
 * A sign-in link that didn't work comes back with `?signin=<why>` (`/api/customer/verify`), or inside `?next=` when a
 * members-only page sent the visitor on to the sign-in page. Said above the sign-in form's button.
 */
function showSignInResult(form: HTMLFormElement) {
  const win = form.ownerDocument.defaultView;
  if (!win || !/\/api\/customer\/magic-link$/.test(form.action)) return;
  const url = new URL(win.location.href);
  const inNext = /[?&]signin=(\w+)/.exec(url.searchParams.get("next") ?? "")?.[1];
  const message = SIGN_IN[url.searchParams.get("signin") ?? inNext ?? ""];
  if (!message) return;
  fail(form, message);
  url.searchParams.delete("signin");
  win.history.replaceState(win.history.state, "", url);
}

/**
 * A `{% form %}` that has `[data-form-state]` children submits with fetch and swaps those states in place. Without JS the
 * native POST still works. Never in the editing canvas (`data-ph-edit`): that document is the dashboard's origin, so a
 * fetch to the form's `action` there would carry the editor's session.
 */
export function mount(el: Element) {
  const form = (el.closest("form") ?? el) as HTMLFormElement;
  if (form.tagName !== "FORM" || form.method.toLowerCase() !== "post" || mounted.has(form)) return;
  mounted.add(form);
  showSignInResult(form);
  let busy = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const answer = agentAnswer(form, e);
    if (busy || form.ownerDocument.documentElement.hasAttribute("data-ph-edit")) return answer?.({ ok: false, message: "The form can't be sent right now." });
    busy = true;
    form.querySelector("[data-form-error]")?.setAttribute("hidden", "");
    show(form, "sending");
    const outcome = await postForm(form);
    if (outcome.ok) {
      show(form, "sent");
      // A worked-out result is read after the send, so its answers stay.
      if (!form.querySelector("[data-calc]")) form.reset();
    } else fail(form, outcome.message);
    busy = false;
    answer?.(outcome);
  });
}
