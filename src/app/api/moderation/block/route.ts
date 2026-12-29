import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiApproved } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { cancelPendingRequestsTx, leaveCurrentGroupTx } from "@/lib/groups";

const blockSchema = z.object({
  againstUserId: z.string().min(1),
  reason: z.string().trim().max(300).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireApiApproved();
    const data = blockSchema.parse(await req.json());

    if (data.againstUserId === user.id) {
      throw new AppError("You cannot block yourself.", 400);
    }

    const target = await prisma.user.findUnique({
      where: { id: data.againstUserId },
      select: {
        id: true,
        role: true,
        gender: true,
        hostel: true,
        deletedAt: true,
      },
    });
    if (
      !target ||
      target.deletedAt ||
      target.role !== "STUDENT" ||
      (user.role !== "ADMIN" &&
        (target.gender !== user.gender || target.hostel !== user.hostel))
    ) {
      throw new AppError("User not found.", 404);
    }

    await prisma.$transaction(async (tx) => {
      const existing = await tx.blockReport.findFirst({
        where: {
          byUserId: user.id,
          againstUserId: target.id,
          type: "BLOCK",
        },
      });
      if (!existing) {
        await tx.blockReport.create({
          data: {
            byUserId: user.id,
            againstUserId: target.id,
            type: "BLOCK",
            reason: data.reason || null,
            status: "REVIEWED",
          },
        });
      }

      // Cancel pending requests between them (or involving blocker's group)
      await cancelPendingRequestsTx(tx, {
        userIds: [user.id, target.id],
      });

      // If they share an active group, blocker leaves (auto-dissolves if 2->1, reopens if 3->2)
      const [myMembership, theirMembership] = await Promise.all([
        tx.groupMember.findUnique({ where: { userId: user.id } }),
        tx.groupMember.findUnique({ where: { userId: target.id } }),
      ]);
      if (
        myMembership &&
        theirMembership &&
        myMembership.groupId === theirMembership.groupId
      ) {
        await leaveCurrentGroupTx(tx, user.id);
      }
    });

    return NextResponse.json({ blocked: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireApiApproved();
    const { searchParams } = new URL(req.url);
    const againstUserId = searchParams.get("againstUserId");
    if (!againstUserId) {
      throw new AppError("Target user ID is required.", 400);
    }

    await prisma.blockReport.deleteMany({
      where: {
        byUserId: user.id,
        againstUserId,
        type: "BLOCK",
      },
    });

    return NextResponse.json({ blocked: false });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET() {
  try {
    const user = await requireApiApproved();
    const blocks = await prisma.blockReport.findMany({
      where: {
        byUserId: user.id,
        type: "BLOCK",
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        againstUserId: true,
        createdAt: true,
        againstUser: {
          select: { id: true, name: true, deletedAt: true },
        },
      },
    });
    return NextResponse.json({ blocks });
  } catch (error) {
    return handleApiError(error);
  }
}
