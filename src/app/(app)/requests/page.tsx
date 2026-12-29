import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { RequestsView } from "@/components/requests/RequestsView";
import type { RequestDTO } from "@/components/RequestsClient";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <RequestsView mode="preview" currentUserId="me" initialRequests={[]} />
    );
  }

  if (user.role !== "ADMIN") {
    if (!user.phone || !user.gender || !user.hostel || !user.rollNumber) {
      redirect("/onboarding");
    }
    if (!user.verified || user.verificationStatus !== "APPROVED") {
      redirect("/pending");
    }
  }

  const activeGroup =
    user.groupMember && user.groupMember.group.status !== "DISSOLVED"
      ? user.groupMember.group
      : null;

  const raw = await prisma.request.findMany({
    where: {
      OR: [
        { fromUserId: user.id },
        { targetUserId: user.id },
        { approvals: { some: { userId: user.id } } },
        ...(activeGroup ? [{ targetGroupId: activeGroup.id }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      fromUser: { select: { id: true, name: true, photoUrl: true, image: true } },
      targetUser: { select: { id: true, name: true, photoUrl: true, image: true } },
      targetGroup: {
        select: {
          id: true,
          status: true,
          members: {
            select: {
              user: { select: { id: true, name: true, photoUrl: true, image: true } },
            },
          },
        },
      },
      approvals: {
        select: {
          userId: true,
          decision: true,
          user: { select: { id: true, name: true, photoUrl: true, image: true } },
        },
      },
    },
  });

  const initialRequests: RequestDTO[] = raw.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <RequestsView
      mode="live"
      currentUserId={user.id}
      initialRequests={initialRequests}
    />
  );
}
