"use client";

import { useState } from "react";
import { Check, Flag, Search, ShieldCheck, X } from "lucide-react";
import { HOSTELS_BY_GENDER } from "@/lib/constants";

export interface AdminUserDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  gender: "MALE" | "FEMALE" | null;
  hostel: string | null;
  rollNumber: string | null;
  verified: boolean;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  profile: { isComplete: boolean } | null;
}

export interface AdminReportDTO {
  id: string;
  reason: string | null;
  status: "OPEN" | "REVIEWED" | "DISMISSED";
  adminNote: string | null;
  createdAt: string;
  byUser: { id: string; name: string; rollNumber: string | null; deletedAt: string | null };
  againstUser: {
    id: string;
    name: string;
    rollNumber: string | null;
    verified: boolean;
    deletedAt: string | null;
  };
}

export function AdminClient({
  initialUsers,
  initialReports,
}: {
  initialUsers: AdminUserDTO[];
  initialReports: AdminReportDTO[];
}) {
  const [tab, setTab] = useState<"USERS" | "REPORTS">("USERS");
  const [users, setUsers] = useState(initialUsers);
  const [reports, setReports] = useState(initialReports);
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">(
    "PENDING"
  );
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<
    Record<string, { gender: "MALE" | "FEMALE"; hostel: string }>
  >({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredUsers = users.filter((u) => {
    if (statusFilter !== "ALL" && u.verificationStatus !== statusFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.rollNumber ?? "").toLowerCase().includes(q) ||
      (u.phone ?? "").toLowerCase().includes(q)
    );
  });

  function getSelection(u: AdminUserDTO) {
    return (
      overrides[u.id] ?? {
        gender: (u.gender ?? "MALE") as "MALE" | "FEMALE",
        hostel: u.hostel ?? HOSTELS_BY_GENDER[u.gender ?? "MALE"][0],
      }
    );
  }

  async function verifyUser(u: AdminUserDTO, action: "APPROVE" | "REJECT") {
    setBusyId(u.id);
    setError(null);
    setMessage(null);
    try {
      const sel = getSelection(u);
      const res = await fetch(`/api/admin/users/${u.id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "APPROVE"
            ? { action, gender: sel.gender, hostel: sel.hostel }
            : {
                action,
                rejectionReason: "Details did not match college hostel records.",
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");

      setUsers((prev) =>
        prev.map((row) =>
          row.id === u.id
            ? {
                ...row,
                gender: data.user.gender ?? row.gender,
                hostel: data.user.hostel ?? row.hostel,
                verified: data.user.verified,
                verificationStatus: data.user.verificationStatus,
                rejectionReason: data.user.rejectionReason ?? null,
              }
            : row
        )
      );
      setMessage(`${u.name} ${action === "APPROVE" ? "approved" : "rejected"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function resolveReport(
    id: string,
    status: "REVIEWED" | "DISMISSED",
    revokeTargetVerification = false
  ) {
    setBusyId(id);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, revokeTargetVerification }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update report.");

      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
      setMessage(
        revokeTargetVerification
          ? "Report reviewed and student verification revoked."
          : `Report marked as ${status.toLowerCase()}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = users.filter((u) => u.verificationStatus === "PENDING").length;
  const openReportsCount = reports.filter((r) => r.status === "OPEN").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-white p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setTab("USERS")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "USERS"
              ? "bg-[var(--color-navy)] text-white"
              : "text-[var(--color-text-muted)]"
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Students ({pendingCount} pending)
        </button>
        <button
          type="button"
          onClick={() => setTab("REPORTS")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "REPORTS"
              ? "bg-[var(--color-coral)] text-white"
              : "text-[var(--color-text-muted)]"
          }`}
        >
          <Flag className="h-4 w-4" />
          Reports ({openReportsCount} open)
        </button>
      </div>

      {message && (
        <div className="rounded-xl bg-[var(--color-success-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--color-success)]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-[var(--color-danger-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--color-danger)]">
          {error}
        </div>
      )}

      {tab === "USERS" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    statusFilter === st
                      ? "bg-[var(--color-coral-soft)] text-[var(--color-coral-hover)]"
                      : "bg-white border border-[var(--color-border)] text-[var(--color-text-muted)]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, roll, phone"
                className="saarthi-input pl-9 py-2 text-sm"
              />
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="saarthi-card p-8 text-center text-sm text-[var(--color-text-muted)]">
              No students match this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const sel = getSelection(u);
                return (
                  <article key={u.id} className="saarthi-card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-extrabold text-[var(--color-navy)]">
                            {u.name}
                          </h3>
                          <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-navy)]">
                            {u.rollNumber ?? "No roll"}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              u.verificationStatus === "APPROVED"
                                ? "bg-[var(--color-success-soft)] text-[var(--color-success)]"
                                : u.verificationStatus === "REJECTED"
                                  ? "bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                                  : "bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
                            }`}
                          >
                            {u.verificationStatus}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                          {u.email} · {u.phone ?? "No phone"} · Form:{" "}
                          {u.profile?.isComplete ? "Complete" : "Not filled"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={sel.gender}
                          onChange={(e) => {
                            const g = e.target.value as "MALE" | "FEMALE";
                            setOverrides((prev) => ({
                              ...prev,
                              [u.id]: {
                                gender: g,
                                hostel: HOSTELS_BY_GENDER[g][0],
                              },
                            }));
                          }}
                          className="rounded-xl border border-[var(--color-border-strong)] bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value="MALE">Boys</option>
                          <option value="FEMALE">Girls</option>
                        </select>

                        <select
                          value={sel.hostel}
                          onChange={(e) =>
                            setOverrides((prev) => ({
                              ...prev,
                              [u.id]: { ...sel, hostel: e.target.value },
                            }))
                          }
                          className="rounded-xl border border-[var(--color-border-strong)] bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          {HOSTELS_BY_GENDER[sel.gender].map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => verifyUser(u, "APPROVE")}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--color-success)] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => verifyUser(u, "REJECT")}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--color-danger-soft)] px-3 py-1.5 text-xs font-bold text-[var(--color-danger)] disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="saarthi-card p-8 text-center text-sm text-[var(--color-text-muted)]">
              No reports submitted yet.
            </div>
          ) : (
            reports.map((r) => (
              <article key={r.id} className="saarthi-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          r.status === "OPEN"
                            ? "bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                            : "bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]"
                        }`}
                      >
                        {r.status}
                      </span>
                      <span className="text-xs text-[var(--color-text-muted)]">
                        Against{" "}
                        <strong className="text-[var(--color-navy)]">
                          {r.againstUser.deletedAt ? "Deleted User" : r.againstUser.name}
                        </strong>{" "}
                        {r.againstUser.rollNumber ? `(${r.againstUser.rollNumber})` : ""}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[var(--color-navy)]">
                      {r.reason ?? "No reason provided."}
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      Reported by{" "}
                      {r.byUser.deletedAt ? "Deleted User" : r.byUser.name}
                    </p>
                  </div>

                  {r.status === "OPEN" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => resolveReport(r.id, "REVIEWED", false)}
                        className="saarthi-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Mark Reviewed
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => resolveReport(r.id, "DISMISSED", false)}
                        className="saarthi-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Dismiss
                      </button>
                      {!r.againstUser.deletedAt && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => resolveReport(r.id, "REVIEWED", true)}
                          className="rounded-xl bg-[var(--color-danger)] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Suspend Student
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
