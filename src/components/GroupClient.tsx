"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, LogOut, Phone, Sparkles, Users } from "lucide-react";
import { Avatar } from "./Avatar";
import { ScoreBadge } from "./ScoreBadge";
import { ModerationDialog } from "./ModerationDialog";

export interface GroupDTO {
  id: string;
  status: "OPEN" | "FULL";
  hostel: string;
  memberCount: number;
  lowestScore: number | null;
  pairs: { a: string; b: string; score: number }[];
  members: {
    userId: string;
    name: string;
    phone: string | null;
    photoUrl: string | null;
    course: string | null;
    year: string | null;
    isMe: boolean;
  }[];
}

export function GroupClient({ group }: { group: GroupDTO }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [modTarget, setModTarget] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleLeave() {
    setLeaving(true);
    setError(null);
    try {
      const res = await fetch("/api/groups/leave", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not leave group.");
      router.push("/feed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not leave group.");
      setLeaving(false);
    }
  }

  const isFull = group.status === "FULL" || group.memberCount >= 3;

  return (
    <div className="space-y-6">
      <div className="saarthi-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                isFull
                  ? "bg-[var(--color-success-soft)] text-[var(--color-success)]"
                  : "bg-[var(--color-sky-soft)] text-[#1d6fa3]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {group.memberCount}/3 Members · {isFull ? "Full Room" : "Looking for 3rd"}
            </span>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-[var(--color-navy)]">
              {group.hostel} Room Group
            </h1>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              {isFull
                ? "Your room is complete and removed from the feed. Reach out to coordinate room allotment!"
                : "Your group is live in the feed so solo students can request to join, or you can invite one."}
            </p>
          </div>

          {group.lowestScore !== null && (
            <ScoreBadge score={group.lowestScore} label="lowest pair" />
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {group.members.map((m) => (
            <div
              key={m.userId}
              className="flex flex-col justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-cream)] p-4"
            >
              <div>
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} photoUrl={m.photoUrl} size="md" />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate font-display text-base font-extrabold text-[var(--color-navy)]">
                      {m.name} {m.isMe && <span className="text-xs text-[var(--color-coral)]">(You)</span>}
                    </p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {m.course ?? "Student"} {m.year ? `· ${m.year} yr` : ""}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[var(--color-success)] border border-[var(--color-border)]">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>{m.phone ?? "No phone saved"}</span>
                </div>
              </div>

              {!m.isMe && (
                <div className="mt-3 flex items-center justify-between text-xs">
                  <Link
                    href={`/profile/${m.userId}`}
                    className="font-bold text-[var(--color-navy)] hover:underline"
                  >
                    View profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => setModTarget({ id: m.userId, name: m.name })}
                    className="inline-flex items-center gap-1 font-bold text-[var(--color-danger)] hover:underline"
                  >
                    <Flag className="h-3 w-3" /> Report
                  </button>
                </div>
              )}
            </div>
          ))}

          {!isFull && (
            <Link
              href="/feed"
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--color-border-strong)] bg-white p-6 text-center transition hover:border-[var(--color-coral)] hover:bg-[var(--color-coral-soft)]/30"
            >
              <Sparkles className="h-7 w-7 text-[var(--color-coral)]" />
              <p className="mt-2 font-display text-sm font-extrabold text-[var(--color-navy)]">
                Find your 3rd roommate
              </p>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                Browse solo matches
              </p>
            </Link>
          )}
        </div>

        {group.pairs.length > 0 && (
          <div className="mt-6 rounded-2xl bg-[var(--color-surface-muted)] p-4">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
              Pairwise Compatibility Scores
            </h2>
            <div className="mt-2 flex flex-wrap gap-3">
              {group.pairs.map((p) => (
                <div
                  key={`${p.a}-${p.b}`}
                  className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[var(--color-navy)] border border-[var(--color-border)]"
                >
                  {p.a.split(" ")[0]} & {p.b.split(" ")[0]}:{" "}
                  <span className="text-[var(--color-coral-hover)]">{p.score}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-xl bg-[var(--color-danger-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--color-danger)]">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-5">
          {!confirmLeave ? (
            <button
              type="button"
              onClick={() => setConfirmLeave(true)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
            >
              <LogOut className="h-4 w-4" /> Leave room group
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--color-navy)]">
                {group.memberCount === 3
                  ? "The group will reopen (2/3) on the feed."
                  : "Leaving dissolves this pair back to solo."}
              </span>
              <button
                type="button"
                disabled={leaving}
                onClick={handleLeave}
                className="rounded-xl bg-[var(--color-danger)] px-3.5 py-1.5 text-xs font-bold text-white"
              >
                {leaving ? "Leaving..." : "Confirm Leave"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmLeave(false)}
                className="saarthi-btn-secondary px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
            </div>
          )}

          {!isFull && (
            <Link href="/feed" className="saarthi-btn-primary px-5 py-2.5 text-xs">
              Browse Solo Matches
            </Link>
          )}
        </div>
      </div>

      {modTarget && (
        <ModerationDialog
          targetUserId={modTarget.id}
          targetName={modTarget.name}
          onClose={() => setModTarget(null)}
          onSuccess={() => router.refresh()}
        />
      )}
    </div>
  );
}
