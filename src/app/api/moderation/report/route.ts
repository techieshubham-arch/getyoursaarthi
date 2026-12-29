import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiApproved } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { notifyAdminNewReport } from "@/lib/notifications";

const reportSchema = z.object({
  againstUserId: z.string().min(1),
  reason: z.string().trim().min(3, "Please select or describe a reason.").max(500),
  alsoBlock: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireApiApproved();
    const data = reportSchema.parse(await req.json());

    if (data.againstUserId === user.id) {
      throw new AppError("You cannot report yourself.", 400);
    }

    const target = await prisma.user.findUnique({
      where: { id: data.againstUserId },
      select: {
        id: true,
        name: true,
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
      await tx.blockReport.create({
        data: {
          byUserId: user.id,
          againstUserId: target.id,
          type: "REPORT",
          reason: data.reason,
          status: "OPEN",
        },
      });

      if (data.alsoBlock) {
        const existingBlock = await tx.blockReport.findFirst({
          where: { byUserId: user.id, againstUserId: target.id, type: "BLOCK" },
        });
        if (!existingBlock) {
          await tx.blockReport.create({
            data: {
              byUserId: user.id,
              againstUserId: target.id,
              type: "BLOCK",
              reason: data.reason,
              status: "REVIEWED",
            },
          });
        }
      }
    });

    void notifyAdminNewReport({
      targetName: target.name,
      reason: data.reason,
    }).catch(() => {});

    return NextResponse.json({ reported: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
