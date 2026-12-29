"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { signIn } from "@/lib/auth-client";
import { ThemeToggle } from "@/components/ThemeToggle";
import { readDemoUser, saveDemoUser } from "@/lib/mock-store";
import { HOSTELS_BY_GENDER } from "@/lib/constants";

interface SignInViewProps {
  googleConfigured: boolean;
}

export function SignInView({ googleConfigured }: SignInViewProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleLogin() {
    if (!googleConfigured) {
      setError(
        "Google sign-in isn't connected yet in this preview. Use \"Continue in Preview Mode\" below to continue."
      );
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await signIn.social({
        provider: "google",
        callbackURL: "/onboarding",
      });
      if (result?.error) {
        setError(result.error.message || "Could not start Google sign-in.");
        setLoading(false);
      }
    } catch {
      setError("Could not reach Google sign-in. Please check your connection and try again.");
      setLoading(false);
    }
  }

  function handleDemoSignIn() {
    setDemoLoading(true);
    setError(null);
    const existing = readDemoUser();
    if (!existing) {
      saveDemoUser({
        name: "",
        email: "student.demo@gmail.com",
        phone: "",
        gender: "MALE",
        hostel: HOSTELS_BY_GENDER.MALE[0],
        rollNumber: "",
        photoUrl: null,
        verificationStatus: "PENDING",
        submittedAt: new Date().toISOString(),
      });
    }
    router.push("/onboarding");
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Full-width Header matching Landing & Onboarding */}
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label="Back to home"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--accent-amber)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link href="/" className="font-display text-base font-extrabold tracking-tight sm:text-lg">
              GetYour<span className="text-[var(--accent-coral)]">Saarthi</span>
            </Link>
          </div>

          {/* Centered Stepper on tablet/laptop */}
          <div className="hidden items-center gap-2 text-xs font-bold text-[var(--text-muted)] md:flex">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-coral)] text-white dark:text-[#121226]">
              1
            </span>
            <span className="text-[var(--text-primary)]">Sign in</span>
            <span className="h-px w-10 bg-[var(--border-strong)]" />
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-strong)]">
              2
            </span>
            <span>Your details</span>
          </div>

          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-6 pb-12 lg:py-8">
        <div className="w-full">
          {/* Mobile-only step indicator */}
          <div className="mb-5 flex items-center justify-center gap-2 text-xs font-bold text-[var(--text-muted)] md:hidden">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-coral)] text-white dark:text-[#121226]">
              1
            </span>
            <span className="text-[var(--text-primary)]">Sign in</span>
            <span className="h-px w-8 bg-[var(--border-strong)]" />
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-strong)]">
              2
            </span>
            <span>Your details</span>
          </div>

          {/* Clean centered sign-in card */}
          <div className="mx-auto w-full max-w-md">
            <section className="saarthi-card p-6 sm:p-8 lg:p-9">
              <div className="flex flex-col items-center text-center">
                <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[30px] lg:leading-[1.15]">
                  Sign in to find your{" "}
                  <span className="text-[var(--accent-coral)]">Saarthi</span>
                </h1>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
                  Use any Google account to get started. Next, you’ll submit
                  your 9-digit roll number and hostel for quick admin approval.
                </p>
              </div>

                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading || demoLoading}
                    className="flex w-full items-center justify-center gap-3 rounded-[var(--radius-btn)] border border-[var(--border-strong)] bg-[var(--surface)] px-5 py-3.5 text-sm font-bold text-[var(--text-primary)] transition hover:border-[var(--accent-amber)] hover:bg-[var(--surface-subtle)] disabled:opacity-60"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    {loading ? "Connecting to Google..." : "Continue with Google"}
                  </button>

                  <button
                    type="button"
                    onClick={handleDemoSignIn}
                    disabled={loading || demoLoading}
                    className="saarthi-btn-primary flex w-full items-center justify-center gap-2 px-5 py-3.5 text-sm disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    {demoLoading ? "Opening details..." : "Continue in Preview Mode"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                {!googleConfigured && (
                  <p className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--accent-amber-soft)] px-3.5 py-2 text-center text-xs font-medium text-[var(--accent-amber)] lg:text-left">
                    UI preview mode active — explore every screen without Google
                    keys or a database.
                  </p>
                )}

                {error && (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--danger)]"
                  >
                    {error}
                  </p>
                )}

                <div className="mt-6 grid gap-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)] sm:grid-cols-2">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    Admin-verified students only
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Lock className="h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
                    WhatsApp locked until all accept
                  </span>
                </div>
              </section>
          </div>
        </div>
      </main>
    </div>
  );
}
