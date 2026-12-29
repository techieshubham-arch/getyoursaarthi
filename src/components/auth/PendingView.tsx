"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  RefreshCw,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  readDemoUser,
  saveDemoUser,
  type DemoStudentDetails,
} from "@/lib/mock-store";

interface PendingViewProps {
  mode: "live" | "preview";
  initial?: {
    name: string;
    phone: string;
    hostel: string;
    rollNumber: string;
    verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
    rejectionReason?: string | null;
  };
}

export function PendingView({ mode, initial }: PendingViewProps) {
  const router = useRouter();
  const [student, setStudent] = useState(initial ?? null);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(mode === "live");

  useEffect(() => {
    if (mode !== "preview") return;
    const demo = readDemoUser();
    if (demo) {
      setStudent({
        name: demo.name,
        phone: demo.phone,
        hostel: demo.hostel,
        rollNumber: demo.rollNumber,
        verificationStatus: demo.verificationStatus,
        rejectionReason:
          demo.verificationStatus === "REJECTED"
            ? "Roll number did not match the hostel list. Please double-check and resubmit."
            : null,
      });
    }
    setLoaded(true);
  }, [mode]);

  function handleRefresh() {
    setRefreshing(true);
    window.setTimeout(() => {
      if (mode === "live") {
        router.refresh();
      } else {
        const demo = readDemoUser();
        if (demo) {
          setStudent((prev) =>
            prev
              ? { ...prev, verificationStatus: demo.verificationStatus }
              : prev
          );
        }
      }
      setRefreshing(false);
    }, 450);
  }

  function simulateStatus(next: DemoStudentDetails["verificationStatus"]) {
    const existing = readDemoUser();
    const updated: DemoStudentDetails = existing ?? {
      name: "Aarav Sharma",
      email: "aarav.demo@gmail.com",
      phone: "+919876543210",
      gender: "MALE",
      hostel: "Neelkanth",
      rollNumber: "230101042",
      photoUrl: null,
      verificationStatus: next,
      submittedAt: new Date().toISOString(),
    };
    updated.verificationStatus = next;
    saveDemoUser(updated);
    setStudent({
      name: updated.name,
      phone: updated.phone,
      hostel: updated.hostel,
      rollNumber: updated.rollNumber,
      verificationStatus: next,
      rejectionReason:
        next === "REJECTED"
          ? "Roll number did not match the hostel list. Please double-check and resubmit."
          : null,
    });
  }

  const status = student?.verificationStatus ?? "PENDING";
  const isApproved = status === "APPROVED";
  const isRejected = status === "REJECTED";

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <Link href="/" className="flex items-center">
            <span className="font-display text-base font-extrabold">
              GetYour<span className="text-[var(--accent-coral)]">Saarthi</span>
            </span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-10 pb-16 sm:py-14">
        {!loaded ? (
          <div className="saarthi-card animate-pulse p-8 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-[var(--surface-subtle)]" />
            <div className="mx-auto mt-4 h-6 w-52 rounded-lg bg-[var(--surface-subtle)]" />
            <div className="mx-auto mt-2 h-4 w-72 max-w-full rounded-lg bg-[var(--surface-subtle)]" />
          </div>
        ) : !student ? (
          <div className="saarthi-card p-8 text-center">
            <Clock className="mx-auto h-10 w-10 text-[var(--accent-amber)]" />
            <h1 className="mt-3 font-display text-2xl font-extrabold">
              No details submitted yet
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Add your name, phone, hostel, and roll number so our admin can
              verify your account.
            </p>
            <Link
              href="/onboarding"
              className="saarthi-btn-primary mt-6 inline-flex items-center gap-2 px-6 py-3 text-sm"
            >
              Add hostel details
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <section className="saarthi-card p-6 text-center sm:p-8">
              <div
                className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                  isApproved
                    ? "bg-[var(--success-soft)] text-[var(--success)]"
                    : isRejected
                      ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                      : "bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]"
                }`}
              >
                {isApproved ? (
                  <CheckCircle2 className="h-8 w-8" />
                ) : isRejected ? (
                  <AlertTriangle className="h-8 w-8" />
                ) : (
                  <Clock className="h-8 w-8" />
                )}
              </div>

              <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">
                {isApproved
                  ? "You’re verified!"
                  : isRejected
                    ? "Please check your details"
                    : "Waiting for admin approval"}
              </h1>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
                {isApproved
                  ? "Your hostel group is confirmed. Next, answer 15 quick lifestyle cards to see your best roommate matches."
                  : isRejected
                    ? student.rejectionReason ||
                      "Our admin could not verify your details against college records."
                    : "Our admin is checking your roll number and hostel against college records. Matches stay locked until approval."}
              </p>

              {/* 3-step verification progress */}
              <div className="mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-[var(--surface-subtle)] p-3 text-[11px] font-bold">
                <div className="flex flex-col items-center gap-1">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--success)] text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[var(--text-primary)]">Submitted</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full ${
                      isApproved
                        ? "bg-[var(--success)] text-white"
                        : isRejected
                          ? "bg-[var(--danger)] text-white"
                          : "bg-[var(--accent-amber)] text-white dark:text-[#121226]"
                    }`}
                  >
                    {isApproved ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span
                    className={
                      isApproved || isRejected
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--accent-amber)]"
                    }
                  >
                    {isRejected ? "Needs fix" : isApproved ? "Verified" : "Checking"}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                      isApproved
                        ? "border-[var(--accent-coral)] bg-[var(--accent-coral)] text-white dark:text-[#121226]"
                        : "border-[var(--border-strong)] text-[var(--text-muted)]"
                    }`}
                  >
                    3
                  </span>
                  <span
                    className={
                      isApproved
                        ? "text-[var(--text-primary)]"
                        : "text-[var(--text-muted)]"
                    }
                  >
                    Matches
                  </span>
                </div>
              </div>

              {/* Submitted summary */}
              <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left text-sm">
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    Name
                  </dt>
                  <dd className="mt-0.5 truncate font-bold">{student.name}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    Roll Number
                  </dt>
                  <dd className="mt-0.5 font-bold tabular-nums">
                    {student.rollNumber || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    Hostel
                  </dt>
                  <dd className="mt-0.5 font-bold">{student.hostel || "—"}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    Phone
                  </dt>
                  <dd className="mt-0.5 font-bold tabular-nums">
                    {student.phone || "—"}
                  </dd>
                </div>
              </dl>

              {/* Single clear primary action */}
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                {isApproved ? (
                  <Link
                    href="/questionnaire"
                    className="saarthi-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm"
                  >
                    Start Questionnaire
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : isRejected ? (
                  <Link
                    href="/onboarding"
                    className="saarthi-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm"
                  >
                    Update & Resubmit
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={handleRefresh}
                    className="saarthi-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm disabled:opacity-60"
                  >
                    <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                    {refreshing ? "Checking..." : "Check status"}
                  </button>
                )}

                {!isRejected && !isApproved && (
                  <Link
                    href="/onboarding"
                    className="saarthi-btn-secondary inline-flex items-center justify-center px-5 py-3 text-sm"
                  >
                    Edit details
                  </Link>
                )}
              </div>
            </section>

            {/* Preview-only state switcher */}
            {mode === "preview" && (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/70 p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Preview Controls — Test approval states
                </p>
                <div className="mt-2.5 flex flex-wrap justify-center gap-2">
                  {(["PENDING", "REJECTED", "APPROVED"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => simulateStatus(s)}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                        status === s
                          ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                          : "border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
