/**
 * InlineError — a failed load, in place, with a Retry. `banner` is the canvas's floating render-error
 * strip (solid, over the page); `panel` is the quiet row a panel shows above or instead of its content.
 * A click shows "Retrying…" (disabled) for at least RETRY_MIN_MS and while `pending`, so a retry that fails
 * again at once still reads as tried instead of a dead button.
 */
import { useEffect, useState } from "react";

import { Spinner } from "./Spinner";

const RETRY_MIN_MS = 600;

export function InlineError({ message, onRetry, pending = false, variant = "panel", className = "" }: { message: string; onRetry?: () => void; pending?: boolean; variant?: "banner" | "panel"; className?: string }) {
  const [retriedAt, setRetriedAt] = useState(0);
  useEffect(() => {
    if (!retriedAt || pending) return;
    const t = setTimeout(() => setRetriedAt(0), Math.max(0, RETRY_MIN_MS - (Date.now() - retriedAt)));
    return () => clearTimeout(t);
  }, [retriedAt, pending]);
  const retrying = retriedAt > 0;
  const tone = variant === "banner" ? "bg-error text-error-content rounded-md px-3 py-2 text-xs shadow-lg" : "bg-error/10 text-error px-4 py-2 text-xs";
  return (
    <div role="alert" data-inline-error="" className={`flex items-center gap-3 ${tone} ${className}`}>
      <span className="min-w-0 flex-1 break-words">{message}</span>
      {onRetry && (
        <button
          type="button"
          data-retry=""
          disabled={retrying}
          aria-busy={retrying}
          onClick={() => {
            setRetriedAt(Date.now());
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
