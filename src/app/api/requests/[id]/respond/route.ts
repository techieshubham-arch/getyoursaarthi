import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiApproved } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { cancelPendingRequestsTx } from "@/lib/groups";
import { passesGroupDealbreakers } from "@/lib/matching";
import type { ProfileAnswers } from "@/lib/questionnaire";

const respondSchema = z.object({
  action: z.enum(["APPROVE", "DECLINE", "CANCEL"]),
});

function parseAnswers(profile: {
  setA: unknown;
  setB: unknown;
  dealbreakers: unknown;
}): ProfileAnswers {
  return {
    setA: profile.setA as ProfileAnswers["setA"],
    setB: profile.setB as ProfileAnswers["setB"],
    dealbreakers: (Array.isArray(profile.dealbreakers)
      ? profile.dealbreakers
      : []) as ProfileAnswers["dealbreakers"],
  };
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiApproved();
    const { id: requestId } = await context.params;
    const { action } = respondSchema.parse(await req.json());

    const result = await prisma.$transaction(async (tx) => {
      const request = await tx.request.findUnique({
        where: { id: requestId },
        include: {
          approvals: true,
        },
      });

      if (!request) {
        throw new AppError("Request not found.", 404);
      }
      if (request.status !== "PENDING") {
        throw new AppError("This request is already closed.", 409);
      }

      if (action === "CANCEL") {
        if (request.fromUserId !== user.id) {
          throw new AppError("Only the sender can cancel this request.", 403);
        }
        await tx.request.update({
          where: { id: request.id },
          data: { status: "CANCELLED", resolvedAt: new Date() },
        });
        return { status: "CANCELLED" as const };
      }

      const approval = request.approvals.find((a) => a.userId === user.id);
      if (!approval) {
        throw new AppError("You are not a party to this request.", 403);
      }

      if (action === "DECLINE") {
        await tx.requestApproval.update({
          where: { id: approval.id },
          data: { decision: "DECLINED", decidedAt: new Date() },
        });
        await tx.request.update({
          where: { id: request.id },
          data: { status: "DECLINED", resolvedAt: new Date() },
        });
        return { status: "DECLINED" as const };
      }

      // APPROVE
      if (approval.decision !== "APPROVED") {
        await tx.requestApproval.update({
          where: { id: approval.id },
          data: { decision: "APPROVED", decidedAt: new Date() },
        });
      }

      const updatedApprovals = await tx.requestApproval.findMany({
        where: { requestId: request.id },
      });
      const allApproved = updatedApprovals.every((a) => a.decision === "APPROVED");

      if (!allApproved) {
        return { status: "PENDING" as const };
      }

      // All required parties have accepted! Atomically validate invariants before committing group change.
      if (request.kind === "SOLO_TO_SOLO") {
        const userAId = request.fromUserId;
        const userBId = request.targetUserId!;
        const [uA, uB] = await Promise.all([
          tx.user.findUnique({
            where: { id: userAId },
            include: { profile: true, groupMember: true },
          }),
          tx.user.findUnique({
            where: { id: userBId },
            include: { profile: true, groupMember: true },
          }),
        ]);

        if (!uA || !uB || uA.deletedAt || uB.deletedAt || !uA.profile || !uB.profile) {
          throw new AppError("One of the students is no longer available.", 409);
        }
        if (uA.groupMember || uB.groupMember) {
          throw new AppError("One of the students has already joined another group.", 409);
        }
        if (uA.gender !== uB.gender || uA.hostel !== uB.hostel) {
          throw new AppError("Both students must be in the same gender and hostel.", 409);
        }

        const blockCount = await tx.blockReport.count({
          where: {
            type: "BLOCK",
            OR: [
              { byUserId: userAId, againstUserId: userBId },
              { byUserId: userBId, againstUserId: userAId },
            ],
          },
        });
        if (blockCount > 0) {
          throw new AppError("Request cannot be completed due to a block.", 403);
        }

        if (!passesGroupDealbreakers(parseAnswers(uA.profile), [parseAnswers(uB.profile)])) {
          throw new AppError("Dealbreakers are no longer mutually satisfied.", 409);
        }

        const group = await tx.group.create({
          data: {
            gender: uA.gender!,
            hostel: uA.hostel!,
            status: "OPEN",
            members: {
              createMany: {
                data: [{ userId: userAId }, { userId: userBId }],
              },
            },
          },
        });

        await tx.request.update({
          where: { id: request.id },
          data: { status: "ACCEPTED", resolvedAt: new Date() },
        });

        // Cancel other pending requests involving either newly grouped student
        await cancelPendingRequestsTx(tx, { userIds: [userAId, userBId] });

        return { status: "ACCEPTED" as const, groupId: group.id, groupStatus: "OPEN" as const };
      }

      // SOLO_TO_GROUP or GROUP_TO_SOLO
      const groupId = request.targetGroupId!;
      const soloUserId =
        request.kind === "SOLO_TO_GROUP" ? request.fromUserId : request.targetUserId!;

      const [group, soloUser] = await Promise.all([
        tx.group.findUnique({
          where: { id: groupId },
          include: {
            members: { include: { user: { include: { profile: true } } } },
          },
        }),
        tx.user.findUnique({
          where: { id: soloUserId },
          include: { profile: true, groupMember: true },
        }),
      ]);

      if (!group || group.status !== "OPEN" || group.members.length !== 2) {
        throw new AppError("This group is no longer open for a third member.", 409);
      }
      if (!soloUser || soloUser.deletedAt || !soloUser.profile) {
        throw new AppError("The third student is no longer available.", 409);
      }
      if (soloUser.groupMember) {
        throw new AppError("The third student has already joined another group.", 409);
      }

      const memberIds = group.members.map((m) => m.userId);
      const blockCount = await tx.blockReport.count({
        where: {
          type: "BLOCK",
          OR: [
            { byUserId: soloUserId, againstUserId: { in: memberIds } },
            { byUserId: { in: memberIds }, againstUserId: soloUserId },
          ],
        },
      });
      if (blockCount > 0) {
        throw new AppError("Request cannot be completed due to a block.", 403);
      }

      const memberProfiles = group.members.map((m) => parseAnswers(m.user.profile!));
      if (!passesGroupDealbreakers(parseAnswers(soloUser.profile), memberProfiles)) {
        throw new AppError(
          "The third student no longer satisfies dealbreakers with both members.",
          409
        );
      }

      await tx.groupMember.create({
        data: {
          groupId: group.id,
          userId: soloUserId,
        },
      });
      await tx.group.update({
        where: { id: group.id },
        data: { status: "FULL" },
      });
      await tx.request.update({
        where: { id: request.id },
        data: { status: "ACCEPTED", resolvedAt: new Date() },
      });

      // PDR: Full group leaves the feed, and its pending requests are cancelled
      await cancelPendingRequestsTx(tx, {
        userIds: [...memberIds, soloUserId],
        groupIds: [group.id],
      });

      return { status: "ACCEPTED" as const, groupId: group.id, groupStatus: "FULL" as const };
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
