"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Lock, Users, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import type { RequestDTO } from "@/components/RequestsClient";

interface RequestsViewProps {
  mode: "live" | "preview";
  currentUserId: string;
  initialRequests: RequestDTO[];
}

const PREVIEW_REQUESTS: RequestDTO[] = [
  {
    id: "preview-req-1",
    kind: "SOLO_TO_GROUP",
    status: "PENDING",
    fromUserId: "mock-kabir",
    createdAt: new Date().toISOString(),
    fromUser: { id: "mock-kabir", name: "Kabir Mehta", photoUrl: null, image: null },
    targetUser: null,
    targetGroup: {
      id: "preview-group",
      status: "OPEN",
      members: [
        { user: { id: "me", name: "You", photoUrl: null, image: null } },
        { user: { id: "mock-rohan", name: "Rohan Verma", photoUrl: null, image: null } },
      ],
    },
    approvals: [
      { userId: "mock-kabir", decision: "APPROVED", user: { id: "mock-kabir", name: "Kabir Mehta", photoUrl: null, image: null } },
      { userId: "mock-rohan", decision: "APPROVED", user: { id: "mock-rohan", name: "Rohan Verma", photoUrl: null, image: null } },
      { userId: "me", decision: "PENDING", user: { id: "me", name: "You", photoUrl: null, image: null } },
    ],
  },
  {
    id: "preview-req-2",
    kind: "SOLO_TO_SOLO",
    status: "PENDING",
    fromUserId: "me",
    createdAt: new Date().toISOString(),
    fromUser: { id: "me", name: "You", photoUrl: null, image: null },
    targetUser: { id: "mock-dev", name: "Devansh Nair", photoUrl: null, image: null },
    targetGroup: null,
    approvals: [
      { userId: "me", decision: "APPROVED", user: { id: "me", name: "You", photoUrl: null, image: null } },
      { userId: "mock-dev", decision: "PENDING", user: { id: "mock-dev", name: "Devansh Nair", photoUrl: null, image: null } },
    ],
  },
];

export function RequestsView({
  mode,
  currentUserId,
  initialRequests,
}: RequestsViewProps) {
  const router = useRouter();
  const [requests, setRequests] = useState<RequestDTO[]>(initialRequests);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "preview") return;
    setRequests(PREVIEW_REQUESTS);
  }, [mode]);

  async function respond(reqId: string, action: "APPROVE" | "DECLINE" | "CANCEL") {
    setBusyId(reqId);
    setError(null);
    setNotice(null);

    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 250));
        setRequests((prev) =>
          prev.map((r) => {
            if (r.id !== reqId) return r;
            if (action === "CANCEL") return { ...r, status: "CANCELLED" };
            if (action === "DECLINE") return { ...r, status: "DECLINED" };
            const updatedApprovals = r.approvals.map((a) =>
              a.userId === "me" ? { ...a, decision: "APPROVED" as const } : a
            );
            const allApproved = updatedApprovals.every((a) => a.decision === "APPROVED");
            if (allApproved && r.kind === "SOLO_TO_GROUP") {
              try {
                window.localStorage.setItem("getyoursaarthi-mock-group-size", "3");
              } catch {
                // ignore
              }
            }
            return {
              ...r,
              approvals: updatedApprovals,
              status: allApproved ? "ACCEPTED" : "PENDING",
            };
          })
        );
        setNotice(
          action === "APPROVE"
            ? "Accepted! All 3 members approved — open My Room to see the full 3/3 group & unlocked phones."
            : action === "DECLINE"
              ? "Request declined."
              : "Request cancelled."
        );
        return;
      }

      const res = await fetch(`/api/requests/${reqId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed.");

      const listRes = await fetch("/api/requests");
      if (listRes.ok) {
        const listData = await listRes.json();
        setRequests(listData.requests);
      }

      setNotice(
        data.status === "ACCEPTED"
          ? "All required members accepted! Phones are now unlocked in My Room."
          : data.status === "DECLINED"
            ? "Request declined."
            : data.status === "CANCELLED"
              ? "Request cancelled."
              : "Your approval is saved! Waiting for the remaining member(s)."
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  const pending = requests.filter((r) => r.status === "PENDING");
  const history = requests.filter((r) => r.status !== "PENDING");

  function titleFor(r: RequestDTO) {
    if (r.kind === "SOLO_TO_SOLO") {
      return r.fromUserId === currentUserId
        ? `Request to ${r.targetUser?.name ?? "Student"}`
        : `${r.fromUser.name} wants to pair with you`;
    }
    if (r.kind === "SOLO_TO_GROUP") {
      return r.fromUserId === currentUserId
        ? "Your request to join a 2/3 group"
        : `${r.fromUser.name} wants to join your group (3/3)`;
    }
    return r.targetUser?.id === currentUserId
      ? "A 2/3 group invited you to join"
      : `Group invite to ${r.targetUser?.name ?? "Student"}`;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            Requests & Approvals
          </h1>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            Phone numbers stay locked here until all required members accept.
          </p>
        </div>
        <Link href="/group" className="saarthi-btn-secondary px-4 py-2 text-xs">
          Open My Room
        </Link>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl bg-[var(--success-soft)] px-4 py-3 text-sm font-semibold text-[var(--success)]"
        >
          {notice}{" "}
          <Link href="/group" className="ml-1 underline">
            Go to My Room →
          </Link>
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

      <section className="space-y-3">
        <h2 className="font-display text-lg font-extrabold">
          Pending ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <div className="saarthi-card p-8 text-center text-sm text-[var(--text-muted)]">
            No pending requests right now.{" "}
            <Link
              href="/feed"
              className="font-bold text-[var(--accent-coral)] hover:underline"
            >
              Browse matches
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((r) => {
              const myApproval = r.approvals.find((a) => a.userId === currentUserId);
              const accepted = r.approvals.filter((a) => a.decision === "APPROVED").length;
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
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-sky-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[#1d6fa3] dark:text-[#7cc4f5]">
                            <Users className="h-3 w-3" />
                            {r.kind === "SOLO_TO_SOLO" ? "Pair (2/3)" : "3rd member (3/3)"}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[var(--accent-amber)]">
                            <Clock className="h-3 w-3" />
                            {accepted}/{r.approvals.length} accepted
                          </span>
                        </div>

                        <h3 className="mt-1.5 font-display text-base font-extrabold">
                          {titleFor(r)}
                        </h3>

                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {r.approvals.map((a) => (
                            <span
                              key={a.userId}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                a.decision === "APPROVED"
                                  ? "bg-[var(--success-soft)] text-[var(--success)]"
                                  : "bg-[var(--surface-subtle)] text-[var(--text-muted)]"
                              }`}
                            >
                              {a.userId === currentUserId ? "You" : a.user.name.split(" ")[0]}:{" "}
                              {a.decision.toLowerCase()}
                            </span>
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
                            className="saarthi-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs text-[var(--danger)] disabled:opacity-60"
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
        <section className="space-y-2.5">
          <h2 className="font-display text-lg font-extrabold">Past</h2>
          {history.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm"
            >
              <span className="font-semibold">{titleFor(r)}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  r.status === "ACCEPTED"
                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                    : "bg-[var(--surface-subtle)] text-[var(--text-muted)]"
                }`}
              >
                {r.status}
              </span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
