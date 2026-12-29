import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiApproved } from "@/lib/session";
import { AppError, handleApiError } from "@/lib/http";
import { leaveCurrentGroupTx } from "@/lib/groups";

export async function POST() {
  try {
    const user = await requireApiApproved();

    const result = await prisma.$transaction(async (tx) => {
      const outcome = await leaveCurrentGroupTx(tx, user.id);
      if (!outcome.leftGroup) {
        throw new AppError("You are not currently in a group.", 400);
      }
      return outcome;
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
