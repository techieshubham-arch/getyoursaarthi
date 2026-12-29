"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  Check,
  ClipboardList,
  Flag,
  Lock,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  clearDemoUser,
  clearOnboardingDraft,
  clearQuestionnaireDraft,
  readDemoUser,
  saveDemoUser,
} from "@/lib/mock-store";
import { MOCK_STUDENTS, getMockStudentById } from "@/lib/mock-data";
import { isValidIndianPhone, sanitizeIndianPhoneDigits } from "@/lib/utils";
import { ModerationDialog } from "@/components/ModerationDialog";

export interface BlockedEntry {
  id: string;
  againstUserId: string;
  name: string;
}

interface SettingsViewProps {
  mode: "live" | "preview";
  initialUser: {
    name: string;
    email: string;
    phone: string | null;
    rollNumber: string | null;
    hostel: string | null;
    verificationStatus: string;
  };
  initialBlocks: BlockedEntry[];
}

export function SettingsView({
  mode,
  initialUser,
  initialBlocks,
}: SettingsViewProps) {
  const router = useRouter();
  const [name, setName] = useState(initialUser.name);
  const [phone, setPhone] = useState(sanitizeIndianPhoneDigits(initialUser.phone ?? ""));
  const [meta, setMeta] = useState(initialUser);
  const [blocks, setBlocks] = useState<BlockedEntry[]>(initialBlocks);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [showModDemo, setShowModDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "preview") return;
    const demo = readDemoUser();
    if (demo) {
      setName(demo.name);
      setPhone(sanitizeIndianPhoneDigits(demo.phone));
      setMeta({
        name: demo.name,
        email: demo.email,
        phone: demo.phone,
        rollNumber: demo.rollNumber,
        hostel: demo.hostel,
        verificationStatus: demo.verificationStatus,
      });
    }

    try {
      const ids = JSON.parse(
        window.localStorage.getItem("getyoursaarthi-mock-blocks") ?? "[]"
      ) as string[];
      setBlocks(
        ids.map((uid) => ({
          id: uid,
          againstUserId: uid,
          name: getMockStudentById(uid)?.name ?? "Blocked Student",
        }))
      );
    } catch {
      // ignore
    }
  }, [mode]);

  async function saveBasicProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);
    const phoneDigits = sanitizeIndianPhoneDigits(phone);
    if (name.trim().length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (!isValidIndianPhone(phoneDigits)) {
      setError("Enter a valid 10-digit Indian WhatsApp number (starts with 6–9).");
      return;
    }
    const formattedPhone = `+91${phoneDigits}`;

    setSaving(true);
    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 250));
        const existing = readDemoUser();
        if (existing) {
          saveDemoUser({ ...existing, name: name.trim(), phone: formattedPhone });
        }
        setMeta((p) => ({ ...p, name: name.trim(), phone: formattedPhone }));
        setSavedNotice("Profile details updated.");
        return;
      }

      const res = await fetch("/api/profile/basic", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: formattedPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update profile.");
      setMeta((p) => ({ ...p, name: data.user.name, phone: data.user.phone }));
      setSavedNotice("Profile details updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUnblock(againstUserId: string) {
    if (mode === "preview") {
      const next = blocks.filter((b) => b.againstUserId !== againstUserId);
      setBlocks(next);
      try {
        window.localStorage.setItem(
          "getyoursaarthi-mock-blocks",
          JSON.stringify(next.map((b) => b.againstUserId))
        );
      } catch {
        // ignore
      }
      return;
    }

    const res = await fetch(
      `/api/moderation/block?againstUserId=${encodeURIComponent(againstUserId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setBlocks((prev) => prev.filter((b) => b.againstUserId !== againstUserId));
    }
  }

  async function handleDeleteAccount() {
    setError(null);
    if (confirmText.trim().toUpperCase() !== "DELETE") {
      setError('Type "DELETE" exactly to confirm permanent account deletion.');
      return;
    }

    setDeleting(true);
    try {
      if (mode === "preview") {
        await new Promise((r) => window.setTimeout(r, 350));
        clearDemoUser();
        clearOnboardingDraft();
        clearQuestionnaireDraft();
        window.localStorage.removeItem("getyoursaarthi-saved-profile");
        window.localStorage.removeItem("getyoursaarthi-mock-sent-requests");
        window.localStorage.removeItem("getyoursaarthi-mock-blocks");
        window.localStorage.removeItem("getyoursaarthi-mock-group-size");
        router.push("/sign-in");
        return;
      }

      const res = await fetch("/api/account/delete", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Could not delete account.");
      }
      router.push("/sign-in");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete account.");
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
          Profile & Safety Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Edit your profile, manage blocked students, or delete your account.
        </p>
      </div>

      {/* Edit Profile */}
      <section className="saarthi-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold">Edit profile</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Roll number and hostel are locked after admin verification.
            </p>
          </div>
          <Link
            href="/questionnaire"
            className="saarthi-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <ClipboardList className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
            Edit questionnaire
          </Link>
        </div>

        <form onSubmit={saveBasicProfile} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-name"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]"
              >
                Full name
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="saarthi-input"
              />
            </div>
            <div>
              <label
                htmlFor="settings-phone"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]"
              >
                WhatsApp number (India)
              </label>
              <div className="flex items-stretch overflow-hidden rounded-[0.85rem] border border-[var(--border-strong)] bg-[var(--surface)] transition focus-within:border-[var(--accent-amber)] focus-within:shadow-[0_0_0_3px_rgba(217,130,43,0.2)]">
                <span className="inline-flex shrink-0 items-center border-r border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  +91
                </span>
                <input
                  id="settings-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  pattern="[6-9][0-9]{9}"
                  value={phone}
                  onChange={(e) => setPhone(sanitizeIndianPhoneDigits(e.target.value))}
                  placeholder="9876543210"
                  className="w-full bg-transparent px-3 py-2.5 text-[0.95rem] tabular-nums text-[var(--text-primary)] outline-none"
                />
              </div>
            </div>
          </div>

          <dl className="grid gap-3 rounded-2xl bg-[var(--surface-subtle)] p-4 text-xs sm:grid-cols-3">
            <div>
              <dt className="font-bold uppercase text-[var(--text-muted)]">Roll No</dt>
              <dd className="mt-0.5 font-bold tabular-nums">{meta.rollNumber || "—"}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase text-[var(--text-muted)]">Hostel</dt>
              <dd className="mt-0.5 font-bold">{meta.hostel || "—"}</dd>
            </div>
            <div>
              <dt className="font-bold uppercase text-[var(--text-muted)]">Status</dt>
              <dd className="mt-0.5 font-bold text-[var(--success)]">
                {meta.verificationStatus}
              </dd>
            </div>
          </dl>

          {savedNotice && (
            <p className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--success-soft)] px-3.5 py-2 text-xs font-bold text-[var(--success)]">
              <Check className="h-4 w-4" /> {savedNotice}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="saarthi-btn-primary px-5 py-2.5 text-sm disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      {/* Privacy assurances */}
      <section className="saarthi-card p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
          <ShieldCheck className="h-5 w-5 text-[var(--success)]" />
          Privacy protections
        </h2>
        <div className="mt-3 grid gap-2.5 text-xs text-[var(--text-muted)] sm:grid-cols-2">
          <div className="flex items-start gap-2 rounded-xl bg-[var(--bg)] p-3 border border-[var(--border)]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
            <span>
              <strong className="text-[var(--text-primary)]">Private habits:</strong>{" "}
              Religion, smoking, and drinking answers are never shown to anyone.
            </span>
          </div>
          <div className="flex items-start gap-2 rounded-xl bg-[var(--bg)] p-3 border border-[var(--border)]">
            <Ban className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
            <span>
              <strong className="text-[var(--text-primary)]">Two-way blocks:</strong>{" "}
              Blocked students never see each other or share a room group.
            </span>
          </div>
        </div>
      </section>

      {/* Blocked Students + Report trigger */}
      <section className="saarthi-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
            <Ban className="h-5 w-5 text-[var(--text-muted)]" />
            Blocked students ({blocks.length})
          </h2>
          {mode === "preview" && (
            <button
              type="button"
              onClick={() => setShowModDemo(true)}
              className="saarthi-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[var(--danger)]"
            >
              <Flag className="h-3.5 w-3.5" /> Try Block / Report modal
            </button>
          )}
        </div>

        {blocks.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            You haven&apos;t blocked anyone. You can block or report a student
            from any profile or room group.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {blocks.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm"
              >
                <span className="font-bold">{b.name}</span>
                <button
                  type="button"
                  onClick={() => handleUnblock(b.againstUserId)}
                  className="text-xs font-bold text-[var(--accent-coral)] hover:underline"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Delete Account */}
      <section className="saarthi-card border-[var(--danger)]/35 p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-[var(--danger)]">
          <Trash2 className="h-5 w-5" />
          Delete account
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
          Permanently removes your name, email, phone, roll number, photo, and
          questionnaire answers, and removes you from any active room group.
          Anonymous moderation records are kept for campus safety.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder='Type "DELETE" to confirm'
            aria-label="Type DELETE to confirm account deletion"
            className="saarthi-input sm:max-w-xs"
          />
          <button
            type="button"
            disabled={deleting}
            onClick={handleDeleteAccount}
            className="rounded-[var(--radius-btn)] bg-[var(--danger)] px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {deleting ? "Deleting..." : "Delete my account"}
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs font-semibold text-[var(--danger)]">
            {error}
          </p>
        )}
      </section>

      {showModDemo && (
        <ModerationDialog
          mode={mode}
          targetUserId={MOCK_STUDENTS[2].id}
          targetName={MOCK_STUDENTS[2].name}
          onClose={() => setShowModDemo(false)}
          onSuccess={(action) => {
            if (action === "BLOCK" || mode === "preview") {
              const target = MOCK_STUDENTS[2];
              setBlocks((prev) =>
                prev.some((x) => x.againstUserId === target.id)
                  ? prev
                  : [...prev, { id: target.id, againstUserId: target.id, name: target.name }]
              );
            }
          }}
        />
      )}
    </div>
  );
}
