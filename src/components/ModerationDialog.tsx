"use client";

import { useState } from "react";
import { Ban, Flag, X } from "lucide-react";
import { REPORT_REASONS } from "@/lib/constants";

interface ModerationDialogProps {
  mode?: "live" | "preview";
  targetUserId: string;
  targetName: string;
  onClose: () => void;
  onSuccess: (action: "BLOCK" | "REPORT") => void;
}

export function ModerationDialog({
  mode = "live",
  targetUserId,
  targetName,
  onClose,
  onSuccess,
}: ModerationDialogProps) {
  const [actionMode, setActionMode] = useState<"REPORT" | "BLOCK">("REPORT");
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 250));
        if (actionMode === "BLOCK" || alsoBlock) {
          const key = "getyoursaarthi-mock-blocks";
          const current = JSON.parse(window.localStorage.getItem(key) ?? "[]") as string[];
          window.localStorage.setItem(
            key,
            JSON.stringify(Array.from(new Set([...current, targetUserId])))
          );
        }
        onSuccess(actionMode);
        onClose();
        return;
      }

      if (actionMode === "BLOCK") {
        const res = await fetch("/api/moderation/block", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            againstUserId: targetUserId,
            reason: details.trim() || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not block student.");
        onSuccess("BLOCK");
      } else {
        const combined = details.trim() ? `${reason}: ${details.trim()}` : reason;
        const res = await fetch("/api/moderation/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            againstUserId: targetUserId,
            reason: combined,
            alsoBlock,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not submit report.");
        onSuccess("REPORT");
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121226]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mod-dialog-title"
    >
      <div className="saarthi-card w-full max-w-md p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="mod-dialog-title"
              className="font-display text-lg font-extrabold"
            >
              Safety options for {targetName}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Blocked students never see each other or share a room group.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-subtle)]"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-[var(--surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setActionMode("REPORT")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold transition ${
              actionMode === "REPORT"
                ? "bg-[var(--surface)] text-[var(--danger)] shadow-xs"
                : "text-[var(--text-muted)]"
            }`}
          >
            <Flag className="h-4 w-4" />
            Report
          </button>
          <button
            type="button"
            onClick={() => setActionMode("BLOCK")}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-bold transition ${
              actionMode === "BLOCK"
                ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-muted)]"
            }`}
          >
            <Ban className="h-4 w-4" />
            Block only
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {actionMode === "REPORT" && (
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Reason
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="saarthi-input"
              >
                {REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              {actionMode === "REPORT" ? "Details (optional)" : "Private note (optional)"}
            </label>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={3}
              maxLength={350}
              placeholder="Share context to help our admin team review."
              className="saarthi-input resize-none"
            />
          </div>

          {actionMode === "REPORT" && (
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={alsoBlock}
                onChange={(e) => setAlsoBlock(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--accent-coral)]"
              />
              Also block this student immediately
            </label>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--danger)]"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="saarthi-btn-secondary px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-[var(--radius-btn)] bg-[var(--danger)] px-4 py-2 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {loading
                ? "Submitting..."
                : actionMode === "BLOCK"
                  ? "Block student"
                  : "Submit report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
