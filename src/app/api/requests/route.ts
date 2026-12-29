import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiApproved } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { hasAnyBlockBetween } from "@/lib/moderation";
import { computePairMatch, passesGroupDealbreakers } from "@/lib/matching";
import type { ProfileAnswers } from "@/lib/questionnaire";

const createRequestSchema = z.object({
  kind: z.enum(["SOLO_TO_SOLO", "SOLO_TO_GROUP", "GROUP_TO_SOLO"]),
  targetUserId: z.string().min(1).optional(),
  targetGroupId: z.string().min(1).optional(),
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

export async function GET() {
  try {
    const user = await requireApiApproved();
    const activeGroup =
      user.groupMember && user.groupMember.group.status !== "DISSOLVED"
        ? user.groupMember.group
        : null;

    const requests = await prisma.request.findMany({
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
        fromUser: {
          select: { id: true, name: true, photoUrl: true, image: true },
        },
        targetUser: {
          select: { id: true, name: true, photoUrl: true, image: true },
        },
        targetGroup: {
          select: {
            id: true,
            status: true,
            members: {
              select: {
                user: {
                  select: { id: true, name: true, photoUrl: true, image: true },
                },
              },
            },
          },
        },
        approvals: {
          select: {
            userId: true,
            decision: true,
            decidedAt: true,
            user: {
              select: { id: true, name: true, photoUrl: true, image: true },
            },
          },
        },
      },
    });

    // Phone numbers are intentionally NOT included on request listings.
    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const sender = await requireApiApproved();
    if (!sender.profile?.isComplete) {
      throw new AppError("Please complete your questionnaire before sending requests.", 400);
    }

    const body = createRequestSchema.parse(await req.json());
    const senderAnswers = parseAnswers(sender.profile);

    const activeGroup =
      sender.groupMember && sender.groupMember.group.status !== "DISSOLVED"
        ? sender.groupMember.group
        : null;

    if (body.kind === "SOLO_TO_SOLO") {
      if (!body.targetUserId) {
        throw new AppError("Target student is required.", 400);
      }
      if (body.targetUserId === sender.id) {
        throw new AppError("You cannot send a request to yourself.", 400);
      }
      if (activeGroup) {
        throw new AppError(
          "You are already in a group. Use a group invite to add a third member.",
          400
        );
      }

      const target = await prisma.user.findUnique({
        where: { id: body.targetUserId },
        include: {
          profile: true,
          groupMember: { include: { group: true } },
        },
      });

      if (
        !target ||
        target.deletedAt ||
        !target.verified ||
        target.verificationStatus !== "APPROVED" ||
        target.role !== "STUDENT" ||
        !target.profile?.isComplete
      ) {
        throw new AppError("Target student is not available.", 404);
      }
      if (target.gender !== sender.gender || target.hostel !== sender.hostel) {
        throw new AppError("You can only match within your gender and hostel group.", 403);
      }
      if (target.groupMember && target.groupMember.group.status !== "DISSOLVED") {
        throw new AppError("This student is already in a group.", 409);
      }
      if (await hasAnyBlockBetween([sender.id], [target.id])) {
        throw new AppError("Cannot send a request to this student.", 403);
      }

      const pair = computePairMatch(senderAnswers, parseAnswers(target.profile));
      if (!pair.passesBothDealbreakers) {
        throw new AppError(
          "This pair does not satisfy both students' dealbreakers.",
          400
        );
      }

      const existing = await prisma.request.findFirst({
        where: {
          status: "PENDING",
          kind: "SOLO_TO_SOLO",
          OR: [
            { fromUserId: sender.id, targetUserId: target.id },
            { fromUserId: target.id, targetUserId: sender.id },
          ],
        },
      });
      if (existing) {
        throw new AppError("A pending request already exists between you two.", 409);
      }

      const created = await prisma.request.create({
        data: {
          kind: "SOLO_TO_SOLO",
          fromUserId: sender.id,
          targetUserId: target.id,
          status: "PENDING",
          approvals: {
            createMany: {
              data: [
                { userId: sender.id, decision: "APPROVED", decidedAt: new Date() },
                { userId: target.id, decision: "PENDING" },
              ],
            },
          },
        },
      });

      return NextResponse.json({ request: created }, { status: 201 });
    }

    if (body.kind === "SOLO_TO_GROUP") {
      if (!body.targetGroupId) {
        throw new AppError("Target group is required.", 400);
      }
      if (activeGroup) {
        throw new AppError("Two groups cannot merge in version 1.", 400);
      }

      const group = await prisma.group.findUnique({
        where: { id: body.targetGroupId },
        include: {
          members: {
            include: {
              user: { include: { profile: true } },
            },
          },
        },
      });

      if (!group || group.status !== "OPEN" || group.members.length !== 2) {
        throw new AppError("This group is no longer accepting a third member.", 409);
      }
      if (group.gender !== sender.gender || group.hostel !== sender.hostel) {
        throw new AppError("You can only join groups in your gender and hostel.", 403);
      }

      const memberIds = group.members.map((m) => m.userId);
      if (await hasAnyBlockBetween([sender.id], memberIds)) {
        throw new AppError("Cannot send a request to this group.", 403);
      }

      const memberProfiles = group.members.map((m) => {
        if (!m.user.profile?.isComplete) {
          throw new AppError("Group member profile is incomplete.", 400);
        }
        return parseAnswers(m.user.profile);
      });

      if (!passesGroupDealbreakers(senderAnswers, memberProfiles)) {
        throw new AppError(
          "You must satisfy dealbreakers both ways with every member of the group.",
          400
        );
      }

      const existing = await prisma.request.findFirst({
        where: {
          status: "PENDING",
          targetGroupId: group.id,
          OR: [{ fromUserId: sender.id }, { targetUserId: sender.id }],
        },
      });
      if (existing) {
        throw new AppError("A pending request already exists with this group.", 409);
      }

      const created = await prisma.request.create({
        data: {
          kind: "SOLO_TO_GROUP",
          fromUserId: sender.id,
          targetGroupId: group.id,
          status: "PENDING",
          approvals: {
            createMany: {
              data: [
                { userId: sender.id, decision: "APPROVED", decidedAt: new Date() },
                ...memberIds.map((uid) => ({ userId: uid, decision: "PENDING" as const })),
              ],
            },
          },
        },
      });

      return NextResponse.json({ request: created }, { status: 201 });
    }

    // GROUP_TO_SOLO
    if (!body.targetUserId) {
      throw new AppError("Target student is required.", 400);
    }
    if (!activeGroup || activeGroup.status !== "OPEN" || activeGroup.members.length !== 2) {
      throw new AppError("Only an open 2-person group can invite a third member.", 400);
    }

    const groupWithProfiles = await prisma.group.findUnique({
      where: { id: activeGroup.id },
      include: {
        members: {
          include: {
            user: { include: { profile: true } },
          },
        },
      },
    });
    if (!groupWithProfiles || groupWithProfiles.members.length !== 2) {
      throw new AppError("Your group is not eligible to invite right now.", 409);
    }

    const target = await prisma.user.findUnique({
      where: { id: body.targetUserId },
      include: {
        profile: true,
        groupMember: { include: { group: true } },
      },
    });

    if (
      !target ||
      target.deletedAt ||
      !target.verified ||
      target.verificationStatus !== "APPROVED" ||
      target.role !== "STUDENT" ||
      !target.profile?.isComplete
    ) {
      throw new AppError("Target student is not available.", 404);
    }
    if (target.gender !== sender.gender || target.hostel !== sender.hostel) {
      throw new AppError("You can only invite students from your gender and hostel.", 403);
    }
    if (target.groupMember && target.groupMember.group.status !== "DISSOLVED") {
      throw new AppError("Two groups cannot merge in version 1.", 409);
    }

    const memberIds = groupWithProfiles.members.map((m) => m.userId);
    if (memberIds.includes(target.id)) {
      throw new AppError("This student is already in your group.", 400);
    }
    if (await hasAnyBlockBetween(memberIds, [target.id])) {
      throw new AppError("Cannot invite this student.", 403);
    }

    const memberProfiles = groupWithProfiles.members.map((m) => {
      if (!m.user.profile?.isComplete) {
        throw new AppError("All group members must complete their questionnaire.", 400);
      }
      return parseAnswers(m.user.profile);
    });

    if (!passesGroupDealbreakers(parseAnswers(target.profile), memberProfiles)) {
      throw new AppError(
        "The third student must pass dealbreakers both ways with both members.",
        400
      );
    }

    const existing = await prisma.request.findFirst({
      where: {
        status: "PENDING",
        targetGroupId: groupWithProfiles.id,
        OR: [{ fromUserId: target.id }, { targetUserId: target.id }],
      },
    });
    if (existing) {
      throw new AppError("A pending request already exists for this student.", 409);
    }

    const created = await prisma.request.create({
      data: {
        kind: "GROUP_TO_SOLO",
        fromUserId: sender.id,
        targetUserId: target.id,
        targetGroupId: groupWithProfiles.id,
        status: "PENDING",
        approvals: {
          createMany: {
            data: [
              ...memberIds.map((uid) => ({
                userId: uid,
                decision: uid === sender.id ? ("APPROVED" as const) : ("PENDING" as const),
                decidedAt: uid === sender.id ? new Date() : null,
              })),
              { userId: target.id, decision: "PENDING" as const },
            ],
          },
        },
      },
    });

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
