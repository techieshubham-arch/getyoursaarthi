import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiApproved } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { hasAnyBlockBetween } from "@/lib/moderation";
import { computePairMatch } from "@/lib/matching";
import {
  sanitizePublicSetA,
  type ProfileAnswers,
} from "@/lib/questionnaire";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const viewer = await requireApiApproved();
    const { id: targetId } = await context.params;

    if (targetId === viewer.id) {
      throw new AppError("Use /api/profile for your own profile.", 400);
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      include: {
        profile: true,
        groupMember: {
          include: {
            group: {
              include: {
                members: { select: { userId: true } },
              },
            },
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
      throw new AppError("Profile not found.", 404);
    }

    // Strict server-side gender & hostel check (admins may inspect reports elsewhere)
    if (
      viewer.role !== "ADMIN" &&
      (target.gender !== viewer.gender || target.hostel !== viewer.hostel)
    ) {
      throw new AppError("Profile not found.", 404);
    }

    // Bidirectional block check (including viewer's and target's group members)
    const viewerMemberIds =
      viewer.groupMember && viewer.groupMember.group.status !== "DISSOLVED"
        ? viewer.groupMember.group.members.map((m) => m.userId)
        : [viewer.id];
    const targetMemberIds =
      target.groupMember && target.groupMember.group.status !== "DISSOLVED"
        ? target.groupMember.group.members.map((m) => m.userId)
        : [target.id];

    const blocked = await hasAnyBlockBetween(viewerMemberIds, targetMemberIds);
    if (blocked) {
      throw new AppError("Profile not found.", 404);
    }

    // Phone number ONLY revealed if both are confirmed members of the same group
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

    // Strictly sanitize Set A: smoking, drinking, and religion are NEVER returned
    return NextResponse.json({
      profile: {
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
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
