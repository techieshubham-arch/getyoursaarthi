"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Trash2 } from "lucide-react";

interface BlockItem {
  id: string;
  againstUserId: string;
  againstUser: { id: string; name: string; deletedAt: Date | null };
}

export function SettingsClient({
  user,
  initialBlocks,
}: {
  user: {
    name: string;
    email: string;
    phone: string | null;
    rollNumber: string | null;
    hostel: string | null;
    verificationStatus: string;
  };
  initialBlocks: BlockItem[];
}) {
  const router = useRouter();
  const [blocks, setBlocks] = useState(initialBlocks);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unblock(againstUserId: string) {
    const res = await fetch(
      `/api/moderation/block?againstUserId=${encodeURIComponent(againstUserId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setBlocks((prev) => prev.filter((b) => b.againstUserId !== againstUserId));
    }
  }

  async function deleteAccount() {
    if (confirmText.trim().toUpperCase() !== "DELETE") {
      setError('Type "DELETE" to confirm account deletion.');
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Could not delete account.");
      }
      router.push("/sign-in");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete account.");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="saarthi-card p-6">
        <h2 className="font-display text-lg font-extrabold text-[var(--color-navy)]">
          Account Details
        </h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
          <div>
            <dt className="text-xs font-bold uppercase text-[var(--color-text-muted)]">Name</dt>
            <dd className="font-bold text-[var(--color-navy)]">{user.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-[var(--color-text-muted)]">Email</dt>
            <dd className="font-bold text-[var(--color-navy)]">{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-[var(--color-text-muted)]">Roll Number</dt>
            <dd className="font-bold text-[var(--color-navy)]">{user.rollNumber ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-[var(--color-text-muted)]">Hostel</dt>
            <dd className="font-bold text-[var(--color-navy)]">{user.hostel ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-[var(--color-text-muted)]">Phone</dt>
            <dd className="font-bold text-[var(--color-navy)]">{user.phone ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-[var(--color-text-muted)]">Status</dt>
            <dd className="font-bold text-[var(--color-coral-hover)]">{user.verificationStatus}</dd>
          </div>
        </dl>
      </section>

      <section className="saarthi-card p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-[var(--color-navy)]">
          <Ban className="h-5 w-5 text-[var(--color-text-muted)]" />
          Blocked Students
        </h2>
        {blocks.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            You haven’t blocked anyone.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {blocks.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-2.5 text-sm"
              >
                <span className="font-semibold text-[var(--color-navy)]">
                  {b.againstUser.deletedAt ? "Deleted User" : b.againstUser.name}
                </span>
                <button
                  type="button"
                  onClick={() => unblock(b.againstUserId)}
                  className="text-xs font-bold text-[var(--color-coral-hover)] hover:underline"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="saarthi-card border-[var(--color-danger)]/30 p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-[var(--color-danger)]">
          <Trash2 className="h-5 w-5" />
          Delete Account
        </h2>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          This permanently removes your name, email, phone, roll number, photo,
          and questionnaire answers, and removes you from any active room group.
          Anonymous moderation records are retained for campus safety.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder='Type "DELETE" to confirm'
            className="saarthi-input max-w-xs"
          />
          <button
            type="button"
            disabled={deleting}
            onClick={deleteAccount}
            className="rounded-[var(--radius-btn)] bg-[var(--color-danger)] px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? "Deleting..." : "Delete My Account"}
          </button>
        </div>

        {error && (
          <p className="mt-3 text-sm font-semibold text-[var(--color-danger)]">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
