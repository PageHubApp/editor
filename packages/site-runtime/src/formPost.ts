/**
 * The one way a PageHub form is sent with fetch: the `[data-form-state]` path (`chunks/form.ts`) and an agent's submit
 * (`chunks/agent.ts`) both post here, so an agent's message reaches the endpoint exactly as a visitor's does: the same
 * `action`, the same fields (the capture-phase `_ph_t` / `_ph_attribution` stamps included, because the post runs from
 * the form's own `submit` event), the same JSON answer.
 */

/** What a submit came to: `message` is the server's own words on a refusal. */
export interface FormOutcome {
  ok: boolean;
  message: string;
  field?: string;
}

export const SENT_MESSAGE = "Sent.";
export const FAILED_MESSAGE = "Your message wasn't sent. Check your connection and try again.";

export async function postForm(form: HTMLFormElement): Promise<FormOutcome> {
  try {
    const res = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
    const body = (await res.json?.().catch(() => null)) as { error?: unknown; field?: unknown } | null;
    if (res.ok) return { ok: true, message: SENT_MESSAGE };
    return {
      ok: false,
      message: typeof body?.error === "string" && body.error ? body.error : FAILED_MESSAGE,
      ...(typeof body?.field === "string" && body.field ? { field: body.field } : {}),
    };
  } catch {
    return { ok: false, message: FAILED_MESSAGE };
  }
}

type Answer = (outcome: FormOutcome) => void;
const pending = new WeakMap<HTMLFormElement, Answer>();

/** A registered tool is about to `requestSubmit()` this form: the submit listener answers the returned promise. */
export function expectAgentSubmit(form: HTMLFormElement): Promise<FormOutcome> {
  return new Promise((resolve) => pending.set(form, resolve));
}

/** Inside a `submit` listener: this submit is an agent's, not the visitor's. */
export const isAgentSubmit = (form: HTMLFormElement, e: Event): boolean => pending.has(form) || !!(e as Event & { agentInvoked?: boolean }).agentInvoked;

/** After `requestSubmit()`: drops an answer no submit listener took, and says whether there was one (nothing was sent). */
export function cancelAgentSubmit(form: HTMLFormElement): boolean {
  return pending.delete(form);
}

/**
 * Inside a form's `submit` listener: the function that answers the agent when this submit is an agent's, else null.
 * An agent's submit is one a registered tool started (`expectAgentSubmit`) or a declarative one the browser started
 * (`SubmitEvent.agentInvoked`, answered through `respondWith`, which needs the default prevented first).
 */
export function agentAnswer(form: HTMLFormElement, e: Event): Answer | null {
  const own = pending.get(form);
  if (own) {
    pending.delete(form);
    return own;
  }
  const se = e as Event & { agentInvoked?: boolean; respondWith?: (p: Promise<unknown>) => void };
  if (!se.agentInvoked || typeof se.respondWith !== "function") return null;
  e.preventDefault();
  let answer!: Answer;
  se.respondWith(new Promise<FormOutcome>((resolve) => (answer = resolve)));
  return answer;
}
