"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Users, X } from "lucide-react";
import { Avatar } from "./Avatar";

interface RequestApprovalDTO {
  userId: string;
  decision: "PENDING" | "APPROVED" | "DECLINED";
  user: { id: string; name: string; photoUrl: string | null; image: string | null };
}

export interface RequestDTO {
  id: string;
  kind: "SOLO_TO_SOLO" | "SOLO_TO_GROUP" | "GROUP_TO_SOLO";
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";
  fromUserId: string;
  createdAt: string;
  fromUser: { id: string; name: string; photoUrl: string | null; image: string | null };
  targetUser: { id: string; name: string; photoUrl: string | null; image: string | null } | null;
  targetGroup: {
    id: string;
    status: string;
    members: {
      user: { id: string; name: string; photoUrl: string | null; image: string | null };
    }[];
  } | null;
  approvals: RequestApprovalDTO[];
}

export function RequestsClient({
  currentUserId,
  initialRequests,
}: {
  currentUserId: string;
  initialRequests: RequestDTO[];
}) {
  const router = useRouter();
  const [requests, setRequests] = useState(initialRequests);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function respond(requestId: string, action: "APPROVE" | "DECLINE" | "CANCEL") {
    setBusyId(requestId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/requests/${requestId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed.");

      if (data.status === "ACCEPTED") {
        setNotice(
          data.groupStatus === "FULL"
            ? "All 3 students accepted! Your full room is ready and phone numbers are unlocked in My Room."
            : "Both students accepted! You formed a 2/3 group—phone numbers are now visible in My Room."
        );
      } else if (data.status === "DECLINED") {
        setNotice("Request declined.");
      } else if (data.status === "CANCELLED") {
        setNotice("Request cancelled.");
      } else {
        setNotice("Your approval is recorded! Waiting for the remaining member(s) to accept.");
      }

      // Refresh request list cleanly
      const listRes = await fetch("/api/requests");
      if (listRes.ok) {
        const listData = await listRes.json();
        setRequests(listData.requests);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  const pending = requests.filter((r) => r.status === "PENDING");
  const history = requests.filter((r) => r.status !== "PENDING");

  function describeRequest(r: RequestDTO) {
    if (r.kind === "SOLO_TO_SOLO") {
      return r.fromUserId === currentUserId
        ? `Request to ${r.targetUser?.name ?? "Student"}`
        : `${r.fromUser.name} wants to room with you`;
    }
    if (r.kind === "SOLO_TO_GROUP") {
      return r.fromUserId === currentUserId
        ? "Your request to join a 2/3 group"
        : `${r.fromUser.name} wants to join your group (3/3)`;
    }
    return r.targetUser?.id === currentUserId
      ? "A 2/3 group invited you to join (3/3)"
      : `Group invite to ${r.targetUser?.name ?? "Student"}`;
  }

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl bg-[var(--color-success-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-success)]">
          {notice}{" "}
          <Link href="/group" className="underline ml-1">
            Open My Room
          </Link>
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--color-danger)]">
          {error}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-extrabold text-[var(--color-navy)]">
          Pending ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <div className="saarthi-card p-8 text-center text-sm text-[var(--color-text-muted)]">
            No pending requests right now.{" "}
            <Link href="/feed" className="font-bold text-[var(--color-coral-hover)] hover:underline">
              Browse matches
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((r) => {
              const myApproval = r.approvals.find((a) => a.userId === currentUserId);
              const acceptedCount = r.approvals.filter((a) => a.decision === "APPROVED").length;
              const totalCount = r.approvals.length;
              const other =
                r.fromUserId === currentUserId
                  ? r.targetUser ?? r.targetGroup?.members[0]?.user
                  : r.fromUser;

              return (
                <article key={r.id} className="saarthi-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Avatar
                        name={other?.name ?? "Room"}
                        photoUrl={other?.photoUrl ?? other?.image ?? null}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[#1d6fa3]">
                            {r.kind === "SOLO_TO_SOLO" ? (
                              "Pair (2/3)"
                            ) : (
                              <>
                                <Users className="h-3 w-3" /> 3rd Member (3/3)
                              </>
                            )}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-warning-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-warning)]">
                            <Clock className="h-3 w-3" />
                            {acceptedCount}/{totalCount} accepted
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-base font-extrabold text-[var(--color-navy)]">
                          {describeRequest(r)}
                        </h3>

                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {r.approvals.map((a) => (
                            <Link
                              key={a.userId}
                              href={a.userId === currentUserId ? "/settings" : `/profile/${a.userId}`}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                a.decision === "APPROVED"
                                  ? "bg-[var(--color-success-soft)] text-[var(--color-success)]"
                                  : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
                              }`}
                            >
                              {a.userId === currentUserId ? "You" : a.user.name.split(" ")[0]}:{" "}
                              {a.decision.toLowerCase()}
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {myApproval?.decision === "PENDING" && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => respond(r.id, "APPROVE")}
                            className="saarthi-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-60"
                          >
                            <Check className="h-4 w-4" /> Accept
                          </button>
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => respond(r.id, "DECLINE")}
                            className="saarthi-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[var(--color-danger)] disabled:opacity-60"
                          >
                            <X className="h-4 w-4" /> Decline
                          </button>
                        </>
                      )}

                      {r.fromUserId === currentUserId && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => respond(r.id, "CANCEL")}
                          className="saarthi-btn-secondary px-3.5 py-2 text-xs disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[var(--color-navy)]">
            Past Requests
          </h2>
          <div className="space-y-2">
            {history.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-white px-4 py-3 text-sm"
              >
                <span className="font-semibold text-[var(--color-navy)]">
                  {describeRequest(r)}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    r.status === "ACCEPTED"
                      ? "bg-[var(--color-success-soft)] text-[var(--color-success)]"
                      : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
                  }`}
                >
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
