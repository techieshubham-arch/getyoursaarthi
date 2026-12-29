import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/session";
import { handleApiError } from "@/lib/http";
import { cancelPendingRequestsTx, leaveCurrentGroupTx } from "@/lib/groups";

/**
 * PDR requirement: Account deletion removes personal data (name, email, phone,
 * roll number, photo, profile answers, sessions, accounts) while keeping
 * anonymous moderation records (`blocks_reports`).
 */
export async function DELETE() {
  try {
    const user = await requireApiAuth();
    const anonToken = crypto.randomUUID();

    await prisma.$transaction(async (tx) => {
      await cancelPendingRequestsTx(tx, { userIds: [user.id] });
      await leaveCurrentGroupTx(tx, user.id);

      await tx.profile.deleteMany({ where: { userId: user.id } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.account.deleteMany({ where: { userId: user.id } });

      await tx.user.update({
        where: { id: user.id },
        data: {
          name: "Deleted User",
          email: `deleted-${anonToken}@deleted.local`,
          emailVerified: false,
          image: null,
          phone: null,
          gender: null,
          hostel: null,
          rollNumber: null,
          photoUrl: null,
          verified: false,
          verificationStatus: "REJECTED",
          rejectionReason: null,
          deletedAt: new Date(),
        },
      });
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
