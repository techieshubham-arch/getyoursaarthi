import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { cancelPendingRequestsTx, leaveCurrentGroupTx } from "@/lib/groups";

const updateReportSchema = z.object({
  status: z.enum(["OPEN", "REVIEWED", "DISMISSED"]),
  adminNote: z.string().trim().max(500).optional(),
  revokeTargetVerification: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAdmin();
    const { id } = await context.params;
    const data = updateReportSchema.parse(await req.json());

    const report = await prisma.blockReport.findUnique({ where: { id } });
    if (!report || report.type !== "REPORT") {
      throw new AppError("Report not found.", 404);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.revokeTargetVerification) {
        await cancelPendingRequestsTx(tx, { userIds: [report.againstUserId] });
        await leaveCurrentGroupTx(tx, report.againstUserId);
        await tx.user.update({
          where: { id: report.againstUserId },
          data: {
            verified: false,
            verificationStatus: "REJECTED",
            rejectionReason: "Account suspended pending moderation review.",
          },
        });
      }

      return tx.blockReport.update({
        where: { id },
        data: {
          status: data.status,
          adminNote: data.adminNote ?? report.adminNote,
          resolvedAt: data.status === "OPEN" ? null : new Date(),
        },
      });
    });

    return NextResponse.json({ report: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
