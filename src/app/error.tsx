"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error boundary:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 text-[var(--text-primary)]">
      <div className="saarthi-card w-full max-w-md space-y-4 p-8 text-center">
        <h1 className="font-display text-2xl font-extrabold">
          Page took a hiccup
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          This usually happens right after an app update or brief connection
          drop. Refreshing fixes it right away.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="saarthi-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Reload page
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="saarthi-btn-secondary px-5 py-2.5 text-sm"
          >
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
