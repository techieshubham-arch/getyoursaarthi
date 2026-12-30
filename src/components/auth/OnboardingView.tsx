"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Lock, ShieldCheck, Upload } from "lucide-react";
import { HOSTELS_BY_GENDER } from "@/lib/constants";
import {
  isValidIndianPhone,
  isValidRollNumber,
  sanitizeIndianPhoneDigits,
  sanitizeRollDigits,
} from "@/lib/utils";
import {
  clearOnboardingDraft,
  readDemoUser,
  readOnboardingDraft,
  saveDemoUser,
  saveOnboardingDraft,
} from "@/lib/mock-store";
import { Avatar } from "@/components/Avatar";
import { ThemeToggle } from "@/components/ThemeToggle";

interface OnboardingViewProps {
  mode: "live" | "preview";
  cloudinaryEnabled: boolean;
  initial: {
    name: string;
    email: string;
    phone: string;
    gender: "MALE" | "FEMALE";
    hostel: string;
    rollNumber: string;
    photoUrl: string | null;
  };
}

interface FieldErrors {
  name?: string;
  phone?: string;
  rollNumber?: string;
  hostel?: string;
}

export function OnboardingView({
  mode,
  cloudinaryEnabled,
  initial,
}: OnboardingViewProps) {
  const router = useRouter();
  const initialGender: "MALE" | "FEMALE" =
    initial.gender === "FEMALE" ? "FEMALE" : "MALE";
  const [name, setName] = useState(initial.name || "");
  const [phone, setPhone] = useState(sanitizeIndianPhoneDigits(initial.phone || ""));
  const [gender, setGender] = useState<"MALE" | "FEMALE">(initialGender);
  const [hostel, setHostel] = useState(
    initial.hostel &&
      (HOSTELS_BY_GENDER[initialGender] as readonly string[]).includes(initial.hostel)
      ? initial.hostel
      : HOSTELS_BY_GENDER[initialGender][0]
  );
  const [rollNumber, setRollNumber] = useState(initial.rollNumber);
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial.photoUrl);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Restore saved draft or demo user details on mount
  useEffect(() => {
    const draft = readOnboardingDraft();
    const demo = mode === "preview" ? readDemoUser() : null;

    if (draft) {
      if (draft.name) setName(draft.name);
      if (draft.phone) setPhone(sanitizeIndianPhoneDigits(draft.phone));
      if (draft.gender === "MALE" || draft.gender === "FEMALE") {
        setGender(draft.gender);
        const allowed = HOSTELS_BY_GENDER[draft.gender] as readonly string[];
        if (draft.hostel && allowed.includes(draft.hostel)) {
          setHostel(draft.hostel);
        } else {
          setHostel(allowed[0]);
        }
      } else if (draft.hostel) {
        setHostel(draft.hostel);
      }
      if (draft.rollNumber) setRollNumber(sanitizeRollDigits(draft.rollNumber));
    } else if (demo) {
      setName(demo.name || initial.name);
      setPhone(sanitizeIndianPhoneDigits(demo.phone || ""));
      setGender(demo.gender || "MALE");
      setHostel(demo.hostel || HOSTELS_BY_GENDER[demo.gender || "MALE"][0]);
      setRollNumber(sanitizeRollDigits(demo.rollNumber || ""));
      setPhotoUrl(demo.photoUrl);
    }
    setHydrated(true);
  }, [initial.name, mode]);

  // Persist draft cleanly while editing
  useEffect(() => {
    if (!hydrated) return;
    saveOnboardingDraft({ name, phone, gender, hostel, rollNumber });
    setDraftSaved(true);
    const t = window.setTimeout(() => setDraftSaved(false), 1600);
    return () => window.clearTimeout(t);
  }, [hydrated, name, phone, gender, hostel, rollNumber]);

  function handleGenderChange(next: "MALE" | "FEMALE") {
    setGender(next);
    const allowed = HOSTELS_BY_GENDER[next] as readonly string[];
    if (!allowed.includes(hostel)) {
      setHostel(allowed[0]);
    }
  }

  function validate(): FieldErrors {
    const errs: FieldErrors = {};
    if (name.trim().length < 2) {
      errs.name = "Please enter your full name (at least 2 characters).";
    }
    const cleanPhone = sanitizeIndianPhoneDigits(phone);
    if (!isValidIndianPhone(cleanPhone)) {
      errs.phone = "Enter a valid 10-digit Indian WhatsApp number (starts with 6–9).";
    }
    const cleanRoll = sanitizeRollDigits(rollNumber);
    if (!isValidRollNumber(cleanRoll)) {
      errs.rollNumber = "Roll number must be exactly 9 digits (numbers only).";
    }
    const allowed = HOSTELS_BY_GENDER[gender] as readonly string[];
    if (!allowed.includes(hostel)) {
      errs.hostel = "Select a hostel matching your gender group.";
    }
    return errs;
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 4 * 1024 * 1024) {
      setServerError("Please pick an image file smaller than 4 MB.");
      return;
    }

    if (mode === "preview" || !cloudinaryEnabled) {
      // Local instant preview only (never uploaded in preview mode)
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") setPhotoUrl(reader.result);
      };
      reader.readAsDataURL(file);
      return;
    }

    setUploading(true);
    setServerError(null);
    try {
      const sigRes = await fetch("/api/cloudinary/sign", { method: "POST" });
      const sig = await sigRes.json();
      if (!sigRes.ok) throw new Error(sig.error || "Upload unavailable.");

      const form = new FormData();
      form.append("file", file);
      form.append("api_key", sig.apiKey);
      form.append("timestamp", String(sig.timestamp));
      form.append("signature", sig.signature);
      form.append("folder", sig.folder);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
        { method: "POST", body: form }
      );
      const uploaded = await uploadRes.json();
      if (!uploadRes.ok || !uploaded.secure_url) {
        throw new Error("Could not upload photo.");
      }
      setPhotoUrl(uploaded.secure_url);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const phoneDigits = sanitizeIndianPhoneDigits(phone);
    const formattedPhone = `+91${phoneDigits}`;
    const cleanRoll = sanitizeRollDigits(rollNumber);

    setSubmitting(true);
    try {
      if (mode === "preview") {
        // Brief cosy transition feel
        await new Promise((r) => window.setTimeout(r, 450));
        saveDemoUser({
          name: name.trim(),
          email: initial.email || "student.demo@gmail.com",
          phone: formattedPhone,
          gender,
          hostel,
          rollNumber: cleanRoll,
          photoUrl,
          verificationStatus: "PENDING",
          submittedAt: new Date().toISOString(),
        });
        clearOnboardingDraft();
        router.push("/pending");
        return;
      }

      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: formattedPhone,
          gender,
          hostel,
          rollNumber: cleanRoll,
          photoUrl: photoUrl || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save your details.");
      clearOnboardingDraft();
      router.push("/pending");
      router.refresh();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Full-width Header matching laptop shell */}
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2.5">
            <Link
              href="/sign-in"
              aria-label="Back to sign in"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--accent-amber)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link href="/" className="saarthi-brand font-display text-base font-extrabold tracking-tight">
              GetYour<span className="text-[var(--accent-coral)]">Saarthi</span>
            </Link>
          </div>

          {/* Centered stepper on laptop/tablet */}
          <div className="hidden items-center gap-2 text-xs font-bold text-[var(--text-muted)] md:flex">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--success)] text-white">
              <Check className="h-3.5 w-3.5" />
            </span>
            <span>Signed in</span>
            <span className="h-px w-10 bg-[var(--accent-coral)]" />
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-coral)] text-white dark:text-[#121226]">
              2
            </span>
            <span className="text-[var(--text-primary)]">Your details</span>
          </div>

          <div className="flex items-center gap-2.5">
            {draftSaved && (
              <span className="hidden rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-muted)] sm:inline">
                Draft saved
              </span>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-6 pb-12 lg:py-8">
        <div className="w-full">
          {/* Mobile-only step indicator */}
          <div className="mb-5 flex items-center justify-center gap-2 text-xs font-bold text-[var(--text-muted)] md:hidden">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--success)] text-white">
              <Check className="h-3.5 w-3.5" />
            </span>
            <span>Signed in</span>
            <span className="h-px w-8 bg-[var(--accent-coral)]" />
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-coral)] text-white dark:text-[#121226]">
              2
            </span>
            <span className="text-[var(--text-primary)]">Your details</span>
          </div>

          {/* Laptop Split Layout — zero scrolling on desktop */}
          <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left Info & Avatar Preview Column */}
            <aside className="flex flex-col justify-between gap-5 lg:col-span-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--accent-amber-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-amber)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Quick student check
                </span>
                <h1 className="mt-3 font-display text-3xl font-extrabold leading-[1.12] tracking-tight lg:text-[38px]">
                  Tell us about your{" "}
                  <span className="text-[var(--accent-coral)]">hostel.</span>
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-muted)] lg:text-[15px]">
                  Our admin checks these details against college records or your
                  ID before unlocking matches.
                </p>
              </div>

              {/* Photo uploader card */}
              <div className="saarthi-card flex items-center gap-4 p-4 lg:p-5">
                <Avatar name={name || "Student"} photoUrl={photoUrl} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-base font-extrabold">
                    {name.trim() || "Your Name"}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {hostel} · {gender === "MALE" ? "Boys" : "Girls"} Hostel
                  </p>
                  <label className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-bold transition hover:border-[var(--accent-amber)]">
                    <Upload className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                    {uploading
                      ? "Uploading..."
                      : photoUrl
                        ? "Change photo"
                        : "Add photo (optional)"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Privacy & verification checklist */}
              <ul className="hidden space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/70 p-4 text-xs text-[var(--text-muted)] lg:block">
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-[var(--success)]" />
                  <span>
                    <strong className="text-[var(--text-primary)]">9-digit roll number</strong> verified against college hostel records.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
                  <span>
                    <strong className="text-[var(--text-primary)]">WhatsApp number</strong> stays hidden until all required members accept.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent-coral)]" />
                  <span>
                    Matched <strong className="text-[var(--text-primary)]">only within your hostel group</strong> for 3-person rooms.
                  </span>
                </li>
              </ul>
            </aside>

            {/* Right Wide Form Card */}
            <section className="saarthi-card flex flex-col justify-center p-6 sm:p-7 lg:col-span-7 lg:p-8">
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* Row 1: Full Name */}
                <div>
                  <label
                    htmlFor="student-name"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]"
                  >
                    Full name
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                    }}
                    placeholder="e.g., Aarav Sharma"
                    aria-invalid={Boolean(fieldErrors.name)}
                    className="saarthi-input"
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs font-semibold text-[var(--danger)]">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                {/* Row 2: WhatsApp + Roll Number */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="student-phone"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]"
                    >
                      WhatsApp number (India)
                    </label>
                    <div className="flex items-stretch overflow-hidden rounded-[0.85rem] border border-[var(--border-strong)] bg-[var(--surface)] transition focus-within:border-[var(--accent-amber)] focus-within:shadow-[0_0_0_3px_rgba(217,130,43,0.2)]">
                      <span className="inline-flex shrink-0 items-center border-r border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                        +91
                      </span>
                      <input
                        id="student-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        pattern="[6-9][0-9]{9}"
                        value={phone}
                        onChange={(e) => {
                          const next = sanitizeIndianPhoneDigits(e.target.value);
                          setPhone(next);
                          if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: undefined }));
                        }}
                        placeholder="9876543210"
                        aria-invalid={Boolean(fieldErrors.phone)}
                        className="w-full bg-transparent px-3 py-2.5 text-[0.95rem] tabular-nums text-[var(--text-primary)] outline-none"
                      />
                    </div>
                    {fieldErrors.phone ? (
                      <p className="mt-1 text-xs font-semibold text-[var(--danger)]">
                        {fieldErrors.phone}
                      </p>
                    ) : (
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <Lock className="h-3 w-3 shrink-0 text-[var(--accent-amber)]" />
                        10 digits · Hidden until all accept
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="student-roll"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]"
                    >
                      Roll number (9 digits)
                    </label>
                    <input
                      id="student-roll"
                      type="text"
                      inputMode="numeric"
                      maxLength={9}
                      pattern="[0-9]{9}"
                      value={rollNumber}
                      onChange={(e) => {
                        const next = sanitizeRollDigits(e.target.value);
                        setRollNumber(next);
                        if (fieldErrors.rollNumber) {
                          setFieldErrors((p) => ({ ...p, rollNumber: undefined }));
                        }
                      }}
                      placeholder="230101042"
                      aria-invalid={Boolean(fieldErrors.rollNumber)}
                      className="saarthi-input tabular-nums"
                    />
                    {fieldErrors.rollNumber ? (
                      <p className="mt-1 text-xs font-semibold text-[var(--danger)]">
                        {fieldErrors.rollNumber}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        Numbers only · {rollNumber.length}/9 digits
                      </p>
                    )}
                  </div>
                </div>

                {/* Row 3: Gender Group + Hostel side by side on laptop */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <fieldset>
                    <legend className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                      Gender group
                    </legend>
                    <div className="grid grid-cols-2 gap-2">
                      {(["MALE", "FEMALE"] as const).map((option) => {
                        const active = gender === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => handleGenderChange(option)}
                            aria-pressed={active}
                            className={`flex items-center justify-center gap-1.5 rounded-[0.85rem] border px-3 py-2.5 text-sm font-bold transition ${
                              active
                                ? "border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]"
                                : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent-amber)]"
                            }`}
                          >
                            {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                            <span>{option === "MALE" ? "Boys" : "Girls"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div>
                    <label
                      htmlFor="student-hostel"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]"
                    >
                      Your hostel
                    </label>
                    <select
                      id="student-hostel"
                      value={hostel}
                      onChange={(e) => {
                        setHostel(e.target.value);
                        if (fieldErrors.hostel) setFieldErrors((p) => ({ ...p, hostel: undefined }));
                      }}
                      className="saarthi-input"
                    >
                      {HOSTELS_BY_GENDER[gender].map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.hostel && (
                      <p className="mt-1 text-xs font-semibold text-[var(--danger)]">
                        {fieldErrors.hostel}
                      </p>
                    )}
                  </div>
                </div>

                {serverError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-semibold text-[var(--danger)]"
                  >
                    {serverError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
                  <p className="hidden text-xs text-[var(--text-muted)] sm:block">
                    Next: Admin approves your hostel group
                  </p>
                  <button
                    type="submit"
                    disabled={submitting || uploading}
                    className="saarthi-btn-primary inline-flex w-full items-center justify-center gap-2 px-7 py-3 text-sm sm:w-auto disabled:opacity-60"
                  >
                    {submitting ? "Submitting details..." : "Submit for Approval"}
                    {!submitting && <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
