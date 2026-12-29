import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { HOSTELS_BY_GENDER } from "@/lib/constants";
import { cancelPendingRequestsTx, leaveCurrentGroupTx } from "@/lib/groups";
import { notifyStudentVerificationResult } from "@/lib/notifications";

const verifySchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  gender: z.enum(["MALE", "FEMALE"]).optional(),
  hostel: z.string().trim().min(1).optional(),
  rejectionReason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAdmin();
    const { id } = await context.params;
    const data = verifySchema.parse(await req.json());

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing || existing.deletedAt || existing.role === "ADMIN") {
      throw new AppError("Student not found.", 404);
    }

    if (data.action === "APPROVE") {
      const gender = data.gender ?? existing.gender;
      const hostel = data.hostel ?? existing.hostel;

      if (!gender || !hostel) {
        throw new AppError("Confirm both gender and hostel before approving.", 400);
      }
      const allowedHostels = HOSTELS_BY_GENDER[gender] as readonly string[];
      if (!allowedHostels.includes(hostel)) {
        throw new AppError("Hostel does not match the selected gender group.", 400);
      }

      const updated = await prisma.$transaction(async (tx) => {
        // If admin moved student to a different hostel/gender, safely remove from old group
        if (existing.gender !== gender || existing.hostel !== hostel) {
          await cancelPendingRequestsTx(tx, { userIds: [existing.id] });
          await leaveCurrentGroupTx(tx, existing.id);
        }

        return tx.user.update({
          where: { id },
          data: {
            gender,
            hostel,
            verified: true,
            verificationStatus: "APPROVED",
            rejectionReason: null,
          },
          select: {
            id: true,
            name: true,
            gender: true,
            hostel: true,
            verified: true,
            verificationStatus: true,
          },
        });
      });

      void notifyStudentVerificationResult({
        name: existing.name,
        email: existing.email,
        approved: true,
        hostel,
      }).catch(() => {});

      return NextResponse.json({ user: updated });
    }

    // REJECT
    const reason =
      data.rejectionReason || "Could not verify details against college records.";
    const updated = await prisma.$transaction(async (tx) => {
      await cancelPendingRequestsTx(tx, { userIds: [existing.id] });
      await leaveCurrentGroupTx(tx, existing.id);

      return tx.user.update({
        where: { id },
        data: {
          verified: false,
          verificationStatus: "REJECTED",
          rejectionReason: reason,
        },
        select: {
          id: true,
          name: true,
          verified: true,
          verificationStatus: true,
          rejectionReason: true,
        },
      });
    });

    void notifyStudentVerificationResult({
      name: existing.name,
      email: existing.email,
      approved: false,
      reason,
    }).catch(() => {});

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
