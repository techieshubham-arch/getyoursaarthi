"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Flag, Lock, Phone, Send, Users } from "lucide-react";
import Link from "next/link";
import { Avatar } from "./Avatar";
import { ScoreBadge } from "./ScoreBadge";
import { ModerationDialog } from "./ModerationDialog";

interface ProfileDetailProps {
  profile: {
    id: string;
    name: string;
    photoUrl: string | null;
    hostel: string | null;
    phone: string | null;
    inSameGroup: boolean;
    groupStatus: { groupId: string; status: string; memberCount: number } | null;
    answers: {
      sleepNormal: { label: string };
      cleaning: { label: string };
      lightNoise: { label: string };
      visitors: { label: string };
      food: { label: string };
      sleepExam: { label: string };
      studyHabit: { label: string };
      year: { label: string };
      course: { label: string };
      goal: { label: string };
      interests: { value: string; label: string }[];
      outings: { label: string };
    } | null;
    match: {
      score: number;
      sharedTags: string[];
      passesBothDealbreakers: boolean;
      isCloseMatchForYou: boolean;
    } | null;
  };
  viewerInOpenGroup: boolean;
}

export function ProfileDetailClient({
  profile,
  viewerInOpenGroup,
}: ProfileDetailProps) {
  const router = useRouter();
  const [showMod, setShowMod] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSend() {
    setSending(true);
    setError(null);
    setStatusMsg(null);
    try {
      const isGroupTarget = profile.groupStatus?.status === "OPEN";
      const kind = isGroupTarget
        ? "SOLO_TO_GROUP"
        : viewerInOpenGroup
          ? "GROUP_TO_SOLO"
          : "SOLO_TO_SOLO";

      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isGroupTarget
            ? { kind, targetGroupId: profile.groupStatus!.groupId }
            : { kind, targetUserId: profile.id }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send request.");
      setStatusMsg("Request sent successfully!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send request.");
    } finally {
      setSending(false);
    }
  }

  const infoRows = profile.answers
    ? [
        ["Sleep (normal days)", profile.answers.sleepNormal.label],
        ["Cleaning", profile.answers.cleaning.label],
        ["Light & noise at night", profile.answers.lightNoise.label],
        ["Visitors", profile.answers.visitors.label],
        ["Food", profile.answers.food.label],
        ["Exam-day sleep", profile.answers.sleepExam.label],
        ["Study habit", profile.answers.studyHabit.label],
        ["Year", profile.answers.year.label],
        ["Course", profile.answers.course.label],
        ["Goal after college", profile.answers.goal.label],
        ["Outings", profile.answers.outings.label],
      ]
    : [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        href="/feed"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--color-text-muted)] hover:text-[var(--color-navy)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to matches
      </Link>

      <div className="saarthi-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={profile.name} photoUrl={profile.photoUrl} size="lg" />
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[var(--color-navy)]">
                {profile.name}
              </h1>
              <p className="text-sm font-medium text-[var(--color-text-muted)]">
                {profile.hostel}
                {profile.answers
                  ? ` · ${profile.answers.course.label} · ${profile.answers.year.label} year`
                  : ""}
              </p>
              {profile.groupStatus && (
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-xs font-bold text-[#1d6fa3]">
                  <Users className="h-3 w-3" />
                  In a {profile.groupStatus.memberCount}/3 group
                </span>
              )}
            </div>
          </div>

          {profile.match && <ScoreBadge score={profile.match.score} label="match" />}
        </div>

        {/* Contact status */}
        <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4">
          {profile.inSameGroup && profile.phone ? (
            <div className="flex items-center gap-2.5 text-sm font-bold text-[var(--color-success)]">
              <Phone className="h-4 w-4" />
              Phone number unlocked: {profile.phone}
            </div>
          ) : (
            <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--color-text-muted)]">
              <Lock className="h-4 w-4 text-[var(--color-coral)]" />
              Phone number is revealed only after all required acceptances.
            </div>
          )}
        </div>

        {statusMsg && (
          <p className="mt-4 rounded-xl bg-[var(--color-success-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--color-success)]">
            {statusMsg}
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-xl bg-[var(--color-danger-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--color-danger)]">
            {error}
          </p>
        )}

        {/* Lifestyle grid (smoking, drinking, religion strictly absent) */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {infoRows.map(([label, val]) => (
            <div
              key={label}
              className="rounded-xl border border-[var(--color-border)] bg-white p-3.5"
            >
              <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
                {label}
              </p>
              <p className="mt-0.5 text-sm font-bold text-[var(--color-navy)]">{val}</p>
            </div>
          ))}
        </div>

        {profile.answers && profile.answers.interests.length > 0 && (
          <div className="mt-5">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
              Interests
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {profile.answers.interests.map((item) => (
                <span
                  key={item.value}
                  className="rounded-full bg-[var(--color-coral-soft)] px-3 py-1 text-xs font-bold text-[var(--color-coral-hover)]"
                >
                  {item.label}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-5">
          <button
            type="button"
            onClick={() => setShowMod(true)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
          >
            <Flag className="h-3.5 w-3.5" /> Block or report
          </button>

          {!profile.inSameGroup && profile.match?.passesBothDealbreakers && (
            <button
              type="button"
              disabled={sending}
              onClick={handleSend}
              className="saarthi-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {sending
                ? "Sending..."
                : profile.groupStatus?.status === "OPEN"
                  ? "Request to Join Group"
                  : viewerInOpenGroup
                    ? "Invite to My Group"
                    : "Send Roommate Request"}
            </button>
          )}
        </div>
      </div>

      {showMod && (
        <ModerationDialog
          targetUserId={profile.id}
          targetName={profile.name}
          onClose={() => setShowMod(false)}
          onSuccess={() => {
            router.push("/feed");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
