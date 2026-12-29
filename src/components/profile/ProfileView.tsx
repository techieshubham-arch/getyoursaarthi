"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  Lock,
  Phone,
  Send,
  Users,
} from "lucide-react";
import {
  QUESTION_BY_KEY,
  sanitizePublicSetA,
  type ProfileAnswers,
  type QuestionKey,
} from "@/lib/questionnaire";
import { DEFAULT_DEMO_VIEWER, getMockStudentById } from "@/lib/mock-data";
import { computePairMatch } from "@/lib/matching";
import { readSavedProfile } from "@/lib/mock-store";
import { Avatar } from "@/components/Avatar";
import { MatchRing } from "@/components/MatchRing";
import { ModerationDialog } from "@/components/ModerationDialog";

export interface CategoryScore {
  label: string;
  percent: number;
  hint: string;
}

export interface ProfileViewData {
  id: string;
  name: string;
  photoUrl: string | null;
  hostel: string | null;
  phone: string | null; // null unless confirmed in same group
  inSameGroup: boolean;
  groupStatus: { groupId: string; status: string; memberCount: number } | null;
  answers: ReturnType<typeof sanitizePublicSetA> | null;
  match: {
    score: number;
    sharedTags: string[];
    passesBothDealbreakers: boolean;
    isCloseMatchForYou: boolean;
  } | null;
  categories: CategoryScore[];
}

function scoreSinglePair(
  a: ProfileAnswers,
  b: ProfileAnswers,
  keys: QuestionKey[]
): number {
  let earned = 0;
  let possible = 0;

  for (const key of keys) {
    const q = QUESTION_BY_KEY[key];
    if (q.isMultiInterests) {
      if (!a.setA.interests.length || !b.setA.interests.length) continue;
      const sA = new Set(a.setA.interests);
      const sB = new Set(b.setA.interests);
      let shared = 0;
      for (const item of sA) if (sB.has(item)) shared += 1;
      const union = sA.size + sB.size - shared;
      if (union > 0) {
        possible += q.weight;
        earned += q.weight * (shared / union);
      }
      continue;
    }

    const k = key as Exclude<QuestionKey, "interests">;
    possible += q.weight;
    if (a.setA[k] === b.setA[k]) {
      earned += q.weight;
    } else if (q.ordered) {
      const iA = q.options.findIndex((o) => o.value === a.setA[k]);
      const iB = q.options.findIndex((o) => o.value === b.setA[k]);
      if (iA >= 0 && iB >= 0 && Math.abs(iA - iB) === 1) {
        earned += q.weight * 0.5;
      }
    }
  }

  return possible > 0 ? Math.round((earned / possible) * 100) : 100;
}

/**
 * Safe category breakdown strictly EXCLUDING smoking, drinking, and religion.
 */
export function buildSafeCategoryBreakdown(
  viewer: ProfileAnswers,
  candidate: ProfileAnswers
): CategoryScore[] {
  return [
    {
      label: "Sleep & night vibe",
      percent: scoreSinglePair(viewer, candidate, ["sleepNormal", "lightNoise", "sleepExam"]),
      hint: "Normal sleep, light & noise, exam schedule",
    },
    {
      label: "Cleanliness & visitors",
      percent: scoreSinglePair(viewer, candidate, ["cleaning", "visitors"]),
      hint: "Room cleaning & friends coming over",
    },
    {
      label: "Study & food",
      percent: scoreSinglePair(viewer, candidate, ["food", "studyHabit", "goal"]),
      hint: "Daily study routine, food & college goal",
    },
    {
      label: "Campus & interests",
      percent: scoreSinglePair(viewer, candidate, ["year", "course", "interests", "outings"]),
      hint: "Year, course, shared hobbies & outings",
    },
  ];
}

interface ProfileViewProps {
  mode: "live" | "preview";
  studentId: string;
  initialProfile?: ProfileViewData;
  viewerInOpenGroup?: boolean;
}

