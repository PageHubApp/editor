const KEY = "ph_attribution";
const FIRST = "ph_attr_first";
const LAST = "ph_attr_last";
/** The visitor's answer to the site's cookie banner. */
const CONSENT_KEY = "ph-cookie-consent";
const KEEP_MS = 90 * 86400000;
const MAX = 200;
/** Any of these means the visit came from marketing. The app keeps the same list (its utils/attribution/channel.ts). */
export const SIGNAL_KEYS = ["gclid", "gbraid", "wbraid", "fbclid", "msclkid", "ttclid", "utm_source", "utm_medium", "utm_campaign"];
const PARAMS = [...SIGNAL_KEYS, "utm_term", "utm_content"];

type Touch = Record<string, string>;

/**
 * `<html data-ph-ads>`, set by the page: `open` on a site that doesn't ask for consent, `granted` once this visitor's
 * answer allows it. Absent: nothing is kept past the session, and the post says `consent: "denied"`.
 */
const adsAllowed = (doc: Document) => doc.documentElement.getAttribute("data-ph-ads");
const hasSignal = (t: Touch) => SIGNAL_KEYS.some((k) => t[k]);

function kept(store: Storage, key: string): Touch | null {
  try {
    const { v, exp } = JSON.parse(store.getItem(key) ?? "{}");
    return v && exp > Date.now() ? v : null;
  } catch {
    return null;
  }
}

/** Remembers this visit past the session: the first one ever, and the newest that came from marketing. */
function remember(doc: Document, touch: Touch) {
  const store = doc.defaultView!.localStorage;
  if (!adsAllowed(doc)) {
    if (store.getItem(CONSENT_KEY) === "rejected") [FIRST, LAST].forEach((k) => store.removeItem(k));
    return;
  }
  const save = (key: string) => store.setItem(key, JSON.stringify({ v: touch, exp: Date.now() + KEEP_MS }));
  if (!kept(store, FIRST)) save(FIRST);
  if (hasSignal(touch) && kept(store, LAST)?.capturedAt !== touch.capturedAt) save(LAST);
}

/**
 * First page of a session: remember how the visitor arrived (utm_*, ad click ids, landing path, referrer) in
 * sessionStorage, so a form on a later page can say where the lead came from. Later pages never overwrite it.
 */
export function captureAttribution(doc: Document) {
  const win = doc.defaultView;
  if (!win) return;
  try {
    const saved = win.sessionStorage.getItem(KEY);
    if (saved) return remember(doc, JSON.parse(saved));
    const query = new URLSearchParams(win.location.search);
    const found: Touch = {
      landingPath: (win.location.pathname + win.location.search).slice(0, MAX),
      referrer: doc.referrer.slice(0, MAX),
      capturedAt: String(Date.now()),
    };
    for (const name of PARAMS) {
      const value = query.get(name);
      if (value) found[name] = value.slice(0, MAX);
    }
    win.sessionStorage.setItem(KEY, JSON.stringify(found));
    remember(doc, found);
  } catch {
    // Storage blocked (private mode, cookies off): the form still submits, without a source.
  }
}

/**
 * What a form, booking or checkout says about how its sender found the site: the newest visit that came from marketing
 * (else this one), and their first visit ever when it's remembered. Null when nothing was captured.
 */
export function visitTouches(doc: Document): { last: Touch; first: Touch | null } | null {
  try {
    const win = doc.defaultView!;
    const saved = win.sessionStorage.getItem(KEY);
    if (!saved) return null;
    const visit: Touch = JSON.parse(saved);
    const allowed = adsAllowed(doc);
    // The answer may have come after the page loaded.
    remember(doc, visit);
    const last = { ...(allowed && !hasSignal(visit) ? (kept(win.localStorage, LAST) ?? visit) : visit) };
    if (allowed !== "open") last.consent = allowed ? "granted" : "denied";
    const fbp = allowed && /(?:^|; )_fbp=([^;]+)/.exec(doc.cookie)?.[1];
    if (fbp) last.fbp = fbp;
    return { last, first: allowed ? kept(win.localStorage, FIRST) : null };
  } catch {
    return null;
  }
}

function setHidden(form: HTMLFormElement, name: string, value: string) {
  let input = form.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) {
    input = form.ownerDocument.createElement("input");
    input.type = "hidden";
    input.name = name;
    form.append(input);
  }
  input.value = value;
}

/**
 * Capture-phase `submit`: puts the visit in hidden `_ph_attribution` / `_ph_attribution_first` fields of a PageHub form
 * or an appointment booking, for both a native post and the fetch one.
 */
export function attributionSubmit(e: Event) {
  const form = e.target as HTMLFormElement | null;
  if (!form?.matches?.('form[data-form-id],form[action*="/api/site-appointments/"][method="post"]')) return;
  const touches = visitTouches(form.ownerDocument);
  if (!touches) return;
  setHidden(form, "_ph_attribution", JSON.stringify(touches.last));
  if (touches.first) setHidden(form, "_ph_attribution_first", JSON.stringify(touches.first));
}
