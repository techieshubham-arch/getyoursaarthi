import { Navbar } from "@/components/Navbar";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      <Navbar
        userName={user?.name ?? "Preview Student"}
        hostel={user?.hostel ?? "Neelkanth"}
        role={user?.role ?? "STUDENT"}
        verified={user?.verified ?? true}
        isPreview={!user}
      />
      <main className="mx-auto max-w-6xl px-4 py-6 pb-24 md:py-8 md:pb-12">
        {children}
      </main>
    </div>
  );
}
