"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Clock, Flag, ShieldCheck } from "lucide-react";
import { readDemoUser } from "@/lib/mock-store";

interface PendingNotif {
  id: string;
  name: string;
  rollNumber: string | null;
  hostel: string | null;
  createdAt: string;
}

interface ReportNotif {
  id: string;
  reason: string;
  targetName: string;
  createdAt: string;
}

interface NotificationsPayload {
  totalUnread: number;
  pendingUsersCount: number;
  openReportsCount: number;
  pendingUsers: PendingNotif[];
  openReports: ReportNotif[];
}

function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function buildPreviewNotifications(): NotificationsPayload {
  const pendingUsers: PendingNotif[] = [];
  const demo = readDemoUser();
  if (demo && demo.rollNumber && demo.verificationStatus === "PENDING") {
    pendingUsers.push({
      id: "demo-registered-student",
      name: demo.name,
      rollNumber: demo.rollNumber,
      hostel: demo.hostel,
      createdAt: demo.submittedAt || new Date().toISOString(),
    });
  }

  pendingUsers.push(
    {
      id: "adm-u1",
      name: "Neha Kulkarni",
      rollNumber: "230201029",
      hostel: "NandaDevi",
      createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
    },
    {
      id: "adm-u2",
      name: "Vikram Deshmukh",
      rollNumber: "220102071",
      hostel: "Panchachuli",
      createdAt: new Date(Date.now() - 32 * 60 * 1000).toISOString(),
    }
  );

  const openReports: ReportNotif[] = [
    {
      id: "adm-r1",
      targetName: "Vikram Deshmukh",
      reason: "Spam or repeated unwanted requests",
      createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    },
  ];

  return {
    totalUnread: pendingUsers.length + openReports.length,
    pendingUsersCount: pendingUsers.length,
    openReportsCount: openReports.length,
    pendingUsers,
    openReports,
  };
}

export function AdminNotificationBell({ isPreview = false }: { isPreview?: boolean }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<NotificationsPayload | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (isPreview) {
      setData(buildPreviewNotifications());
      return;
    }

    try {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const payload = (await res.json()) as NotificationsPayload;
      setData(payload);
    } catch {
      // ignore transient network errors during background poll
    }
  }, [isPreview]);

  useEffect(() => {
    void loadNotifications();

    const onCustomUpdate = () => void loadNotifications();
    window.addEventListener("saarthi-demo-updated", onCustomUpdate);
    window.addEventListener("storage", onCustomUpdate);

    // Poll every 15 seconds when tab is visible (live mode)
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadNotifications();
      }
    }, 15000);

    return () => {
      window.removeEventListener("saarthi-demo-updated", onCustomUpdate);
      window.removeEventListener("storage", onCustomUpdate);
      window.clearInterval(interval);
    };
  }, [loadNotifications]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const count = data?.totalUnread ?? 0;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          void loadNotifications();
        }}
        aria-label={`Admin notifications${count > 0 ? ` (${count} pending)` : ""}`}
        aria-expanded={open}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] transition hover:border-[var(--accent-amber)] hover:text-[var(--accent-amber)]"
      >
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-coral)] px-1 text-[10px] font-extrabold tabular-nums text-white shadow-xs dark:text-[#121226]">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Admin alerts"
          className="saarthi-card absolute right-0 top-12 z-50 w-[min(92vw,340px)] overflow-hidden p-0"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-amber)]" />
              <span className="font-display text-sm font-extrabold">
                Admin Alerts
              </span>
            </div>
            <span className="rounded-full bg-[var(--accent-coral-soft)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--accent-coral)]">
              {count} pending
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
            {count === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                All caught up! No pending approvals or reports.
              </p>
            ) : (
              <>
                {data?.pendingUsers.map((u) => (
                  <Link
                    key={u.id}
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-3 px-4 py-3 transition hover:bg-[var(--surface-subtle)]/60"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
                      <Clock className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">
                        {u.name}{" "}
                        <span className="font-semibold text-[var(--accent-coral)]">
                          registered
                        </span>
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                        {u.rollNumber ?? "No roll"} · {u.hostel ?? "Hostel TBD"}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                        {formatTimeAgo(u.createdAt)} · Needs approval
                      </p>
                    </div>
                  </Link>
                ))}

                {data?.openReports.map((r) => (
                  <Link
                    key={r.id}
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-3 px-4 py-3 transition hover:bg-[var(--surface-subtle)]/60"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--danger-soft)] text-[var(--danger)]">
                      <Flag className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">
                        Report against {r.targetName}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                        {r.reason}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                        {formatTimeAgo(r.createdAt)}
                      </p>
                    </div>
                  </Link>
                ))}
              </>
            )}
          </div>

          <div className="border-t border-[var(--border)] bg-[var(--bg)] p-2.5">
            <Link
              href="/admin"
              onClick={() => setOpen(false)}
              className="saarthi-btn-primary block w-full py-2 text-center text-xs"
            >
              Open Admin Dashboard
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
