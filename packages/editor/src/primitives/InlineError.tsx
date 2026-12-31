/**
 * InlineError — a failed load, in place, with a Retry. `banner` is the canvas's floating render-error
 * strip (solid, over the page); `panel` is the quiet row a panel shows above or instead of its content.
 * A click shows "Retrying…" (disabled) for at least RETRY_MIN_MS and while `pending`, so a retry that fails
 * again at once still reads as tried instead of a dead button, and the row then says the retry didn't work.
 * Several callers swap the row for a loading state while they retry, so the press is remembered by message
 * for REMEMBER_MS and a row that mounts again carries on from it.
 */
import { useEffect, useState } from "react";

import { Spinner } from "./Spinner";

const RETRY_MIN_MS = 600;
const REMEMBER_MS = 60_000;
/** When Retry was last pressed for each message. */
const pressed = new Map<string, number>();

export function InlineError({ message, onRetry, pending = false, variant = "panel", className = "" }: { message: string; onRetry?: () => void; pending?: boolean; variant?: "banner" | "panel"; className?: string }) {
  const [retriedAt, setRetriedAt] = useState(() => {
    const at = pressed.get(message) ?? 0;
    return Date.now() - at < REMEMBER_MS ? at : 0;
  });
  const [failedAgain, setFailedAgain] = useState(false);
  useEffect(() => {
    if (!retriedAt || pending) return;
    const t = setTimeout(() => {
      setRetriedAt(0);
      setFailedAgain(true);
    }, Math.max(0, RETRY_MIN_MS - (Date.now() - retriedAt)));
    return () => clearTimeout(t);
  }, [retriedAt, pending]);
  const retrying = retriedAt > 0;
  const tone = variant === "banner" ? "bg-error text-error-content rounded-md px-3 py-2 text-xs shadow-lg" : "bg-error/10 text-error px-4 py-2 text-xs";
  return (
    <div role="alert" data-inline-error="" className={`flex items-center gap-3 ${tone} ${className}`}>
      <span className="min-w-0 flex-1 break-words">
        {message}
        {failedAgain && !retrying && <span data-retry-failed=""> Tried again, still not working.</span>}
      </span>
      {onRetry && (
        <button
          type="button"
          data-retry=""
          disabled={retrying}
          aria-busy={retrying}
          onClick={() => {
            const at = Date.now();
            pressed.set(message, at);
            setRetriedAt(at);
            onRetry();
          }}
          className="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded border border-current px-2 py-0.5 font-sans font-medium hover:bg-black/10 disabled:cursor-default disabled:opacity-70 disabled:hover:bg-transparent"
        >
          {retrying && <Spinner className="size-3" />}
          {retrying ? "Retrying…" : "Retry"}
        </button>
      )}
    </div>
  );
}