export function ProfileView({
  mode,
  studentId,
  initialProfile,
  viewerInOpenGroup = false,
}: ProfileViewProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileViewData | null>(initialProfile ?? null);
  const [loading, setLoading] = useState(mode === "preview");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [showMod, setShowMod] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "preview") return;

    const student = getMockStudentById(studentId);
    if (!student) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const viewerAnswers = readSavedProfile() ?? DEFAULT_DEMO_VIEWER;
    const match = computePairMatch(viewerAnswers, student.answers);
    const categories = buildSafeCategoryBreakdown(viewerAnswers, student.answers);

    // Check if viewer already sent a request in preview mode
    try {
      const sentList = JSON.parse(
        window.localStorage.getItem("getyoursaarthi-mock-sent-requests") ?? "[]"
      ) as string[];
      if (sentList.includes(student.id)) setSent(true);
    } catch {
      // ignore
    }

    setProfile({
      id: student.id,
      name: student.name,
      photoUrl: student.photoUrl,
      hostel: student.hostel,
      phone: null, // Always locked until all required members accept
      inSameGroup: false,
      groupStatus: null,
      answers: sanitizePublicSetA(student.answers.setA),
      match: {
        score: match.score,
        sharedTags: match.sharedTags,
        passesBothDealbreakers: match.passesBothDealbreakers,
        isCloseMatchForYou: match.isCloseMatchForA,
      },
      categories,
    });
    setLoading(false);
  }, [mode, studentId]);

  async function handleSendRequest() {
    if (!profile) return;
    setSending(true);
    setError(null);
    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 320));
        const key = "getyoursaarthi-mock-sent-requests";
        const current = JSON.parse(window.localStorage.getItem(key) ?? "[]") as string[];
        const next = Array.from(new Set([...current, profile.id]));
        window.localStorage.setItem(key, JSON.stringify(next));
        setSent(true);
        return;
      }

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
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send request.");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="saarthi-card animate-pulse p-8">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-[var(--surface-subtle)]" />
            <div className="space-y-2">
              <div className="h-6 w-40 rounded bg-[var(--surface-subtle)]" />
              <div className="h-4 w-28 rounded bg-[var(--surface-subtle)]" />
            </div>
          </div>
          <div className="mt-6 h-32 w-full rounded-2xl bg-[var(--surface-subtle)]" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="saarthi-card mx-auto max-w-xl p-10 text-center">
        <h1 className="font-display text-2xl font-extrabold">Profile not found</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          This student may have moved groups, blocked contact, or deleted their account.
        </p>
        <Link href="/feed" className="saarthi-btn-primary mt-5 inline-block px-5 py-2.5 text-sm">
          Back to matches
        </Link>
      </div>
    );
  }

  const lifestyleRows = profile.answers
    ? [
        ["Sleep (normal days)", profile.answers.sleepNormal.label],
        ["Cleaning", profile.answers.cleaning.label],
        ["Light & noise at night", profile.answers.lightNoise.label],
        ["Visitors in room", profile.answers.visitors.label],
        ["Food preference", profile.answers.food.label],
        ["Exam-day sleep", profile.answers.sleepExam.label],
        ["Study habit", profile.answers.studyHabit.label],
        ["Goal after college", profile.answers.goal.label],
        ["Outings", profile.answers.outings.label],
      ]
    : [];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        href="/feed"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to matches
      </Link>

      <section className="saarthi-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={profile.name} photoUrl={profile.photoUrl} size="lg" />
            <div>
              <h1 className="font-display text-2xl font-extrabold">
                {profile.name}
              </h1>
              <p className="text-sm font-medium text-[var(--text-muted)]">
                {profile.hostel}
                {profile.answers
                  ? ` · ${profile.answers.course.label} · ${profile.answers.year.label} year`
                  : ""}
              </p>
              {profile.groupStatus && (
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-xs font-bold text-[#1d6fa3] dark:text-[#7cc4f5]">
                  <Users className="h-3 w-3" />
                  In a {profile.groupStatus.memberCount}/3 group
                </span>
              )}
            </div>
          </div>

          {profile.match && <MatchRing score={profile.match.score} size={74} label="match" />}
        </div>

        {/* Phone visibility banner */}
        <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5">
          {profile.inSameGroup && profile.phone ? (
            <p className="flex items-center gap-2 text-sm font-bold text-[var(--success)]">
              <Phone className="h-4 w-4" />
              Phone unlocked: <span className="tabular-nums">{profile.phone}</span>
            </p>
          ) : (
            <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <Lock className="h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
              Phone number stays hidden until all required members accept.
            </p>
          )}
        </div>

        {/* Category Compatibility Breakdown */}
        {profile.categories.length > 0 && (
          <div className="mt-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">
                Compatibility breakdown
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-purple-soft)] px-2.5 py-1 text-[11px] font-bold text-[#7e57c2] dark:text-[#c4b5fd]">
                <Lock className="h-3 w-3" />
                Private habits factored silently
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {profile.categories.map((cat) => (
                <div
                  key={cat.label}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold">{cat.label}</p>
                    <span className="font-display text-sm font-extrabold tabular-nums text-[var(--accent-coral)]">
                      {cat.percent}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${cat.percent}%` }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                      className="h-full rounded-full"
                      style={{
                        backgroundColor:
                          cat.percent >= 80
                            ? "var(--success)"
                            : cat.percent >= 60
                              ? "var(--accent-amber)"
                              : "var(--accent-coral)",
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                    {cat.hint}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Safe lifestyle details (never smoking, drinking, or religion) */}
        <div className="mt-6">
          <h2 className="font-display text-lg font-extrabold">Daily habits</h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {lifestyleRows.map(([label, val]) => (
              <div
                key={label}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  {label}
                </p>
                <p className="mt-0.5 text-sm font-bold">{val}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Interests */}
        {profile.answers && profile.answers.interests.length > 0 && (
          <div className="mt-5">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Interests
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {profile.answers.interests.map((item) => (
                <span
                  key={item.value}
                  className="rounded-full bg-[var(--accent-coral-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-coral)]"
                >
                  {item.label}
                </span>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-[var(--danger-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--danger)]"
          >
            {error}
          </p>
        )}

        {/* Footer actions */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
          <button
            type="button"
            onClick={() => setShowMod(true)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
          >
            <Flag className="h-3.5 w-3.5" /> Block or report
          </button>

          {sent ? (
            <Link
              href="/requests"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--success-soft)] px-5 py-2.5 text-sm font-bold text-[var(--success)]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Request sent · View
            </Link>
          ) : !profile.inSameGroup && profile.match?.passesBothDealbreakers ? (
            <button
              type="button"
              disabled={sending}
              onClick={handleSendRequest}
              className="saarthi-btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {sending ? "Sending..." : "Send request"}
            </button>
          ) : null}
        </div>
      </section>

      {showMod && (
        <ModerationDialog
          mode={mode}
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
