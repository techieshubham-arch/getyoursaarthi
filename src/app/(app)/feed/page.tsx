import Link from "next/link";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { getCurrentUser } from "@/lib/session";
import { getMatchFeedForUser } from "@/lib/feed";
import { FeedView } from "@/components/feed/FeedView";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;
  const page = Number(params.page ?? "1") || 1;

  if (user) {
    if (user.role === "ADMIN" && (!user.gender || !user.hostel)) {
      return (
        <div className="saarthi-card mx-auto max-w-xl p-8 text-center">
          <h1 className="font-display text-2xl font-extrabold">
            Admin account active
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Open the Admin portal to verify students and review safety reports.
          </p>
          <Link href="/admin" className="saarthi-btn-primary mt-5 inline-block px-5 py-2.5 text-sm">
            Open Admin Portal
          </Link>
        </div>
      );
    }

    if (!user.phone || !user.gender || !user.hostel || !user.rollNumber) {
      redirect("/onboarding");
    }
    if (!user.verified || user.verificationStatus !== "APPROVED") {
      redirect("/pending");
    }

    const feed = await getMatchFeedForUser(user.id, page, 20);

    if (feed.viewerState === "NEEDS_PROFILE") {
      return (
        <div className="saarthi-card mx-auto max-w-xl p-10 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-[var(--accent-coral)]" />
          <h1 className="mt-3 font-display text-2xl font-extrabold">
            Complete your questionnaire first
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Answer 15 quick lifestyle cards to unlock your ranked roommate matches.
          </p>
          <Link href="/questionnaire" className="saarthi-btn-primary mt-6 inline-block px-6 py-3 text-sm">
            Start Questionnaire
          </Link>
        </div>
      );
    }

    if (feed.viewerState === "FULL_GROUP") {
      return (
        <div className="saarthi-card mx-auto max-w-xl p-10 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--success)]" />
          <h1 className="mt-3 font-display text-2xl font-extrabold">
            Your 3/3 room is complete!
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Full groups leave the feed automatically. Open My Room to see your
            roommates&apos; phone numbers.
          </p>
          <Link href="/group" className="saarthi-btn-primary mt-6 inline-block px-6 py-3 text-sm">
            Open My Room
          </Link>
        </div>
      );
    }

    return (
      <FeedView
        mode="live"
        hostel={user.hostel}
        initialFeed={feed}
      />
    );
  }

  return <FeedView mode="preview" hostel="Neelkanth" />;
}
