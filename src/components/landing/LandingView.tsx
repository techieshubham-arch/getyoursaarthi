import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ScrollVideoShowcase } from "@/components/landing/ScrollVideoShowcase";

export function LandingView() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Floating frosted header themed for both Light & Dark mode */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md transition-colors duration-200">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center">
            <span className="font-display text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
              GetYour<span className="text-[var(--accent-coral)]">Saarthi</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/sign-in"
              className="saarthi-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
            >
              Find my Saarthi
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Full-bleed scroll-driven video story */}
      <main className="w-full">
        <ScrollVideoShowcase />
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-8 text-[var(--text-muted)] transition-colors duration-200">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center text-xs sm:flex-row sm:px-6">
          <span>
            <strong className="text-[var(--text-primary)]">GetYourSaarthi</strong> — Find your perfect roommate
          </span>
          <span>Made for college hostellers · Privacy first</span>
        </div>
      </footer>
    </div>
  );
}
