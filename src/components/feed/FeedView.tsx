"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Send,
  Users,
} from "lucide-react";
import type { FeedItem, FeedResponse } from "@/lib/feed";
import {
  DEFAULT_DEMO_VIEWER,
  MOCK_OPEN_GROUP_ID,
  MOCK_OPEN_GROUP_MEMBER_IDS,
  MOCK_STUDENTS,
} from "@/lib/mock-data";
import { computeGroupMatch, computePairMatch } from "@/lib/matching";
import { QUESTION_BY_KEY } from "@/lib/questionnaire";
import { readDemoUser, readSavedProfile } from "@/lib/mock-store";
import { Avatar } from "@/components/Avatar";
import { MatchRing } from "@/components/MatchRing";

interface FeedViewProps {
  mode: "live" | "preview";
  hostel: string;
  initialFeed?: FeedResponse;
}

const REQUESTED_STORAGE_KEY = "getyoursaarthi-mock-sent-requests";

function labelFor(key: "course" | "year", value: string) {
  return QUESTION_BY_KEY[key].options.find((o) => o.value === value)?.label ?? value;
}

function readSentIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REQUESTED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveSentIds(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REQUESTED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

function readBlockedIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem("getyoursaarthi-mock-blocks");
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function FeedView({ mode, hostel, initialFeed }: FeedViewProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<"ALL" | "SOLO" | "GROUP">("ALL");
  const [feed, setFeed] = useState<FeedResponse | null>(initialFeed ?? null);
  const [loading, setLoading] = useState(mode === "preview");
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<string[]>([]);
  const [activeHostel, setActiveHostel] = useState(hostel);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Keep live feed synced when Next.js refreshes props (e.g. right after submitting the questionnaire)
  useEffect(() => {
    if (mode === "live" && initialFeed) {
      setFeed(initialFeed);
    }
  }, [mode, initialFeed]);

  // Build real scored preview feed using our matching engine + saved questionnaire answers
  useEffect(() => {
    if (mode !== "preview") return;

    const timer = window.setTimeout(() => {
      const demoUser = readDemoUser();
      if (demoUser?.hostel) setActiveHostel(demoUser.hostel);

      const viewerAnswers = readSavedProfile() ?? DEFAULT_DEMO_VIEWER;
      const blocked = readBlockedIds();
      const storedSent = readSentIds();
      setSentIds(storedSent);

      const groupSet = new Set<string>(MOCK_OPEN_GROUP_MEMBER_IDS);
      const strictEntries: { sort: number; item: FeedItem }[] = [];
      const closeEntries: { sort: number; item: FeedItem }[] = [];

      // Solo candidates
      for (const s of MOCK_STUDENTS) {
        if (groupSet.has(s.id) || blocked.has(s.id)) continue;
        const match = computePairMatch(viewerAnswers, s.answers);
        const item: FeedItem = {
          type: "SOLO",
          id: s.id,
          name: s.name,
          photoUrl: s.photoUrl,
          course: labelFor("course", s.answers.setA.course),
          year: labelFor("year", s.answers.setA.year),
          score: match.score,
          sharedTags: match.sharedTags,
          pendingRequestId: storedSent.includes(s.id) ? `req-${s.id}` : null,
          pendingRequestDirection: storedSent.includes(s.id) ? "OUTGOING" : null,
        };

        if (match.passesBothDealbreakers) {
          strictEntries.push({ sort: match.exactScore, item });
        } else if (match.isCloseMatchForA) {
          const missed = match.aDealbreakersFailed[0];
          closeEntries.push({
            sort: match.exactScore,
            item: {
              ...item,
              missedDealbreakerLabel: QUESTION_BY_KEY[missed].title,
            },
          });
        }
      }

      // Open 2/3 group (skip if viewer blocked either member)
      const groupMembers = MOCK_STUDENTS.filter((s) => groupSet.has(s.id));
      const groupBlocked = groupMembers.some((m) => blocked.has(m.id));
      if (!groupBlocked && groupMembers.length === 2) {
        const gMatch = computeGroupMatch(
          viewerAnswers,
          groupMembers.map((m) => ({
            userId: m.id,
            name: m.name,
            answers: m.answers,
          }))
        );
        const gItem: FeedItem = {
          type: "GROUP",
          id: MOCK_OPEN_GROUP_ID,
          memberCount: 2,
          members: groupMembers.map((m) => ({
            userId: m.id,
            name: m.name,
            photoUrl: m.photoUrl,
            course: labelFor("course", m.answers.setA.course),
            year: labelFor("year", m.answers.setA.year),
            pairScore:
              gMatch.pairScores.find((p) => p.userId === m.id)?.score ??
              gMatch.score,
          })),
          score: gMatch.score,
          sharedTags: gMatch.sharedTags,
          pendingRequestId: storedSent.includes(MOCK_OPEN_GROUP_ID)
            ? `req-${MOCK_OPEN_GROUP_ID}`
            : null,
          pendingRequestDirection: storedSent.includes(MOCK_OPEN_GROUP_ID)
            ? "OUTGOING"
            : null,
        };
        if (gMatch.passesAllDealbreakers) {
          strictEntries.push({ sort: gMatch.exactScore, item: gItem });
        } else if (gMatch.isCloseMatchForViewer) {
          closeEntries.push({
            sort: gMatch.exactScore,
            item: { ...gItem, missedDealbreakerLabel: "1 dealbreaker" },
          });
        }
      }

      strictEntries.sort((a, b) => b.sort - a.sort);
      closeEntries.sort((a, b) => b.sort - a.sort);

      setFeed({
        viewerState: "SOLO",
        page: 1,
        pageSize: 20,
        totalMatches: strictEntries.length,
        totalPages: 1,
        items: strictEntries.map((e) => e.item),
        closeMatches:
          strictEntries.length < 5 ? closeEntries.map((e) => e.item) : [],
      });
      setLoading(false);
    }, 280);

    return () => window.clearTimeout(timer);
  }, [mode]);

  const visibleItems = useMemo(() => {
    if (!feed) return [];
    if (filter === "ALL") return feed.items;
    return feed.items.filter((x) => x.type === filter);
  }, [feed, filter]);

  async function handleSendRequest(item: FeedItem) {
    setSendingId(item.id);
    setError(null);
    setNotice(null);

    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 320));
        const next = Array.from(new Set([...sentIds, item.id]));
        setSentIds(next);
        saveSentIds(next);
        setFeed((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((x) =>
                  x.id === item.id
                    ? {
                        ...x,
                        pendingRequestId: `req-${item.id}`,
                        pendingRequestDirection: "OUTGOING",
                      }
                    : x
                ),
              }
            : prev
        );
        setNotice(
          item.type === "GROUP"
            ? "Join request sent! All three students must accept before phones unlock."
            : "Request sent! Once they accept, you'll form a 2/3 room group."
        );
        return;
      }

      const kind =
        item.type === "GROUP"
          ? "SOLO_TO_GROUP"
          : feed?.viewerState === "OPEN_GROUP"
            ? "GROUP_TO_SOLO"
            : "SOLO_TO_SOLO";

      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          item.type === "GROUP"
            ? { kind, targetGroupId: item.id }
            : { kind, targetUserId: item.id }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send request.");

      setFeed((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((x) =>
                x.id === item.id
                  ? {
                      ...x,
                      pendingRequestId: data.request.id,
                      pendingRequestDirection: "OUTGOING",
                    }
                  : x
              ),
            }
          : prev
      );
      setNotice("Request sent successfully!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send request.");
    } finally {
      setSendingId(null);
    }
  }

  function renderCard(item: FeedItem, isCloseMatch = false) {
    if (item.type === "GROUP") {
      return (
        <article
          key={`group-${item.id}`}
          className="saarthi-card flex flex-col justify-between p-5 transition [@media(hover:hover)]:hover:-translate-y-0.5"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[#1d6fa3] dark:text-[#7cc4f5]">
                  <Users className="h-3 w-3" />
                  2/3 Group · 1 spot left
                </span>
                <h3 className="mt-2 font-display text-lg font-extrabold">
                  {item.members.map((m) => m.name.split(" ")[0]).join(" & ")}
                </h3>
              </div>
              <MatchRing score={item.score} label="min" />
            </div>

            <div className="mt-3 space-y-2">
              {item.members.map((m) => (
                <Link
                  key={m.userId}
                  href={`/profile/${m.userId}`}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] p-2.5 transition hover:border-[var(--accent-amber)]"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar name={m.name} photoUrl={m.photoUrl} size="sm" />
                    <div className="leading-tight">
                      <p className="text-sm font-bold">{m.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {m.course} · {m.year} year
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                    {m.pairScore}%
                  </span>
                </Link>
              ))}
            </div>

            {item.sharedTags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.sharedTags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-xs font-semibold"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 border-t border-[var(--border)] pt-3">
            {item.pendingRequestId ? (
              <Link
                href="/requests"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--success-soft)] py-2.5 text-xs font-bold text-[var(--success)]"
              >
                <CheckCircle2 className="h-4 w-4" />
                Request pending
              </Link>
            ) : (
              <button
                type="button"
                disabled={sendingId === item.id}
                onClick={() => handleSendRequest(item)}
                className="saarthi-btn-primary inline-flex w-full items-center justify-center gap-1.5 py-2.5 text-xs disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingId === item.id ? "Sending..." : "Send request to join"}
              </button>
            )}
          </div>
        </article>
      );
    }

    return (
      <article
        key={`solo-${item.id}`}
        className="saarthi-card flex flex-col justify-between p-5 transition [@media(hover:hover)]:hover:-translate-y-0.5"
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <Link href={`/profile/${item.id}`} className="group flex items-center gap-3 min-w-0">
              <Avatar name={item.name} photoUrl={item.photoUrl} size="md" />
              <div className="min-w-0 leading-tight">
                <h3 className="truncate font-display text-lg font-extrabold transition-colors group-hover:text-[var(--accent-coral)]">
                  {item.name}
                </h3>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {item.course} · {item.year} year
                </p>
              </div>
            </Link>
            <MatchRing score={item.score} />
          </div>

          {item.sharedTags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {item.sharedTags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {isCloseMatch && item.missedDealbreakerLabel && (
            <p className="mt-3 rounded-xl bg-[var(--warning-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--warning)]">
              Close match — misses your must-have preference
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-[var(--border)] pt-3">
          <Link
            href={`/profile/${item.id}`}
            className="saarthi-btn-secondary flex-1 py-2.5 text-center text-xs"
          >
            View profile
          </Link>
          {isCloseMatch ? (
            <Link
              href="/questionnaire"
              className="saarthi-btn-secondary flex-1 py-2.5 text-center text-xs"
            >
              Adjust form
            </Link>
          ) : item.pendingRequestId ? (
            <Link
              href="/requests"
              className="flex-1 rounded-xl bg-[var(--success-soft)] py-2.5 text-center text-xs font-bold text-[var(--success)]"
            >
              {item.pendingRequestDirection === "INCOMING" ? "Respond" : "Pending"}
            </Link>
          ) : (
            <button
              type="button"
              disabled={sendingId === item.id}
              onClick={() => handleSendRequest(item)}
              className="saarthi-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingId === item.id ? "Sending..." : "Send request"}
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Filter pills */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            Your Matches
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {loading
              ? "Calculating mutual scores..."
              : `${feed?.totalMatches ?? 0} compatible matches in ${activeHostel}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1">
          {(["ALL", "SOLO", "GROUP"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                filter === tab
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab === "ALL" ? "All" : tab === "SOLO" ? "Solo" : "2/3 Groups"}
            </button>
          ))}
        </div>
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
          className="flex items-center gap-2 rounded-xl bg-[var(--danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Loading skeleton */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="saarthi-card animate-pulse p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-[var(--surface-subtle)]" />
                  <div className="space-y-2">
                    <div className="h-4 w-28 rounded bg-[var(--surface-subtle)]" />
                    <div className="h-3 w-20 rounded bg-[var(--surface-subtle)]" />
                  </div>
                </div>
                <div className="h-14 w-14 rounded-full bg-[var(--surface-subtle)]" />
              </div>
              <div className="mt-4 h-7 w-full rounded-xl bg-[var(--surface-subtle)]" />
            </div>
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="saarthi-card p-10 text-center">
          <Info className="mx-auto h-9 w-9 text-[var(--accent-amber)]" />
          <h2 className="mt-3 font-display text-xl font-extrabold">
            {filter !== "ALL"
              ? "No matches in this filter"
              : feed && (feed.eligiblePoolCount ?? 0) === 0
                ? `Waiting for more students in ${activeHostel}`
                : "No exact matches with your current must-haves"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">
            {filter !== "ALL"
              ? "Switch back to All to view every compatible student or group."
              : feed && (feed.eligiblePoolCount ?? 0) === 0
                ? `You're the first approved student in ${activeHostel} to finish the questionnaire. Matches will appear automatically as soon as other approved students submit their form.`
                : feed && (feed.dealbreakerFilteredCount ?? 0) > 0
                  ? `${feed.eligiblePoolCount} other approved ${
                      feed.eligiblePoolCount === 1 ? "student has" : "students have"
                    } completed the form in ${activeHostel}, but mutual must-have (dealbreaker) settings filtered them out.${
                      (feed.viewerDealbreakerCount ?? 0) > 0
                        ? ` You currently have ${feed.viewerDealbreakerCount} must-have ${
                            feed.viewerDealbreakerCount === 1 ? "toggle" : "toggles"
                          } turned on.`
                        : ""
                    } Relaxing a few must-have toggles in your questionnaire usually unlocks matches right away.`
                  : "Try switching filters or relaxing a must-have preference in your questionnaire."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {filter !== "ALL" && (
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className="saarthi-btn-secondary px-5 py-2.5 text-sm"
              >
                Show all matches
              </button>
            )}
            <Link
              href="/questionnaire"
              className="saarthi-btn-primary inline-block px-5 py-2.5 text-sm"
            >
              Edit questionnaire
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => renderCard(item, false))}
        </div>
      )}

      {/* Pagination */}
      {feed && feed.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={feed.page <= 1}
            onClick={() => router.push(`/feed?page=${feed.page - 1}`)}
            className="saarthi-btn-secondary inline-flex items-center gap-1 px-3.5 py-2 text-xs disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-sm font-bold tabular-nums">
            Page {feed.page} of {feed.totalPages}
          </span>
          <button
            type="button"
            disabled={feed.page >= feed.totalPages}
            onClick={() => router.push(`/feed?page=${feed.page + 1}`)}
            className="saarthi-btn-secondary inline-flex items-center gap-1 px-3.5 py-2 text-xs disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Close Matches section (when fewer than 5 strict matches) */}
      {!loading && feed && feed.closeMatches.length > 0 && (
        <section className="space-y-3 border-t border-[var(--border)] pt-6">
          <div>
            <h2 className="font-display text-xl font-extrabold">
              Close matches
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              You have fewer than 5 exact matches, so here are compatible
              students who miss just one of your own must-have preferences.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {feed.closeMatches.map((item) => renderCard(item, true))}
          </div>
        </section>
      )}
    </div>
  );
}
