"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Flag,
  Lock,
  LogOut,
  Phone,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { MatchRing } from "@/components/MatchRing";
import { ModerationDialog } from "@/components/ModerationDialog";
import { MOCK_STUDENTS } from "@/lib/mock-data";
import { readDemoUser } from "@/lib/mock-store";

export interface GroupViewMember {
  userId: string;
  name: string;
  phone: string | null;
  photoUrl: string | null;
  course: string | null;
  year: string | null;
  isMe: boolean;
}

export interface GroupViewData {
  id: string;
  status: "OPEN" | "FULL";
  hostel: string;
  memberCount: number;
  lowestScore: number | null;
  pairs: { a: string; b: string; score: number }[];
  members: GroupViewMember[];
}

interface GroupViewProps {
  mode: "live" | "preview";
  initialGroup: GroupViewData | null;
}

const PREVIEW_GROUP_KEY = "getyoursaarthi-mock-group-size";

function buildPreviewGroup(count: 1 | 2 | 3): GroupViewData {
  const demo = readDemoUser();
  const me: GroupViewMember = {
    userId: "me",
    name: demo?.name || "Aarav Sharma",
    phone: demo?.phone || "9876543210",
    photoUrl: demo?.photoUrl || null,
    course: "BTech",
    year: "2nd",
    isMe: true,
  };

  const rohan = MOCK_STUDENTS[0];
  const kabir = MOCK_STUDENTS[1];

  const members: GroupViewMember[] = [me];
  if (count >= 2) {
    members.push({
      userId: rohan.id,
      name: rohan.name,
      phone: rohan.phone,
      photoUrl: null,
      course: "BTech",
      year: "2nd",
      isMe: false,
    });
  }
  if (count >= 3) {
    members.push({
      userId: kabir.id,
      name: kabir.name,
      phone: kabir.phone,
      photoUrl: null,
      course: "BCA",
      year: "2nd",
      isMe: false,
    });
  }

  const pairs: { a: string; b: string; score: number }[] = [];
  if (count >= 2) pairs.push({ a: me.name, b: rohan.name, score: 92 });
  if (count >= 3) {
    pairs.push({ a: me.name, b: kabir.name, score: 84 });
    pairs.push({ a: rohan.name, b: kabir.name, score: 81 });
  }

  return {
    id: "preview-group",
    status: count === 3 ? "FULL" : "OPEN",
    hostel: demo?.hostel || "Neelkanth",
    memberCount: count,
    lowestScore: pairs.length > 0 ? Math.min(...pairs.map((p) => p.score)) : null,
    pairs,
    members,
  };
}

