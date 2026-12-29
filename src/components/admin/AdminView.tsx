"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  Check,
  Clock,
  Flag,
  History,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { HOSTELS_BY_GENDER } from "@/lib/constants";
import { readDemoUser, saveDemoUser } from "@/lib/mock-store";
import type { AdminReportDTO, AdminUserDTO } from "@/components/AdminClient";

export interface AdminHistoryDTO {
  id: string;
  name: string;
  rollNumber: string | null;
  hostel: string | null;
  accountStatus: "ACTIVE" | "DELETED";
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  joinedAt: string;
  deletedAt: string | null;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

interface AdminViewProps {
  mode: "live" | "preview";
  initialUsers: AdminUserDTO[];
  initialReports: AdminReportDTO[];
  initialHistory?: AdminHistoryDTO[];
}

export function AdminView({
  mode,
  initialUsers,
  initialReports,
  initialHistory = [],
}: AdminViewProps) {
  const [tab, setTab] = useState<"USERS" | "REPORTS" | "HISTORY">("USERS");
  const [users, setUsers] = useState<AdminUserDTO[]>(initialUsers);
  const [reports, setReports] = useState<AdminReportDTO[]>(initialReports);
  const [history, setHistory] = useState<AdminHistoryDTO[]>(initialHistory);
  const [historyFilter, setHistoryFilter] = useState<"ALL" | "ACTIVE" | "DELETED">("ALL");
  const [historyQuery, setHistoryQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "PENDING" | "APPROVED" | "REJECTED" | "ALL"
  >("PENDING");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [overrides, setOverrides] = useState<
    Record<string, { gender: "MALE" | "FEMALE"; hostel: string }>
  >({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const syncPreviewRegistration = useCallback(() => {
    if (mode !== "preview") return;
    const demo = readDemoUser();
    if (!demo || !demo.rollNumber) return;

    const demoRow: AdminUserDTO = {
      id: "demo-registered-student",
      name: demo.name,
      email: demo.email,
      phone: demo.phone,
      gender: demo.gender,
      hostel: demo.hostel,
      rollNumber: demo.rollNumber,
      verified: demo.verificationStatus === "APPROVED",
      verificationStatus: demo.verificationStatus,
      rejectionReason:
        demo.verificationStatus === "REJECTED"
          ? "Details did not match college hostel records."
          : null,
      profile: { isComplete: false },
    };

    setUsers((prev) => {
      const without = prev.filter((u) => u.id !== "demo-registered-student");
      return [demoRow, ...without];
    });
  }, [mode]);

  useEffect(() => {
    syncPreviewRegistration();
    if (mode !== "preview") return;
    window.addEventListener("saarthi-demo-updated", syncPreviewRegistration);
    window.addEventListener("storage", syncPreviewRegistration);
    return () => {
      window.removeEventListener("saarthi-demo-updated", syncPreviewRegistration);
      window.removeEventListener("storage", syncPreviewRegistration);
    };
  }, [mode, syncPreviewRegistration]);

  async function refreshQueues() {
    setRefreshing(true);
    setError(null);
    try {
      if (mode === "preview") {
        syncPreviewRegistration();
        return;
      }
      const [uRes, rRes, hRes] = await Promise.all([
        fetch("/api/admin/users?status=ALL", { cache: "no-store" }),
        fetch("/api/admin/reports", { cache: "no-store" }),
        fetch("/api/admin/history", { cache: "no-store" }),
      ]);
      if (uRes.ok) {
        const uData = await uRes.json();
        setUsers(uData.users);
      }
      if (rRes.ok) {
        const rData = await rRes.json();
        setReports(rData.reports);
      }
      if (hRes.ok) {
        const hData = await hRes.json();
        setHistory(hData.history);
      }
    } catch {
      setError("Could not refresh admin queue.");
    } finally {
      setRefreshing(false);
    }
  }

  const pendingCount = users.filter((u) => u.verificationStatus === "PENDING").length;
  const approvedCount = users.filter((u) => u.verificationStatus === "APPROVED").length;
  const openReportsCount = reports.filter((r) => r.status === "OPEN").length;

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

  async function handleVerify(u: AdminUserDTO, action: "APPROVE" | "REJECT") {
    setBusyId(u.id);
    setError(null);
    setNotice(null);
    const sel = getSelection(u);

    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 250));
        if (u.id === "demo-registered-student") {
          const demo = readDemoUser();
          if (demo) {
            saveDemoUser({
              ...demo,
              gender: sel.gender,
              hostel: sel.hostel,
              verificationStatus: action === "APPROVE" ? "APPROVED" : "REJECTED",
            });
          }
        }
        setUsers((prev) =>
          prev.map((row) =>
            row.id === u.id
              ? {
                  ...row,
                  gender: sel.gender,
                  hostel: sel.hostel,
                  verified: action === "APPROVE",
                  verificationStatus: action === "APPROVE" ? "APPROVED" : "REJECTED",
                  rejectionReason:
                    action === "REJECT"
                      ? "Details did not match college hostel records."
                      : null,
                }
              : row
          )
        );
        setNotice(
          `${u.name} ${action === "APPROVE" ? "approved — they can now access the questionnaire and matches!" : "rejected."}`
        );
        return;
      }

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
      setNotice(`${u.name} ${action === "APPROVE" ? "approved" : "rejected"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReport(
    r: AdminReportDTO,
    status: "REVIEWED" | "DISMISSED",
    revokeTarget = false
  ) {
    setBusyId(r.id);
    setError(null);
    setNotice(null);

    try {
      if (mode === "preview") {
        await new Promise((res) => window.setTimeout(res, 250));
        setReports((prev) =>
          prev.map((row) => (row.id === r.id ? { ...row, status } : row))
        );
        if (revokeTarget) {
          setUsers((prev) =>
            prev.map((u) =>
              u.id === r.againstUser.id
                ? { ...u, verified: false, verificationStatus: "REJECTED" }
                : u
            )
          );
        }
        setNotice(
          revokeTarget
            ? `Report reviewed and ${r.againstUser.name} suspended.`
            : `Report marked as ${status.toLowerCase()}.`
        );
        return;
      }

      const res = await fetch(`/api/admin/reports/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          revokeTargetVerification: revokeTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update report.");

      setReports((prev) =>
        prev.map((row) => (row.id === r.id ? { ...row, status } : row))
      );
      setNotice(
        revokeTarget
          ? "Report reviewed and student verification revoked."
          : `Report marked as ${status.toLowerCase()}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update report.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Verify roll numbers and hostel groups, and handle student safety reports.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshQueues()}
          disabled={refreshing}
          className="saarthi-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Live pending alert banner */}
      {pendingCount > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] px-4 py-3 text-sm"
        >
          <div className="flex items-center gap-2.5 font-semibold text-[var(--text-primary)]">
            <BellRing className="h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
            <span>
              <strong>{pendingCount}</strong>{" "}
              {pendingCount === 1
                ? "student has registered and is"
                : "students have registered and are"}{" "}
              waiting for your approval.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab("USERS");
              setStatusFilter("PENDING");
            }}
            className="text-xs font-extrabold text-[var(--accent-coral)] hover:underline"
          >
            Review pending →
          </button>
        </div>
      )}

      {/* Stats Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="saarthi-card p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[var(--text-muted)]">
            <Clock className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            Pending
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="saarthi-card p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[var(--text-muted)]">
            <Users className="h-3.5 w-3.5 text-[var(--success)]" />
            Approved
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
            {approvedCount}
          </p>
        </div>
        <div className="saarthi-card p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[var(--text-muted)]">
            <Flag className="h-3.5 w-3.5 text-[var(--danger)]" />
            Reports
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
            {openReportsCount}
          </p>
        </div>
        <div className="saarthi-card p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[var(--text-muted)]">
            <Trash2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            Deleted
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
            {history.filter((h) => h.accountStatus === "DELETED").length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex w-fit flex-wrap gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1">
        <button
          type="button"
          onClick={() => setTab("USERS")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "USERS"
              ? "bg-[var(--primary)] text-[var(--primary-fg)]"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Students ({pendingCount})
        </button>
        <button
          type="button"
          onClick={() => setTab("REPORTS")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "REPORTS"
              ? "bg-[var(--accent-coral)] text-white dark:text-[#121226]"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Flag className="h-4 w-4" />
          Reports ({openReportsCount})
        </button>
        <button
          type="button"
          onClick={() => setTab("HISTORY")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "HISTORY"
              ? "bg-[var(--accent-amber)] text-white dark:text-[#121226]"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <History className="h-4 w-4" />
          History ({history.length})
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl bg-[var(--success-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--success)]"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[var(--danger-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--danger)]"
        >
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
                      ? "bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex w-full items-center gap-2.5 rounded-[0.85rem] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2 transition focus-within:border-[var(--accent-amber)] focus-within:shadow-[0_0_0_3px_rgba(217,130,43,0.2)] sm:w-72">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, roll, phone"
                aria-label="Search students"
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="saarthi-card p-8 text-center text-sm text-[var(--text-muted)]">
              No students match this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const sel = getSelection(u);
                return (
                  <article key={u.id} className="saarthi-card p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-extrabold">
                            {u.name}
                          </h3>
                          {u.id === "demo-registered-student" && (
                            <span className="rounded-full bg-[var(--accent-coral)] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white dark:text-[#121226]">
                              New
                            </span>
                          )}
                          <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                            {u.rollNumber ?? "No roll"}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              u.verificationStatus === "APPROVED"
                                ? "bg-[var(--success-soft)] text-[var(--success)]"
                                : u.verificationStatus === "REJECTED"
                                  ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                  : "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                            }`}
                          >
                            {u.verificationStatus}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                          {u.email} · {u.phone ?? "No phone"} · Form:{" "}
                          {u.profile?.isComplete ? "Done" : "Not filled"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Gender group for ${u.name}`}
                          value={sel.gender}
                          onChange={(e) => {
                            const g = e.target.value as "MALE" | "FEMALE";
                            setOverrides((prev) => ({
                              ...prev,
                              [u.id]: { gender: g, hostel: HOSTELS_BY_GENDER[g][0] },
                            }));
                          }}
                          className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value="MALE">Boys</option>
                          <option value="FEMALE">Girls</option>
                        </select>

                        <select
                          aria-label={`Hostel for ${u.name}`}
                          value={sel.hostel}
                          onChange={(e) =>
                            setOverrides((prev) => ({
                              ...prev,
                              [u.id]: { ...sel, hostel: e.target.value },
                            }))
                          }
                          className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold"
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
                          onClick={() => handleVerify(u, "APPROVE")}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--success)] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => handleVerify(u, "REJECT")}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--danger-soft)] px-3 py-1.5 text-xs font-bold text-[var(--danger)] disabled:opacity-50"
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
      ) : tab === "REPORTS" ? (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="saarthi-card p-8 text-center text-sm text-[var(--text-muted)]">
              No safety reports right now.
            </div>
          ) : (
            reports.map((r) => (
              <article key={r.id} className="saarthi-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          r.status === "OPEN"
                            ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                            : "bg-[var(--surface-subtle)] text-[var(--text-muted)]"
                        }`}
                      >
                        {r.status}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        Against{" "}
                        <strong className="text-[var(--text-primary)]">
                          {r.againstUser.deletedAt ? "Deleted User" : r.againstUser.name}
                        </strong>{" "}
                        {r.againstUser.rollNumber ? `(${r.againstUser.rollNumber})` : ""}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold">
                      {r.reason ?? "No reason provided."}
                    </p>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Reported by{" "}
                      {r.byUser.deletedAt ? "Deleted User" : r.byUser.name}
                    </p>
                  </div>

                  {r.status === "OPEN" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleReport(r, "REVIEWED", false)}
                        className="saarthi-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Mark reviewed
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleReport(r, "DISMISSED", false)}
                        className="saarthi-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Dismiss
                      </button>
                      {!r.againstUser.deletedAt && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleReport(r, "REVIEWED", true)}
                          className="rounded-xl bg-[var(--danger)] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Suspend
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "ACTIVE", "DELETED"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setHistoryFilter(st)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    historyFilter === st
                      ? "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex w-full items-center gap-2.5 rounded-[0.85rem] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2 transition focus-within:border-[var(--accent-amber)] focus-within:shadow-[0_0_0_3px_rgba(217,130,43,0.2)] sm:w-72">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search account history"
                aria-label="Search account history"
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
            </div>
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Deleted accounts keep their anonymous ID with exact joined and
            deleted timestamps (personal details are wiped for privacy).
          </p>

          {(() => {
            const rows = history.filter((item) => {
              if (historyFilter !== "ALL" && item.accountStatus !== historyFilter) {
                return false;
              }
              if (!historyQuery.trim()) return true;
              const q = historyQuery.trim().toLowerCase();
              return (
                item.name.toLowerCase().includes(q) ||
                item.id.toLowerCase().includes(q) ||
                (item.rollNumber ?? "").toLowerCase().includes(q) ||
                (item.hostel ?? "").toLowerCase().includes(q)
              );
            });

            if (rows.length === 0) {
              return (
                <div className="saarthi-card p-8 text-center text-sm text-[var(--text-muted)]">
                  No account history records match this filter.
                </div>
              );
            }

            return (
              <div className="space-y-3">
                {rows.map((item) => {
                  const isDeleted = item.accountStatus === "DELETED";
                  return (
                    <article key={item.id} className="saarthi-card p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-extrabold">
                              {item.name}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                isDeleted
                                  ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                  : "bg-[var(--success-soft)] text-[var(--success)]"
                              }`}
                            >
                              {item.accountStatus}
                            </span>
                            {isDeleted ? (
                              <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
                                ID #{item.id.slice(-6)}
                              </span>
                            ) : (
                              <>
                                {item.rollNumber && (
                                  <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                                    {item.rollNumber}
                                  </span>
                                )}
                                {item.hostel && (
                                  <span className="rounded-full bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-amber)]">
                                    {item.hostel}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        <dl className="grid grid-cols-2 gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-xs">
                          <div>
                            <dt className="font-bold uppercase tracking-wide text-[var(--text-muted)]">
                              Joined
                            </dt>
                            <dd className="mt-0.5 font-bold tabular-nums text-[var(--text-primary)]">
                              {formatDateTime(item.joinedAt)}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-bold uppercase tracking-wide text-[var(--text-muted)]">
                              Deleted
                            </dt>
                            <dd
                              className={`mt-0.5 font-bold tabular-nums ${
                                isDeleted
                                  ? "text-[var(--danger)]"
                                  : "text-[var(--text-muted)]"
                              }`}
                            >
                              {isDeleted ? formatDateTime(item.deletedAt) : "Still active"}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
