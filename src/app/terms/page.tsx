import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Terms of Service | GetYourSaarthi",
  description:
    "Guidelines and terms for using GetYourSaarthi to form 3-person hostel rooms.",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              aria-label="Back to home"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-[var(--accent-amber)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link
              href="/"
              className="saarthi-brand font-display text-base font-extrabold tracking-tight sm:text-lg"
            >
              GetYour<span className="text-[var(--accent-coral)]">Saarthi</span>
            </Link>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:py-12">
        <article className="saarthi-card space-y-6 p-6 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-amber)]">
            <FileText className="h-4 w-4" />
            Usage Guidelines
          </div>

          <header className="space-y-2 border-b border-[var(--border)] pb-5">
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Terms of Service
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Last updated: December 29, 2026
            </p>
          </header>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              1. Eligibility & accurate details
            </h2>
            <p>
              GetYourSaarthi is intended exclusively for college hostellers
              forming 3-person rooms. You agree to submit your own accurate
              name, Indian WhatsApp number, gender, hostel, and 9-digit roll
              number for admin verification.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              2. Roommate group rules
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>You may belong to only one active group at a time.</li>
              <li>
                All required members must accept before a group is formed or a
                third member joins.
              </li>
              <li>
                Two separate 2-person groups cannot merge in version 1.
              </li>
              <li>
                Official room allotment remains governed by college hostel
                administration.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              3. Respectful conduct & safety
            </h2>
            <p>
              Harassment, impersonation, fake roll numbers, or misuse of another
              student&apos;s contact information is strictly prohibited. You may
              block or report abusive behavior at any time. Administrators may
              suspend verification pending review.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              4. Changes to the service
            </h2>
            <p>
              As a student roommate-matching pilot, features and matching
              weights may be updated based on hosteller feedback.
            </p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5 text-xs text-[var(--text-muted)]">
            <span>By using GetYourSaarthi, you agree to these terms.</span>
            <Link
              href="/privacy"
              className="font-semibold text-[var(--accent-coral)] hover:underline"
            >
              View Privacy Policy →
            </Link>
          </footer>
        </article>
      </main>
    </div>
  );
}
