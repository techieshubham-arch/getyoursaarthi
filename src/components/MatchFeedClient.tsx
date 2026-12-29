"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, Info, Send, Users } from "lucide-react";
import type { FeedItem, FeedResponse } from "@/lib/feed";
import { Avatar } from "./Avatar";
import { ScoreBadge } from "./ScoreBadge";

export function MatchFeedClient({
  initialFeed,
}: {
  initialFeed: FeedResponse;
}) {
  const router = useRouter();
  const [feed, setFeed] = useState<FeedResponse>(initialFeed);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function sendRequest(item: FeedItem) {
    setSendingId(item.id);
    setError(null);
    setNotice(null);
    try {
      const kind =
        item.type === "GROUP"
          ? "SOLO_TO_GROUP"
          : feed.viewerState === "OPEN_GROUP"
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

      setFeed((prev) => ({
        ...prev,
        items: prev.items.map((x) =>
          x.id === item.id
            ? { ...x, pendingRequestId: data.request.id, pendingRequestDirection: "OUTGOING" }
            : x
        ),
      }));
      setNotice(
        kind === "SOLO_TO_SOLO"
          ? "Request sent! Once they accept, you’ll form a 2/3 group."
          : "Request sent! Everyone in the group and the third student must accept."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send request.");
    } finally {
      setSendingId(null);
    }
  }

  function renderCard(item: FeedItem, isCloseMatch = false) {
    if (item.type === "GROUP") {
      return (
        <article key={`group-${item.id}`} className="saarthi-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1d6fa3]">
                  <Users className="h-3 w-3" />
                  2/3 Group · 1 spot open
                </span>
                <h3 className="mt-2 font-display text-lg font-extrabold text-[var(--color-navy)]">
                  {item.members.map((m) => m.name.split(" ")[0]).join(" & ")}
                </h3>
              </div>
              <ScoreBadge score={item.score} label="min pair" />
            </div>

            <div className="mt-3 space-y-2">
              {item.members.map((m) => (
                <Link
                  key={m.userId}
                  href={`/profile/${m.userId}`}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--color-surface-muted)] p-2.5 transition hover:bg-[var(--color-coral-soft)]/60"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar name={m.name} photoUrl={m.photoUrl} size="sm" />
                    <div className="leading-tight">
                      <p className="text-sm font-bold text-[var(--color-navy)]">{m.name}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {m.course} · {m.year} year
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-[var(--color-navy)]">
                    {m.pairScore}%
                  </span>
                </Link>
              ))}
            </div>

            {item.sharedTags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.sharedTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[var(--color-cream)] border border-[var(--color-border)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-navy)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {isCloseMatch && item.missedDealbreakerLabel && (
              <p className="mt-3 rounded-xl bg-[var(--color-warning-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-warning)]">
                Close match — misses {item.missedDealbreakerLabel}
              </p>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--color-border)]">
            {isCloseMatch ? (
              <Link
                href="/questionnaire"
                className="saarthi-btn-secondary flex w-full items-center justify-center gap-1.5 py-2.5 text-xs"
              >
                Adjust preferences to request
              </Link>
            ) : item.pendingRequestId ? (
              <Link
                href="/requests"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--color-success-soft)] py-2.5 text-xs font-bold text-[var(--color-success)]"
              >
                <CheckCircle2 className="h-4 w-4" />
                {item.pendingRequestDirection === "INCOMING"
                  ? "View incoming request"
                  : "Request pending"}
              </Link>
            ) : (
              <button
                type="button"
                disabled={sendingId === item.id}
                onClick={() => sendRequest(item)}
                className="saarthi-btn-primary flex w-full items-center justify-center gap-1.5 py-2.5 text-xs disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingId === item.id ? "Sending..." : "Request to Join (3/3)"}
              </button>
            )}
          </div>
        </article>
      );
    }

    return (
      <article key={`solo-${item.id}`} className="saarthi-card flex flex-col justify-between p-5">
        <div>
          <div className="flex items-start justify-between gap-3">
            <Link href={`/profile/${item.id}`} className="flex items-center gap-3 group">
              <Avatar name={item.name} photoUrl={item.photoUrl} size="md" />
              <div className="leading-tight">
                <h3 className="font-display text-lg font-extrabold text-[var(--color-navy)] group-hover:text-[var(--color-coral-hover)] transition-colors">
                  {item.name}
                </h3>
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  {item.course} · {item.year} year
                </p>
              </div>
            </Link>
            <ScoreBadge score={item.score} />
          </div>

          {item.sharedTags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {item.sharedTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-[var(--color-coral-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-navy)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {isCloseMatch && item.missedDealbreakerLabel && (
            <p className="mt-3 rounded-xl bg-[var(--color-warning-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-warning)]">
              Close match — misses your dealbreaker: {item.missedDealbreakerLabel}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[var(--color-border)]">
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
              Edit form
            </Link>
          ) : item.pendingRequestId ? (
            <Link
              href="/requests"
              className="flex-1 rounded-xl bg-[var(--color-success-soft)] py-2.5 text-center text-xs font-bold text-[var(--color-success)]"
            >
              {item.pendingRequestDirection === "INCOMING" ? "Respond" : "Pending"}
            </Link>
          ) : (
            <button
              type="button"
              disabled={sendingId === item.id}
              onClick={() => sendRequest(item)}
              className="saarthi-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingId === item.id
                ? "Sending..."
                : feed.viewerState === "OPEN_GROUP"
                  ? "Invite"
                  : "Request"}
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      {feed.viewerState === "OPEN_GROUP" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-sky)]/40 bg-[var(--color-sky-soft)] p-4 text-sm text-[var(--color-navy)]">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#1d6fa3]" />
            <span>
              <strong>You’re in a 2/3 group!</strong> Showing solo students
              scored by the lowest pair match with both of you.
            </span>
          </div>
          <Link href="/group" className="inline-flex items-center gap-1 font-bold text-[#1d6fa3] hover:underline">
            View My Room <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {notice && (
        <div className="rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-success)]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-danger)]">
          {error}
        </div>
      )}

      {feed.items.length === 0 ? (
        <div className="saarthi-card p-10 text-center">
          <Info className="mx-auto h-8 w-8 text-[var(--color-coral)]" />
          <h2 className="mt-3 font-display text-xl font-extrabold text-[var(--color-navy)]">
            No exact matches yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--color-text-muted)]">
            More verified students from your hostel may join soon—or you can
            relax a dealbreaker in your questionnaire.
          </p>
          <Link href="/questionnaire" className="saarthi-btn-primary mt-5 inline-block px-5 py-2.5 text-sm">
            Review Questionnaire
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {feed.items.map((item) => renderCard(item, false))}
        </div>
      )}

      {/* Pagination */}
      {feed.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={feed.page <= 1}
            onClick={() => router.push(`/feed?page=${feed.page - 1}`)}
            className="saarthi-btn-secondary inline-flex items-center gap-1 px-3.5 py-2 text-xs disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-sm font-bold text-[var(--color-navy)]">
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

      {/* Close Matches (F9) when fewer than 5 strict matches */}
      {feed.closeMatches.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-[var(--color-border)]">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[var(--color-navy)]">
              Close Matches
            </h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              Since you have fewer than 5 exact matches, here are compatible
              options that miss exactly one of your own dealbreakers.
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