export function GroupView({ mode, initialGroup }: GroupViewProps) {
  const router = useRouter();
  const [group, setGroup] = useState<GroupViewData | null>(initialGroup);
  const [previewCount, setPreviewCount] = useState<1 | 2 | 3>(2);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [modTarget, setModTarget] = useState<{ id: string; name: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "preview") return;
    let count: 1 | 2 | 3 = 2;
    try {
      const saved = Number(window.localStorage.getItem(PREVIEW_GROUP_KEY));
      if (saved === 1 || saved === 2 || saved === 3) count = saved;
    } catch {
      // ignore
    }
    setPreviewCount(count);
    setGroup(buildPreviewGroup(count));
  }, [mode]);

  function setDemoSize(next: 1 | 2 | 3) {
    setPreviewCount(next);
    setGroup(buildPreviewGroup(next));
    setConfirmLeave(false);
    setNotice(null);
    try {
      window.localStorage.setItem(PREVIEW_GROUP_KEY, String(next));
    } catch {
      // ignore
    }
  }

  async function handleLeave() {
    setLeaving(true);
    setError(null);
    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 250));
        const next: 1 | 2 | 3 = previewCount === 3 ? 2 : 1;
        setDemoSize(next);
        setNotice(
          next === 2
            ? "You left the 3/3 room — in live mode, the remaining pair reappears on the feed."
            : "Pair dissolved back to solo (1/3)."
        );
        return;
      }

      const res = await fetch("/api/groups/leave", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not leave group.");
      router.push("/feed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not leave group.");
    } finally {
      setLeaving(false);
    }
  }

  const memberCount = (group ? Math.min(3, Math.max(1, group.memberCount)) : 1) as
    | 1
    | 2
    | 3;
  const isFull = memberCount === 3;
  const slots = [0, 1, 2];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
              isFull
                ? "bg-[var(--success-soft)] text-[var(--success)]"
                : "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            {memberCount}/3 Beds Filled · {isFull ? "Full Room" : "Open Spot"}
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
            My Room Group
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {group?.hostel ?? "Your hostel"} —{" "}
            {isFull
              ? "Your room is full and removed from the feed."
              : memberCount === 2
                ? "Find one more student to complete your 3-person room."
                : "Match with someone to fill your second bed."}
          </p>
        </div>

        {group?.lowestScore !== null && group?.lowestScore !== undefined && (
          <MatchRing score={group.lowestScore} size={74} label="min" />
        )}
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl bg-[var(--success-soft)] px-4 py-3 text-sm font-semibold text-[var(--success)]"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {/* 3 Room Slots */}
      <div className="space-y-4">
          {/* 3 Room Slots */}
          <div className="grid gap-3 md:grid-cols-3">
            {slots.map((idx) => {
              const member = group?.members[idx];
              if (!member) {
                return (
                  <Link
                    key={`empty-${idx}`}
                    href="/feed"
                    className="flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-4 transition hover:border-[var(--accent-coral)] hover:bg-[var(--accent-coral-soft)]/30"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                        <UserPlus className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-display text-sm font-extrabold">
                          Bed {idx + 1} · Open
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Tap to find a compatible roommate
                        </p>
                      </div>
                    </div>
                    <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
                  </Link>
                );
              }

              return (
                <article
                  key={member.userId}
                  className="saarthi-card flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={member.name} photoUrl={member.photoUrl} size="md" />
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-extrabold">
                        {member.name}{" "}
                        {member.isMe && (
                          <span className="text-xs font-bold text-[var(--accent-coral)]">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Bed {idx + 1} · {member.course ?? "Student"}{" "}
                        {member.year ? `· ${member.year} yr` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--success-soft)] px-3 py-1.5 text-xs font-bold tabular-nums text-[var(--success)]">
                      <Phone className="h-3.5 w-3.5" />
                      {member.phone ?? "Locked"}
                    </span>
                    {!member.isMe && (
                      <button
                        type="button"
                        onClick={() =>
                          setModTarget({ id: member.userId, name: member.name })
                        }
                        aria-label={`Report or block ${member.name}`}
                        className="rounded-xl p-2 text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
                      >
                        <Flag className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pairwise score breakdown */}
          {group && group.pairs.length > 0 && (
            <div className="saarthi-card p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Pair scores (group % = lowest)
                </p>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  <Lock className="h-3 w-3 text-[var(--accent-amber)]" />
                  Phones unlocked for confirmed members
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {group.pairs.map((p) => (
                  <span
                    key={`${p.a}-${p.b}`}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold tabular-nums"
                  >
                    {p.a.split(" ")[0]} & {p.b.split(" ")[0]}:{" "}
                    <span className="text-[var(--accent-coral)]">{p.score}%</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Leave group control */}
          {group && memberCount >= 2 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {!confirmLeave ? (
                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
                >
                  <LogOut className="h-4 w-4" /> Leave room group
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[var(--danger)]">
                    {memberCount === 3
                      ? "Group reopens on the feed with 1 free spot."
                      : "Leaving dissolves the pair back to solo."}
                  </span>
                  <button
                    type="button"
                    disabled={leaving}
                    onClick={handleLeave}
                    className="rounded-xl bg-[var(--danger)] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    {leaving ? "Leaving..." : "Confirm"}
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

              <Link
                href="/requests"
                className="saarthi-btn-secondary px-4 py-2 text-xs"
              >
                View pending requests
              </Link>
            </div>
          )}
      </div>

      {/* Preview Controls to test 1/3, 2/3, 3/3 group states */}
      {mode === "preview" && (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/70 p-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
            Preview Controls — Test group states
          </p>
          <div className="mt-2.5 flex flex-wrap justify-center gap-2">
            {([1, 2, 3] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDemoSize(n)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  previewCount === n
                    ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                    : "border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)]"
                }`}
              >
                {n}/3 {n === 1 ? "Solo" : n === 2 ? "Pair" : "Full room"}
              </button>
            ))}
          </div>
        </div>
      )}

      {modTarget && (
        <ModerationDialog
          mode={mode}
          targetUserId={modTarget.id}
          targetName={modTarget.name}
          onClose={() => setModTarget(null)}
          onSuccess={() => router.refresh()}
        />
      )}
    </div>
  );
}
