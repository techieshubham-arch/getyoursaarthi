import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { hasAnyBlockBetween } from "@/lib/moderation";
import { computePairMatch } from "@/lib/matching";
import { sanitizePublicSetA, type ProfileAnswers } from "@/lib/questionnaire";
import {
  ProfileView,
  buildSafeCategoryBreakdown,
} from "@/components/profile/ProfileView";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await getCurrentUser();

  if (!viewer) {
    return <ProfileView mode="preview" studentId={id} />;
  }

  if (viewer.role !== "ADMIN") {
    if (!viewer.phone || !viewer.gender || !viewer.hostel || !viewer.rollNumber) {
      redirect("/onboarding");
    }
    if (!viewer.verified || viewer.verificationStatus !== "APPROVED") {
      redirect("/pending");
    }
  }

  if (id === viewer.id) notFound();

  const target = await prisma.user.findUnique({
    where: { id },
    include: {
      profile: true,
      groupMember: {
        include: {
          group: { include: { members: { select: { userId: true } } } },
        },
      },
    },
  });

  if (
    !target ||
    target.deletedAt ||
    !target.verified ||
    target.verificationStatus !== "APPROVED" ||
    target.role !== "STUDENT"
  ) {
    notFound();
  }

  if (
    viewer.role !== "ADMIN" &&
    (target.gender !== viewer.gender || target.hostel !== viewer.hostel)
  ) {
    notFound();
  }

  const viewerMemberIds =
    viewer.groupMember && viewer.groupMember.group.status !== "DISSOLVED"
      ? viewer.groupMember.group.members.map((m) => m.userId)
      : [viewer.id];
  const targetMemberIds =
    target.groupMember && target.groupMember.group.status !== "DISSOLVED"
      ? target.groupMember.group.members.map((m) => m.userId)
      : [target.id];

  if (await hasAnyBlockBetween(viewerMemberIds, targetMemberIds)) {
    notFound();
  }

  const sameGroup = Boolean(
    viewer.groupMember &&
      target.groupMember &&
      viewer.groupMember.groupId === target.groupMember.groupId &&
      viewer.groupMember.group.status !== "DISSOLVED"
  );

  const targetAnswers = target.profile?.isComplete
    ? ({
        setA: target.profile.setA,
        setB: target.profile.setB,
        dealbreakers: target.profile.dealbreakers,
      } as ProfileAnswers)
    : null;
  const viewerAnswers = viewer.profile?.isComplete
    ? ({
        setA: viewer.profile.setA,
        setB: viewer.profile.setB,
        dealbreakers: viewer.profile.dealbreakers,
      } as ProfileAnswers)
    : null;

  const match =
    viewerAnswers && targetAnswers
      ? computePairMatch(viewerAnswers, targetAnswers)
      : null;

  const categories =
    viewerAnswers && targetAnswers
      ? buildSafeCategoryBreakdown(viewerAnswers, targetAnswers)
      : [];

  const viewerInOpenGroup = Boolean(
    viewer.groupMember &&
      viewer.groupMember.group.status === "OPEN" &&
      viewer.groupMember.group.members.length === 2
  );

  return (
    <ProfileView
      mode="live"
      studentId={id}
      viewerInOpenGroup={viewerInOpenGroup}
      initialProfile={{
        id: target.id,
        name: target.name,
        photoUrl: target.photoUrl ?? target.image ?? null,
        hostel: target.hostel,
        phone: sameGroup ? target.phone : null,
        inSameGroup: sameGroup,
        groupStatus:
          target.groupMember && target.groupMember.group.status !== "DISSOLVED"
            ? {
                groupId: target.groupMember.groupId,
                status: target.groupMember.group.status,
                memberCount: target.groupMember.group.members.length,
              }
            : null,
        answers: targetAnswers ? sanitizePublicSetA(targetAnswers.setA) : null,
        match: match
          ? {
              score: match.score,
              sharedTags: match.sharedTags,
              passesBothDealbreakers: match.passesBothDealbreakers,
              isCloseMatchForYou: match.isCloseMatchForA,
            }
          : null,
        categories,
      }}
    />
  );
}
