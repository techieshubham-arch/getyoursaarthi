import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Privacy Policy | GetYourSaarthi",
  description:
    "How GetYourSaarthi collects, protects, and deletes college hosteller data.",
};

export default function PrivacyPage() {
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
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--success)]">
            <ShieldCheck className="h-4 w-4" />
            Student Privacy First
          </div>

          <header className="space-y-2 border-b border-[var(--border)] pb-5">
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Privacy Policy
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Last updated: December 29, 2026
            </p>
          </header>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              1. What we collect
            </h2>
            <p>
              When you sign in with Google and submit your registration, we
              collect your Google name, email address, optional profile photo,
              Indian WhatsApp number, gender, hostel group, 9-digit roll number,
              and your roommate questionnaire responses.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              2. How your answers stay private
            </h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Your <strong>religion, smoking, and drinking</strong> answers
                are used strictly on the server for compatibility scoring and
                are <strong>never</strong> shown to other students.
              </li>
              <li>
                Your <strong>WhatsApp number</strong> stays hidden until all
                required members of a roommate request mutually accept and form
                a confirmed group.
              </li>
              <li>
                You only appear to approved students within your own{" "}
                <strong>gender and hostel group</strong>.
              </li>
              <li>
                If you block another student, neither of you can see each other
                or share a group.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              3. Admin verification
            </h2>
            <p>
              College administrators review your name, email, phone number,
              gender, hostel, and roll number solely to confirm you belong to
              the hostel before granting access.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              4. Account deletion
            </h2>
            <p>
              You can permanently delete your account anytime from{" "}
              <strong>Settings</strong>. Deleting your account removes your
              personal details (name, email, phone number, roll number, photo,
              sessions, and questionnaire answers). Anonymous moderation records
              and join/deletion timestamps are retained strictly for hostel
              safety and audit history.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              5. Third-party services
            </h2>
            <p>
              GetYourSaarthi uses Google OAuth for sign-in, Neon PostgreSQL to
              store encrypted database records, and Render to host the web
              application. We never sell or share student data for advertising.
            </p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5 text-xs text-[var(--text-muted)]">
            <span>
              Questions? Contact your hostel coordinator via the admin portal.
            </span>
            <Link
              href="/terms"
              className="font-semibold text-[var(--accent-coral)] hover:underline"
            >
              View Terms of Service →
            </Link>
          </footer>
        </article>
      </main>
    </div>
  );
}
