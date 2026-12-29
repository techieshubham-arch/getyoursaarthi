"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  Inbox,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SignOutButton } from "./SignOutButton";
import { ThemeToggle } from "./ThemeToggle";
import { AdminNotificationBell } from "./admin/AdminNotificationBell";

interface NavbarProps {
  userName: string;
  hostel: string | null;
  role: "STUDENT" | "ADMIN";
  verified: boolean;
  isPreview?: boolean;
}

export function Navbar({ userName, hostel, role, verified, isPreview = false }: NavbarProps) {
  const pathname = usePathname();

  const studentLinks = [
    { href: "/feed", label: "Matches", icon: Sparkles },
    { href: "/requests", label: "Requests", icon: Inbox },
    { href: "/group", label: "My Room", icon: Users },
    { href: "/questionnaire", label: "Form", icon: ClipboardList },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  const isOnAdminPage = pathname === "/admin" || pathname.startsWith("/admin/");
  const isAdminSession = role === "ADMIN";
  const showAdminBell = isAdminSession;
  const hideStudentNav = isAdminSession || isOnAdminPage;

  const links = hideStudentNav
    ? []
    : verified
      ? studentLinks
      : [{ href: "/settings", label: "Settings", icon: Settings }];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link
            href={hideStudentNav ? "/admin" : verified ? "/feed" : "/pending"}
            className="flex items-center gap-2.5"
          >
            <span className="saarthi-brand font-display text-base font-extrabold tracking-tight text-[var(--text-primary)] sm:text-lg">
              GetYour<span className="text-[var(--accent-coral)]">Saarthi</span>
            </span>
            {hideStudentNav ? (
              <span className="hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--accent-amber-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-amber)] sm:inline-flex">
                <ShieldCheck className="h-3 w-3" />
                Admin Portal
              </span>
            ) : hostel ? (
              <span className="hidden rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] sm:inline-flex">
                {hostel}
              </span>
            ) : null}
          </Link>

          {!hideStudentNav && (
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
              {links.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
                      active
                        ? "bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2">
            {showAdminBell && <AdminNotificationBell isPreview={isPreview} />}
            <ThemeToggle />
            <span className="hidden text-sm font-semibold text-[var(--text-primary)] lg:inline">
              {userName.split(" ")[0]}
            </span>
            {!isPreview && <SignOutButton />}
          </div>
        </div>
      </header>

      {/* Mobile bottom navigation (students only) */}
      {!hideStudentNav && links.length > 0 && (
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md md:hidden"
        >
          <div className="flex items-center justify-around px-1 py-1.5">
            {links.slice(0, 5).map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-colors",
                    active
                      ? "text-[var(--accent-coral)]"
                      : "text-[var(--text-muted)]"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
