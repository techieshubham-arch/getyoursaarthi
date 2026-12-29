import type { Prisma } from "@prisma/client";

type TxClient = Prisma.TransactionClient;

/**
 * Cancels all pending requests involving any of the given users or groups.
 */
export async function cancelPendingRequestsTx(
  tx: TxClient,
  opts: { userIds?: string[]; groupIds?: string[] }
) {
  const userIds = opts.userIds ?? [];
  const groupIds = opts.groupIds ?? [];
  const orClauses: Prisma.RequestWhereInput[] = [];

  if (userIds.length > 0) {
    orClauses.push(
      { fromUserId: { in: userIds } },
      { targetUserId: { in: userIds } },
      { approvals: { some: { userId: { in: userIds } } } }
    );
  }
  if (groupIds.length > 0) {
    orClauses.push({ targetGroupId: { in: groupIds } });
  }
  if (orClauses.length === 0) return;

  await tx.request.updateMany({
    where: {
      status: "PENDING",
      OR: orClauses,
    },
    data: {
      status: "CANCELLED",
      resolvedAt: new Date(),
    },
  });
}

/**
 * Removes a user from their current group (if any):
 * - If group drops 3 -> 2: reopens group to OPEN so it reappears in the feed.
 * - If group drops 2 -> 1 (or 0): auto-dissolves group and returns the remaining user to solo.
 * - Cancels any pending requests involving the affected group.
 */
export async function leaveCurrentGroupTx(tx: TxClient, userId: string) {
  const membership = await tx.groupMember.findUnique({
    where: { userId },
    include: {
      group: {
        include: { members: true },
      },
    },
  });

  if (!membership) return { leftGroup: false, status: null as string | null };

  const groupId = membership.groupId;

  // Cancel any pending group requests since membership is changing
  await cancelPendingRequestsTx(tx, { groupIds: [groupId] });

  await tx.groupMember.delete({
    where: { id: membership.id },
  });

  const remaining = await tx.groupMember.findMany({
    where: { groupId },
  });

  if (remaining.length <= 1) {
    // Auto-dissolve when dropping from 2 -> 1
    if (remaining.length > 0) {
      await tx.groupMember.deleteMany({ where: { groupId } });
    }
    await tx.group.update({
      where: { id: groupId },
      data: { status: "DISSOLVED" },
    });
    return { leftGroup: true, status: "DISSOLVED" as const };
  }

  // Reopen 3 -> 2 group so it reappears in the feed with 1 free slot
  await tx.group.update({
    where: { id: groupId },
    data: { status: "OPEN" },
  });
  return { leftGroup: true, status: "OPEN" as const };
}
